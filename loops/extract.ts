import { all, one, transaction } from './db.ts'
import type { Db, LoopRow, MessageRow } from './db.ts'
import { parseJsonObject } from './llm/provider.ts'
import type { LlmProvider } from './llm/provider.ts'
import type { Address } from './normalize.ts'
import { loadPrompt } from './prompts.ts'
import { addresses, renderLoop, renderMessage } from './render.ts'
import type { Me } from './render.ts'
import {
  CLOSE_OTHER_THREAD_MIN,
  CLOSE_SAME_THREAD_MIN,
  FLAG_BELOW,
  actionSimilarity,
  cleanQuote,
  hasDeadlineCue,
  isCourtesy,
  quoteAppearsIn,
  validDeadline
} from './rules.ts'
import { upsertPerson } from './sync.ts'

const NEW_BODY_LIMIT = 6000
const CONTEXT_BODY_LIMIT = 1000
const CONTEXT_MESSAGES = 6
const CONTEXT_LOOPS = 30

export interface Outcome {
  op: string
  result: 'created' | 'merged' | 'updated' | 'closed' | 'rejected' | 'skipped'
  loopId?: number
  why?: string
  action?: string
}

export interface ExtractionResult {
  messageId: string
  model: string
  outcomes: Outcome[]
  reused: boolean
}

