import readline from 'node:readline/promises'
import { getAuthClient, isSignedIn, signIn, signOut } from './auth.ts'
import { ensureDataDir, loadConfig } from './config.ts'
import type { Config } from './config.ts'
import { addManualLoop, CORRECTIONS, correctLoop, getLoop } from './corrections.ts'
import type { Correction } from './corrections.ts'
import { all, getSyncState, openDb } from './db.ts'
import type { Db, LoopRow, MessageRow, SuggestionRow } from './db.ts'
import { createGmailReader } from './gmail.ts'
import { createProvider } from './llm/index.ts'
import type { LlmProvider } from './llm/index.ts'
import { findPeople, rollupPerson } from './people.ts'
import { currentMe, ensureSuggestions, processPending } from './pipeline.ts'
import { formatDate } from './render.ts'
import { buildReport } from './report.ts'
import type { Report } from './report.ts'
import { syncMail } from './sync.ts'
import { DECISIONS } from './triage.ts'

const USAGE = `mailsy: open loops from your Gmail (read-only)

  mailsy sync [--watch [minutes]] [--no-llm]   fetch new mail, extract loops, suggest decisions
  mailsy loops [--owe | --owed] [--all]         open loops with evidence and age
  mailsy decide [--all] [--filed]               step through today's new mail
  mailsy person <name>                          loops and reply time for one person
  mailsy explain <loop-id>                      why a loop was created and closed
  mailsy correct <loop-id> <wrong | closed | not-a-loop | reopen>
  mailsy add <owe | owed> <person> <action...> [--deadline YYYY-MM-DD] [--message <id>]
  mailsy report [--days 7] [--json]             the daily numbers for the 7-day test
  mailsy logout                                 delete the stored Gmail token
`

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g

const out = (line = ''): void => {
  // Mail content is untrusted: strip control characters so it cannot drive the terminal.
  process.stdout.write(`${line.replace(CONTROL_CHARS, '')}\n`)
}

