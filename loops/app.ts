// What the desktop app shows: plain data read from the loops database.
import type {
  LoopDecision,
  LoopDetail,
  LoopDirection,
  LoopItem,
  LoopPerson,
  LoopsReport,
  LoopSuggestion
} from '../src/shared/loops.ts'
import type {
  LoopCorrection,
  LoopsStatus,
  LoopsSyncResult,
  NewLoopRequest
} from '../src/shared/loops.ts'
import { getAuthClient, isSignedIn, signOut } from './auth.ts'
import type { Config } from './config.ts'
import { addManualLoop, CORRECTIONS, correctLoop, getLoop } from './corrections.ts'
import { all, getSyncState, one } from './db.ts'
import type { Db, LoopRow, MessageRow, SuggestionRow } from './db.ts'
import { createGmailReader } from './gmail.ts'
import { createProvider } from './llm/index.ts'
import { findPeople, rollupPerson } from './people.ts'
import { currentMe, processPending } from './pipeline.ts'
import { buildReport } from './report.ts'
import { syncMail } from './sync.ts'
import { DECISIONS } from './triage.ts'

type LoopQueryRow = LoopRow & { source_subject: string | null; marked_wrong: number }

const LOOP_SELECT = `SELECT loops.*, m.subject AS source_subject,
    EXISTS (SELECT 1 FROM corrections c WHERE c.loop_id = loops.id
      AND c.kind IN ('wrong', 'not-a-loop')) AS marked_wrong
  FROM loops LEFT JOIN messages m ON m.id = loops.source_message_id`

function toItem(row: LoopQueryRow): LoopItem {
  return {
    id: row.id,
    direction: row.direction,
    counterparty: row.counterparty,
    action: row.action,
    deadline: row.deadline,
    deadlineQuote: row.deadline_quote,
    evidenceQuote: row.evidence_quote,
    status: row.status,
    confidence: row.confidence,
    flagged: row.flagged === 1,
    flagReason: row.flag_reason,
    closedHow: row.closed_how,
    closingQuote: row.closing_quote,
    origin: row.origin,
    createdAt: row.created_at,
    closedAt: row.closed_at,
    sourceSubject: row.source_subject,
    markedWrong: row.marked_wrong === 1
  }
}

export function listLoops(
  db: Db,
  options: { includeResolved?: boolean; personId?: number } = {}
): LoopItem[] {
  return all<LoopQueryRow>(
    db,
    `${LOOP_SELECT} WHERE (? = 1 OR loops.status = 'open') AND (? = 0 OR loops.person_id = ?)
     ORDER BY loops.status = 'open' DESC, loops.deadline IS NULL, loops.deadline, loops.created_at`,
    options.includeResolved ? 1 : 0,
    options.personId ?? 0,
    options.personId ?? 0
  ).map(toItem)
}

export function loopDetail(db: Db, id: number): LoopDetail {
  const row = one<LoopQueryRow>(db, `${LOOP_SELECT} WHERE loops.id = ?`, id)
  if (!row) throw new Error(`No loop L${id}.`)
  const history = all<{
    type: string
    at: number
    quote: string | null
    reason: string | null
    subject: string | null
    from_name: string | null
    from_email: string | null
  }>(
    db,
    `SELECT e.type, e.at, e.quote, e.reason, m.subject, m.from_name, m.from_email
     FROM loop_events e LEFT JOIN messages m ON m.id = e.message_id
     WHERE e.loop_id = ? ORDER BY e.id`,
    id
  )
  return {
    loop: toItem(row),
    history: history.map((event) => ({
      type: event.type,
      at: event.at,
      quote: event.quote,
      reason: event.reason,
      subject: event.subject,
      from: event.from_name || event.from_email
    }))
  }
}

type SuggestionQueryRow = SuggestionRow &
  Pick<MessageRow, 'from_name' | 'from_email' | 'subject' | 'date_ms'>

// Undecided suggestions for mail since `sinceMs`, oldest first. Marks them as shown.
export function listSuggestions(
  db: Db,
  options: { sinceMs: number; autoFiled: boolean },
  now = Date.now()
): LoopSuggestion[] {
  const rows = all<SuggestionQueryRow>(
    db,
    `SELECT s.*, m.from_name, m.from_email, m.subject, m.date_ms FROM suggestions s
     JOIN messages m ON m.id = s.message_id
     WHERE s.my_decision IS NULL AND s.auto_filed = ? AND m.date_ms >= ? ORDER BY m.date_ms`,
    options.autoFiled ? 1 : 0,
    options.sinceMs
  )
  const mark = db.prepare('UPDATE suggestions SET shown_at = COALESCE(shown_at, ?) WHERE id = ?')
  return rows.map((row) => {
    mark.run(now, row.id)
    return {
      id: row.id,
      fromName: row.from_name,
      fromEmail: row.from_email,
      subject: row.subject,
      date: row.date_ms,
      decision: row.decision as LoopDecision,
      reason: row.reason,
      evidenceQuote: row.evidence_quote,
      evidenceVerified: row.evidence_verified === 1,
      bucket: row.bucket,
      autoFiled: row.auto_filed === 1,
      myDecision: null,
      loops: all<{ id: number; type: string; action: string }>(
        db,
        `SELECT loops.id, e.type, loops.action FROM loop_events e
         JOIN loops ON loops.id = e.loop_id WHERE e.message_id = ?`,
        row.message_id
      )
    }
  })
}