interface RawOperation {
  op?: unknown
  loop_id?: unknown
  direction?: unknown
  counterparty?: unknown
  counterparty_email?: unknown
  action?: unknown
  deadline?: unknown
  deadline_quote?: unknown
  evidence_quote?: unknown
  close_status?: unknown
  confidence?: unknown
  reason?: unknown
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function confidenceOf(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.min(1, Math.max(0, number))
}

export function otherParties(message: MessageRow, me: Me): Address[] {
  const everyone = [
    { name: message.from_name, email: message.from_email },
    ...addresses(message.to_json),
    ...addresses(message.cc_json)
  ]
  const seen = new Set<string>()
  return everyone.filter((address) => {
    if (!address.email || address.email === me.email || seen.has(address.email)) return false
    if (message.is_from_me && address.email === message.from_email) return false
    seen.add(address.email)
    return true
  })
}

function contextLoops(db: Db, message: MessageRow, me: Me): LoopRow[] {
  const personIds = otherParties(message, me)
    .map((address) =>
      one<{ id: number }>(db, 'SELECT id FROM people WHERE email = ?', address.email)
    )
    .filter((row): row is { id: number } => row !== null)
    .map((row) => row.id)
  const placeholders = personIds.map(() => '?').join(',') || 'NULL'
  return all<LoopRow>(
    db,
    `SELECT * FROM loops
     WHERE status = 'open' AND created_at <= ?
       AND (thread_id = ? OR person_id IN (${placeholders}))
     ORDER BY (thread_id = ?) DESC, created_at DESC LIMIT ${CONTEXT_LOOPS}`,
    message.date_ms,
    message.thread_id,
    ...personIds,
    message.thread_id
  )
}

function resolveCounterparty(
  db: Db,
  message: MessageRow,
  me: Me,
  op: RawOperation
): { personId: number | null; name: string; guessed: boolean } {
  const parties = otherParties(message, me)
  const email = text(op.counterparty_email).toLowerCase()
  const name = text(op.counterparty)
  const byEmail = parties.find((party) => party.email === email)
  const firstName = name.toLowerCase().split(/\s+/)[0] ?? ''
  const byName =
    firstName.length > 1
      ? parties.find((party) => party.name.toLowerCase().split(/\s+/).includes(firstName))
      : undefined
  const fallback = message.is_from_me
    ? parties[0]
    : { name: message.from_name, email: message.from_email }
  const chosen = byEmail ?? byName ?? fallback
  if (!chosen?.email) return { personId: null, name: name || 'Unknown', guessed: true }
  return {
    personId: upsertPerson(db, chosen),
    name: name || chosen.name || chosen.email,
    guessed: !byEmail && !byName && message.is_from_me === 1 && parties.length > 1
  }
}

function addEvent(
  db: Db,
  loopId: number,
  message: MessageRow,
  type: string,
  quote: string,
  reason: string,
  confidence: number,
  extractionId: number
): void {
  db.prepare(
    `INSERT INTO loop_events (loop_id, message_id, type, quote, reason, confidence, extraction_id, at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(loopId, message.id, type, quote, reason, confidence, extractionId, message.date_ms)
}

function applyOperation(
  db: Db,
  message: MessageRow,
  me: Me,
  op: RawOperation,
  automated: boolean,
  context: Map<number, LoopRow>,
  extractionId: number
): Outcome {
  const kind = text(op.op)
  const sources = [message.body_text, message.subject]
  const quote = cleanQuote(op.evidence_quote)
  const confidence = confidenceOf(op.confidence)
  const reason = text(op.reason)
  const action = text(op.action)
  const reject = (why: string, loopId?: number): Outcome => ({
    op: kind,
    result: 'rejected',
    why,
    action,
    ...(loopId ? { loopId } : {})
  })
  if (!quoteAppearsIn(quote, sources)) {
    return reject('evidence quote does not appear word for word in the message')
  }
  const deadlineQuote = cleanQuote(op.deadline_quote)
  const deadline =
    deadlineQuote && quoteAppearsIn(deadlineQuote, sources, 2)
      ? validDeadline(op.deadline, message.date_ms)
      : null

  if (kind === 'create') {
    const direction = text(op.direction)
    if (direction !== 'i_owe' && direction !== 'owed_to_me') return reject('missing direction')
    if (!action) return reject('missing action')
    if (isCourtesy(quote)) return reject('evidence is a courtesy or open offer, not a commitment')
    if (automated && !deadline) return reject('automated mail without a stated deadline')
    const who = resolveCounterparty(db, message, me, op)
    const existing = all<LoopRow>(
      db,
      `SELECT * FROM loops WHERE status = 'open' AND direction = ? AND thread_id = ?
         AND (person_id IS ? OR person_id = ?)`,
      direction,
      message.thread_id,
      who.personId,
      who.personId
    ).find((loop) => actionSimilarity(loop.action, action, who.name) >= 0.6)
    if (existing) {
      if (deadline && !existing.deadline) {
        db.prepare('UPDATE loops SET deadline = ?, deadline_quote = ? WHERE id = ?').run(
          deadline,
          deadlineQuote,
          existing.id
        )
      }
      addEvent(
        db,
        existing.id,
        message,
        'update',
        quote,
        'repeat of this loop',
        confidence,
        extractionId
      )
      return { op: kind, result: 'merged', loopId: existing.id, action }
    }
    const flags: string[] = []
    if (confidence < FLAG_BELOW) flags.push(`low confidence (${confidence.toFixed(2)})`)
    if (who.guessed) flags.push('counterparty guessed from recipients')
    const onCcOnly =
      !message.is_from_me &&
      !addresses(message.to_json).some((address) => address.email === me.email) &&
      addresses(message.cc_json).some((address) => address.email === me.email)
    if (onCcOnly && direction === 'i_owe') flags.push('I am only on cc')
    const inserted = db
      .prepare(
        `INSERT INTO loops (direction, person_id, counterparty, action, deadline, deadline_quote,
           source_message_id, thread_id, evidence_quote, status, confidence, flagged, flag_reason,
           origin, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, 'extracted', ?)`
      )
      .run(
        direction,
        who.personId,
        who.name,
        action,
        deadline,
        deadline ? deadlineQuote : null,
        message.id,
        message.thread_id,
        quote,
        confidence,
        flags.length > 0 ? 1 : 0,
        flags.join('; ') || null,
        message.date_ms
      )
    const loopId = Number(inserted.lastInsertRowid)
    addEvent(db, loopId, message, 'create', quote, reason, confidence, extractionId)
    return { op: kind, result: 'created', loopId, action }
  }

  const idMatch = /^L?(\d+)$/i.exec(text(op.loop_id))
  const target = idMatch ? context.get(Number(idMatch[1])) : undefined
  if (!target) return reject('refers to a loop that was not offered as open')
  const current = one<LoopRow>(db, 'SELECT * FROM loops WHERE id = ?', target.id)
  if (!current || current.status !== 'open') return reject('loop is no longer open', target.id)

  if (kind === 'update') {
    if (deadline) {
      db.prepare('UPDATE loops SET deadline = ?, deadline_quote = ? WHERE id = ?').run(
        deadline,
        deadlineQuote,
        current.id
      )
    }
    const changed = action !== '' && action !== current.action
    if (changed) db.prepare('UPDATE loops SET action = ? WHERE id = ?').run(action, current.id)
    const note = changed ? `${reason} (action was: "${current.action}")`.trim() : reason
    addEvent(db, current.id, message, 'update', quote, note, confidence, extractionId)
    return {
      op: kind,
      result: 'updated',
      loopId: current.id,
      action: changed ? action : current.action
    }
  }

  if (kind === 'close') {
    const sameThread = current.thread_id === message.thread_id
    const needed = sameThread ? CLOSE_SAME_THREAD_MIN : CLOSE_OTHER_THREAD_MIN
    if (confidence < needed) {
      const why = `close confidence ${confidence.toFixed(2)} is below ${needed} (${sameThread ? 'same thread' : 'other thread'})`
      addEvent(db, current.id, message, 'close_rejected', quote, why, confidence, extractionId)
      return reject(why, current.id)
    }
    const status = text(op.close_status) === 'dropped' ? 'dropped' : 'closed'
    db.prepare(
      `UPDATE loops SET status = ?, closed_by_message_id = ?, closing_quote = ?, closed_how = 'auto',
         closed_at = ? WHERE id = ?`
    ).run(status, message.id, quote, message.date_ms, current.id)
    addEvent(db, current.id, message, 'close', quote, reason, confidence, extractionId)
    return { op: kind, result: 'closed', loopId: current.id, action: current.action }
  }
  return reject(`unknown operation "${kind}"`)
}

export function buildExtractionRequest(
  db: Db,
  message: MessageRow,
  me: Me
): { request: { system: string; user: string }; version: string; context: Map<number, LoopRow> } {
  const prompt = loadPrompt('extract')
  const earlier = all<MessageRow>(
    db,
    `SELECT * FROM messages WHERE thread_id = ? AND (date_ms < ? OR (date_ms = ? AND id < ?))
     ORDER BY date_ms DESC, id DESC LIMIT ${CONTEXT_MESSAGES}`,
    message.thread_id,
    message.date_ms,
    message.date_ms,
    message.id
  ).reverse()
  const loops = contextLoops(db, message, me)
  const request = prompt.render({
    me_name: me.name || me.email,
    me_email: me.email,
    new_message: renderMessage(message, me, NEW_BODY_LIMIT),
    thread_context:
      earlier.map((item) => renderMessage(item, me, CONTEXT_BODY_LIMIT)).join('\n\n') || '(none)',
    open_loops:
      loops.map((loop) => renderLoop(loop, me, loop.thread_id === message.thread_id)).join('\n') ||
      '(none)'
  })
  return {
    request,
    version: prompt.version,
    context: new Map(loops.map((loop) => [loop.id, loop]))
  }
}

function insertExtraction(
  db: Db,
  messageId: string,
  version: string,
  model: string,
  raw: string,
  latencyMs: number
): number {
  const inserted = db
    .prepare(
      `INSERT INTO extractions (message_id, prompt_version, model, raw_output, outcomes_json, latency_ms, created_at)
       VALUES (?, ?, ?, ?, '[]', ?, ?)`
    )
    .run(messageId, version, model, raw, latencyMs, Date.now())
  return Number(inserted.lastInsertRowid)
}

export async function extractMessage(
  db: Db,
  llm: LlmProvider,
  messageId: string,
  me: Me
): Promise<ExtractionResult> {
  const previous = one<{ model: string; outcomes_json: string }>(
    db,
    'SELECT model, outcomes_json FROM extractions WHERE message_id = ?',
    messageId
  )
  if (previous) {
    return {
      messageId,
      model: previous.model,
      outcomes: JSON.parse(previous.outcomes_json) as Outcome[],
      reused: true
    }
  }
  const message = one<MessageRow>(db, 'SELECT * FROM messages WHERE id = ?', messageId)
  if (!message) throw new Error(`Unknown message ${messageId}`)
  const save = (extractionId: number, outcomes: Outcome[]): void => {
    db.prepare('UPDATE extractions SET outcomes_json = ? WHERE id = ?').run(
      JSON.stringify(outcomes),
      extractionId
    )
  }

  if (message.is_automated && !hasDeadlineCue(message)) {
    const outcomes: Outcome[] = [
      {
        op: 'none',
        result: 'skipped',
        why: `automated mail (${message.automated_reason}) with no deadline wording; not sent to the model`
      }
    ]
    transaction(db, () => save(insertExtraction(db, messageId, 'rule', 'rule', '', 0), outcomes))
    return { messageId, model: 'rule', outcomes, reused: false }
  }

  const { request, version, context } = buildExtractionRequest(db, message, me)
  const started = Date.now()
  const raw = await llm.complete(request)
  const latency = Date.now() - started
  const parsed = parseJsonObject(raw)
  const operations = Array.isArray(parsed.operations) ? (parsed.operations as RawOperation[]) : []
  const automated = message.is_automated === 1 || parsed.is_automated === true
  const outcomes = transaction(db, () => {
    const extractionId = insertExtraction(db, messageId, version, llm.model, raw, latency)
    const results = operations
      .filter((op) => typeof op === 'object' && op !== null)
      .map((op) => applyOperation(db, message, me, op, automated, context, extractionId))
    save(extractionId, results)
    return results
  })
  return { messageId, model: llm.model, outcomes, reused: false }
}