export function duration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60000))
  if (minutes < 60) return `${minutes}m`
  const hours = minutes / 60
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)}h`
  return `${Math.round(hours / 24)}d`
}

function startOfToday(): number {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return start.getTime()
}

function takeFlag(args: string[], flag: string): boolean {
  const index = args.indexOf(flag)
  if (index === -1) return false
  args.splice(index, 1)
  return true
}

function takeOption(args: string[], flag: string): string | null {
  const index = args.indexOf(flag)
  if (index === -1) return null
  const value = args[index + 1]
  if (value === undefined || value.startsWith('--')) throw new Error(`${flag} needs a value.`)
  args.splice(index, 2)
  return value
}

function describeLoop(loop: LoopRow, timeZone: string, now = Date.now()): string[] {
  const arrow = loop.direction === 'i_owe' ? 'I owe' : 'Owed to me'
  const state =
    loop.status === 'open'
      ? ''
      : ` [${loop.status}${loop.closed_how ? `, ${loop.closed_how}` : ''}]`
  const lines = [
    `L${loop.id}  ${arrow} · ${loop.counterparty}${state}`,
    `    ${loop.action}`,
    `    evidence: "${loop.evidence_quote}"`,
    `    age ${duration(now - loop.created_at)} · confidence ${loop.confidence.toFixed(2)}${
      loop.deadline ? ` · due ${loop.deadline} ("${loop.deadline_quote ?? 'set by hand'}")` : ''
    } · created ${formatDate(loop.created_at, timeZone)}`
  ]
  if (loop.flagged) lines.push(`    FLAGGED: ${loop.flag_reason ?? 'low confidence'}`)
  return lines
}

async function cmdSync(config: Config, db: Db, args: string[]): Promise<void> {
  const noLlm = takeFlag(args, '--no-llm')
  const watchIndex = args.indexOf('--watch')
  const watch = watchIndex !== -1
  const minutes = watch ? Number(args[watchIndex + 1]) || 5 : 0
  if (!isSignedIn(config)) {
    if (!config.googleClientId || !config.googleClientSecret) {
      throw new Error(
        'No Google OAuth client. Set MAILSY_GOOGLE_CLIENT_ID and MAILSY_GOOGLE_CLIENT_SECRET (see loops/README.md).'
      )
    }
    await signIn(config, out)
  }
  const llm = noLlm ? null : createProvider(config)
  let gmail = createGmailReader(getAuthClient(config))
  for (;;) {
    const firstRun = !getSyncState(db)?.backfill_done_at
    const previousSync = getSyncState(db)?.last_sync_at ?? null
    let result
    try {
      result = await syncMail(db, gmail, { backfillDays: config.backfillDays, log: out })
    } catch (error) {
      if (!/invalid_grant/.test(String((error as Error).message))) throw error
      out(
        'Google no longer accepts the stored sign-in (it expired or was revoked). Signing in again...'
      )
      signOut(config)
      await signIn(config, out)
      gmail = createGmailReader(getAuthClient(config))
      result = await syncMail(db, gmail, { backfillDays: config.backfillDays, log: out })
    }
    out(
      `Sync (${result.mode}) for ${result.accountEmail}: ${result.stored} new of ${result.listed} listed.`
    )
    if (llm) {
      const triageSinceMs = Math.min(
        startOfToday(),
        firstRun ? Infinity : (previousSync ?? Infinity)
      )
      const pipeline = await processPending(db, llm, currentMe(db), { triageSinceMs, log: out })
      out(
        `Extraction (${llm.model}): ${pipeline.extracted} messages read, ${pipeline.created} loops created, ` +
          `${pipeline.closed} closed, ${pipeline.rejected} rejected by the evidence guards, ${pipeline.suggested} suggestions.`
      )
    }
    if (!watch) return
    out(`Next sync in ${minutes} min. Ctrl-C to stop.`)
    await new Promise((resolve) => setTimeout(resolve, minutes * 60000))
  }
}

function cmdLoops(db: Db, args: string[]): void {
  const me = currentMe(db)
  const owe = takeFlag(args, '--owe')
  const owed = takeFlag(args, '--owed')
  const everything = takeFlag(args, '--all')
  if (owe && owed) throw new Error('Use --owe or --owed, not both.')
  const loops = all<LoopRow>(
    db,
    `SELECT * FROM loops WHERE (? = 1 OR status = 'open') AND (? = '' OR direction = ?)
     ORDER BY status = 'open' DESC, deadline IS NULL, deadline, created_at`,
    everything ? 1 : 0,
    owe ? 'i_owe' : owed ? 'owed_to_me' : '',
    owe ? 'i_owe' : owed ? 'owed_to_me' : ''
  )
  if (loops.length === 0) return out('No open loops.')
  for (const direction of ['i_owe', 'owed_to_me'] as const) {
    const group = loops.filter((loop) => loop.direction === direction)
    if (group.length === 0) continue
    out(`${direction === 'i_owe' ? 'I OWE' : 'OWED TO ME'} (${group.length})`)
    out()
    for (const loop of group) {
      for (const line of describeLoop(loop, me.timeZone)) out(line)
      out()
    }
  }
}

type Pending = SuggestionRow & Pick<MessageRow, 'from_name' | 'from_email' | 'subject' | 'date_ms'>

async function cmdDecide(config: Config, db: Db, args: string[]): Promise<void> {
  const me = currentMe(db)
  const everything = takeFlag(args, '--all')
  const showFiled = takeFlag(args, '--filed')
  const since = everything ? 0 : startOfToday()
  let provider: LlmProvider | null = null
  const lazy: LlmProvider = {
    get model() {
      return (provider ??= createProvider(config)).model
    },
    complete: (request) => (provider ??= createProvider(config)).complete(request)
  }
  try {
    await ensureSuggestions(db, lazy, me, since)
  } catch (error) {
    out(`(Some of today's mail has no suggestion yet: ${(error as Error).message})`)
  }
  const filed = all<{ bucket: string; total: number }>(
    db,
    `SELECT COALESCE(s.bucket, 'other') AS bucket, COUNT(*) AS total FROM suggestions s
     JOIN messages m ON m.id = s.message_id WHERE s.auto_filed = 1 AND m.date_ms >= ?
     GROUP BY 1 ORDER BY 2 DESC`,
    since
  )
  if (filed.length > 0 && !showFiled) {
    out(
      `Auto-filed: ${filed.map((row) => `${row.total} ${row.bucket}`).join(', ')}. Review with \`mailsy decide --filed\`.`
    )
    out()
  }
  const pending = all<Pending>(
    db,
    `SELECT s.*, m.from_name, m.from_email, m.subject, m.date_ms FROM suggestions s
     JOIN messages m ON m.id = s.message_id
     WHERE s.my_decision IS NULL AND s.auto_filed = ? AND m.date_ms >= ? ORDER BY m.date_ms`,
    showFiled ? 1 : 0,
    since
  )
  if (pending.length === 0) return out('Nothing to decide.')
  const interactive = process.stdin.isTTY === true
  const prompt = interactive
    ? readline.createInterface({ input: process.stdin, output: process.stdout })
    : null
  const keys: Record<string, string> = {
    r: 'reply',
    w: 'wait',
    s: 'schedule',
    f: 'file',
    d: 'drop'
  }
  try {
    for (const [index, item] of pending.entries()) {
      out(
        `[${index + 1}/${pending.length}] ${item.from_name || item.from_email} <${item.from_email}> · ${formatDate(item.date_ms, me.timeZone)}`
      )
      out(`  ${item.subject || '(no subject)'}`)
      out(
        `  Suggestion: ${item.decision.toUpperCase()}${item.bucket ? ` (${item.bucket})` : ''}: ${item.reason}`
      )
      out(
        `  Evidence: "${item.evidence_quote}"${item.evidence_verified ? '' : '  [UNVERIFIED: the model quote was not in the email; showing the subject]'}`
      )
      const loops = all<LoopRow & { type: string }>(
        db,
        `SELECT loops.*, e.type FROM loop_events e JOIN loops ON loops.id = e.loop_id WHERE e.message_id = ?`,
        item.message_id
      )
      for (const loop of loops) out(`  Loop L${loop.id} ${loop.type}: ${loop.action}`)
      db.prepare('UPDATE suggestions SET shown_at = COALESCE(shown_at, ?) WHERE id = ?').run(
        Date.now(),
        item.id
      )
      if (!prompt) {
        out()
        continue
      }
      let choice: string | null | undefined
      while (choice === undefined) {
        let answer: string
        try {
          answer = (
            await prompt.question(
              '  Enter = accept, r/w/s/f/d = reply/wait/schedule/file/drop, k = skip, q = quit > '
            )
          )
            .trim()
            .toLowerCase()
        } catch {
          return
        }
        if (answer === '') choice = item.decision
        else if (answer === 'k') choice = null
        else if (answer === 'q') return
        else if (keys[answer]) choice = keys[answer]
        else if ((DECISIONS as readonly string[]).includes(answer)) choice = answer
      }
      if (choice) {
        db.prepare('UPDATE suggestions SET my_decision = ?, decided_at = ? WHERE id = ?').run(
          choice,
          Date.now(),
          item.id
        )
      }
      out()
    }
  } finally {
    prompt?.close()
  }
  if (!interactive) out('Run in a terminal to record your decisions.')
}