export function recordDecision(
  db: Db,
  suggestionId: number,
  choice: string,
  now = Date.now()
): void {
  if (!(DECISIONS as readonly string[]).includes(choice)) {
    throw new Error(`Unknown decision "${choice}".`)
  }
  const done = db
    .prepare('UPDATE suggestions SET my_decision = ?, decided_at = ? WHERE id = ?')
    .run(choice, now, suggestionId)
  if (done.changes === 0) throw new Error(`No suggestion ${suggestionId}.`)
}

// Everyone with at least one loop, most open loops first.
export function listPeople(db: Db): LoopPerson[] {
  return all<{ id: number; name: string; email: string }>(
    db,
    `SELECT id, name, email FROM people WHERE id IN (SELECT person_id FROM loops)`
  )
    .map((person) => rollupPerson(db, person))
    .sort(
      (a, b) =>
        b.openIOwe + b.openOwedToMe - (a.openIOwe + a.openOwedToMe) ||
        (b.lastContact ?? 0) - (a.lastContact ?? 0)
    )
}

export function openCounts(db: Db, sinceMs: number): Record<LoopDirection | 'toDecide', number> {
  const count = (sql: string, ...params: (string | number)[]): number =>
    one<{ total: number }>(db, sql, ...params)?.total ?? 0
  const open = `SELECT COUNT(*) AS total FROM loops WHERE status = 'open' AND direction = ?`
  return {
    i_owe: count(open, 'i_owe'),
    owed_to_me: count(open, 'owed_to_me'),
    toDecide: count(
      `SELECT COUNT(*) AS total FROM suggestions s JOIN messages m ON m.id = s.message_id
       WHERE s.my_decision IS NULL AND s.auto_filed = 0 AND m.date_ms >= ?`,
      sinceMs
    )
  }
}

export function report(db: Db, days: number): LoopsReport {
  return buildReport(db, days)
}

export function startOfToday(): number {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  return start.getTime()
}

export function status(config: Config, db: Db, syncing: boolean): LoopsStatus {
  const state = getSyncState(db)
  const counts = openCounts(db, startOfToday())
  const local = /\/\/(localhost|127\.0\.0\.1)[:/]/.test(config.llmBaseUrl)
  return {
    signedIn: isSignedIn(config),
    googleClientConfigured: Boolean(config.googleClientId && config.googleClientSecret),
    accountEmail: state?.account_email ?? null,
    modelConfigured: Boolean(config.llmApiKey) || local,
    modelBaseUrl: config.llmBaseUrl,
    model: config.llmModel,
    lastSyncAt: state?.last_sync_at ?? null,
    syncing,
    openIOwe: counts.i_owe,
    openOwedToMe: counts.owed_to_me,
    toDecide: counts.toDecide
  }
}

// One read-only fetch plus extraction. Mail is kept even when the model step fails.
export async function runSync(config: Config, db: Db): Promise<LoopsSyncResult> {
  const firstRun = !getSyncState(db)?.backfill_done_at
  const previousSync = getSyncState(db)?.last_sync_at ?? null
  let synced
  try {
    synced = await syncMail(db, createGmailReader(getAuthClient(config)), {
      backfillDays: config.backfillDays
    })
  } catch (error) {
    if (!/invalid_grant/.test(String((error as Error).message))) throw error
    signOut(config)
    throw new Error('Google no longer accepts the stored sign-in. Connect Gmail again.', {
      cause: error
    })
  }
  const result: LoopsSyncResult = {
    newMessages: synced.stored,
    messagesRead: 0,
    loopsCreated: 0,
    loopsClosed: 0,
    suggestions: 0,
    // Set when mail was fetched but the model step could not run or stopped part-way.
    modelError: null
  }
  try {
    const triageSinceMs = Math.min(startOfToday(), firstRun ? Infinity : (previousSync ?? Infinity))
    const pipeline = await processPending(db, createProvider(config), currentMe(db), {
      triageSinceMs
    })
    result.messagesRead = pipeline.extracted
    result.loopsCreated = pipeline.created
    result.loopsClosed = pipeline.closed
    result.suggestions = pipeline.suggested
  } catch (error) {
    result.modelError = (error as Error).message
  }
  return result
}

export function correct(db: Db, id: number, kind: LoopCorrection): string {
  if (!CORRECTIONS.includes(kind)) throw new Error(`Unknown correction "${kind}".`)
  return correctLoop(db, getLoop(db, String(id)), kind)
}

export function addLoop(db: Db, input: NewLoopRequest): number {
  const who = input.person.trim()
  const action = input.action.trim()
  if (input.direction !== 'i_owe' && input.direction !== 'owed_to_me') {
    throw new Error('Choose who owes the action.')
  }
  if (!who || !action) throw new Error('A person and an action are required.')
  if (input.deadline && !/^\d{4}-\d{2}-\d{2}$/.test(input.deadline)) {
    throw new Error('The deadline must be a date.')
  }
  const me = getSyncState(db)?.account_email
  const matches = findPeople(db, who).filter((person) => person.email !== me)
  const person =
    matches.length === 1
      ? matches[0]!
      : (matches.find((item) =>
          [item.name.toLowerCase(), item.email].includes(who.toLowerCase())
        ) ?? null)
  return addManualLoop(db, {
    direction: input.direction,
    person,
    counterparty: person ? person.name || person.email : who,
    action,
    deadline: input.deadline || null,
    messageId: null
  })
}