function cmdPerson(db: Db, args: string[]): void {
  const me = currentMe(db)
  const query = args.join(' ').trim()
  if (!query) throw new Error('Usage: mailsy person <name>')
  const people = findPeople(db, query).filter((person) => person.email !== me.email)
  if (people.length === 0) return out(`No one matching "${query}".`)
  const exact = people.filter((person) =>
    [person.name.toLowerCase(), person.email].includes(query.toLowerCase())
  )
  const chosen = exact.length > 0 ? exact : people
  if (chosen.length > 5) {
    out(`${chosen.length} people match "${query}". Be more specific:`)
    for (const person of chosen) out(`  ${person.name} <${person.email}>`)
    return
  }
  for (const person of chosen) {
    const rollup = rollupPerson(db, person)
    out(`${rollup.name || rollup.email} <${rollup.email}>`)
    out(
      `  I owe: ${rollup.openIOwe} open · Owed to me: ${rollup.openOwedToMe} open · Closed: ${rollup.closed}`
    )
    out(
      `  Last contact: ${rollup.lastContact ? formatDate(rollup.lastContact, me.timeZone) : 'none'}`
    )
    out(
      `  My typical reply time: ${
        rollup.typicalReplyMs === null
          ? 'no replies yet'
          : `${duration(rollup.typicalReplyMs)} (median of ${rollup.replySamples})`
      }`
    )
    const loops = all<LoopRow>(
      db,
      `SELECT * FROM loops WHERE person_id = ? AND status = 'open' ORDER BY created_at`,
      person.id
    )
    out()
    for (const loop of loops) {
      for (const line of describeLoop(loop, me.timeZone)) out(`  ${line}`)
      out()
    }
  }
}

function cmdExplain(db: Db, args: string[]): void {
  const me = currentMe(db)
  const loop = getLoop(db, args[0] ?? '')
  for (const line of describeLoop(loop, me.timeZone)) out(line)
  out()
  const events = all<{
    type: string
    quote: string | null
    reason: string | null
    confidence: number | null
    at: number
    message_id: string | null
    from_name: string | null
    from_email: string | null
    subject: string | null
    date_ms: number | null
    model: string | null
    prompt_version: string | null
  }>(
    db,
    `SELECT e.type, e.quote, e.reason, e.confidence, e.at, e.message_id, m.from_name, m.from_email,
       m.subject, m.date_ms, x.model, x.prompt_version
     FROM loop_events e LEFT JOIN messages m ON m.id = e.message_id
     LEFT JOIN extractions x ON x.id = e.extraction_id WHERE e.loop_id = ? ORDER BY e.id`,
    loop.id
  )
  for (const event of events) {
    out(`${event.type.toUpperCase()} · ${formatDate(event.at, me.timeZone)}`)
    if (event.message_id) {
      out(
        `  message ${event.message_id}: "${event.subject ?? ''}" from ${event.from_name || event.from_email || '?'}, ${event.date_ms ? formatDate(event.date_ms, me.timeZone) : ''}`
      )
    }
    if (event.quote) out(`  quote: "${event.quote}"`)
    if (event.reason) out(`  why: ${event.reason}`)
    if (event.model)
      out(
        `  by: ${event.model}, prompt ${event.prompt_version}${event.confidence === null ? '' : `, confidence ${event.confidence.toFixed(2)}`}`
      )
    out()
  }
}

function cmdCorrect(db: Db, args: string[]): void {
  const kind = CORRECTIONS.find((value) => value === args[1])
  if (!kind) throw new Error(`Usage: mailsy correct <loop-id> <${CORRECTIONS.join(' | ')}>`)
  out(correctLoop(db, getLoop(db, args[0] ?? ''), kind as Correction))
}

function cmdAdd(db: Db, args: string[]): void {
  const me = currentMe(db)
  const deadline = takeOption(args, '--deadline')
  const messageId = takeOption(args, '--message')
  const [directionText, who, ...words] = args
  const direction =
    directionText === 'owe' ? 'i_owe' : directionText === 'owed' ? 'owed_to_me' : null
  if (!direction || !who || words.length === 0) {
    throw new Error(
      'Usage: mailsy add <owe | owed> <person> <action...> [--deadline YYYY-MM-DD] [--message <id>]'
    )
  }
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline))
    throw new Error('--deadline must be YYYY-MM-DD.')
  const matches = findPeople(db, who).filter((person) => person.email !== me.email)
  const person =
    matches.length === 1
      ? matches[0]!
      : (matches.find((item) =>
          [item.name.toLowerCase(), item.email].includes(who.toLowerCase())
        ) ?? null)
  const id = addManualLoop(db, {
    direction,
    person,
    counterparty: person ? person.name || person.email : who,
    action: words.join(' '),
    deadline,
    messageId
  })
  out(
    `Added L${id} (counted as a missed loop in the report)${person ? ` for ${person.name || person.email}` : `; "${who}" matched no single known person, stored as text`}.`
  )
}

export function formatReport(report: Report): string {
  const percent = (value: number | null): string =>
    value === null ? 'n/a' : `${(value * 100).toFixed(1)}%`
  const closes = report.closedAuto + report.closedManual
  const lines = [
    `Report for the last ${report.days} day(s)`,
    '',
    `Loop precision:        ${percent(report.precision)}  (${report.extractedLoops} extracted, ${report.markedWrong} marked wrong, ${report.markedNotALoop} marked not-a-loop)${report.precision !== null ? (report.precision >= 0.85 ? '  target 85%: met' : '  target 85%: NOT met') : ''}`,
    `  flagged low-confidence: ${report.flaggedLoops}, of which ${report.flaggedMarkedBad} marked bad`,
    `Missed loops (added):  ${report.missedAddedByHand}`,
    `Closed automatically:  ${report.closedAuto} of ${closes} (${percent(closes === 0 ? null : report.closedAuto / closes)}); by hand: ${report.closedManual}; auto-closes I reopened: ${report.autoClosesReopened}`,
    `Suggestions accepted:  ${percent(report.acceptance)}  (${report.suggestionsAccepted} of ${report.suggestionsDecided} decided; ${report.suggestionsShown} suggested)`,
    `Auto-filed bulk:       ${report.autoFiled} (${report.autoFiledOverridden} overridden)`,
    `Email to decision:     ${report.medianEmailToDecisionMs === null ? 'n/a' : `${duration(report.medianEmailToDecisionMs)} median`}`,
    `Messages processed:    ${report.messagesProcessed}; operations rejected by guards: ${report.rejectedOperations}`
  ]
  if (report.daily.length > 0) {
    lines.push('', 'Day         loops  bad  precision  decided  accepted')
    for (const day of report.daily) {
      lines.push(
        `${day.day}  ${String(day.loops).padStart(5)}  ${String(day.bad).padStart(3)}  ${percent(day.loops ? (day.loops - day.bad) / day.loops : null).padStart(9)}  ${String(day.decided).padStart(7)}  ${String(day.accepted).padStart(8)}`
      )
    }
  }
  return lines.join('\n')
}

export async function main(argv: string[]): Promise<number> {
  const [command, ...args] = argv
  if (!command || command === 'help' || command === '--help' || command === '-h') {
    out(USAGE)
    return 0
  }
  const config = loadConfig()
  if (command === 'logout') {
    signOut(config)
    out('Removed the stored Gmail token. Local data is untouched.')
    return 0
  }
  ensureDataDir(config)
  const db = openDb(config.dbPath)
  try {
    if (command === 'sync') await cmdSync(config, db, args)
    else if (command === 'loops') cmdLoops(db, args)
    else if (command === 'decide') await cmdDecide(config, db, args)
    else if (command === 'person') cmdPerson(db, args)
    else if (command === 'explain') cmdExplain(db, args)
    else if (command === 'correct') cmdCorrect(db, args)
    else if (command === 'add') cmdAdd(db, args)
    else if (command === 'report') {
      const json = takeFlag(args, '--json')
      const days = Number(takeOption(args, '--days') ?? 7)
      if (!Number.isInteger(days) || days < 1)
        throw new Error('--days must be a whole number of 1 or more.')
      const report = buildReport(db, days)
      out(json ? JSON.stringify(report, null, 2) : formatReport(report))
    } else {
      out(USAGE)
      return 2
    }
    return 0
  } finally {
    db.close()
  }
}
