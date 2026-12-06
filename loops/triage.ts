import { all, one } from './db.ts'
import type { Db, LoopRow, MessageRow, SuggestionRow } from './db.ts'
import { parseJsonObject } from './llm/provider.ts'
import type { LlmProvider } from './llm/provider.ts'
import { loadPrompt } from './prompts.ts'
import { renderMessage } from './render.ts'
import type { Me } from './render.ts'
import { bulkBucket, cleanQuote, quoteAppearsIn } from './rules.ts'

export const DECISIONS = ['reply', 'wait', 'schedule', 'file', 'drop'] as const
export type Decision = (typeof DECISIONS)[number]
const BUCKETS = ['receipts', 'newsletters', 'notifications']

function touchedLoops(db: Db, messageId: string): (LoopRow & { event: string })[] {
  return all<LoopRow & { event: string }>(
    db,
    `SELECT loops.*, loop_events.type AS event FROM loop_events
     JOIN loops ON loops.id = loop_events.loop_id
     WHERE loop_events.message_id = ? AND loop_events.type IN ('create', 'update', 'close')
     ORDER BY loop_events.id`,
    messageId
  )
}

function store(
  db: Db,
  message: MessageRow,
  values: {
    decision: Decision
    reason: string
    quote: string
    verified: boolean
    bucket: string | null
    autoFiled: boolean
    version: string
    model: string
    raw: string
  }
): void {
  db.prepare(
    `INSERT OR IGNORE INTO suggestions (message_id, decision, reason, evidence_quote, evidence_verified,
       bucket, auto_filed, prompt_version, model, raw_output, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    message.id,
    values.decision,
    values.reason,
    values.quote,
    values.verified ? 1 : 0,
    values.bucket,
    values.autoFiled ? 1 : 0,
    values.version,
    values.model,
    values.raw,
    Date.now()
  )
}

export async function suggestForMessage(
  db: Db,
  llm: LlmProvider,
  messageId: string,
  me: Me
): Promise<SuggestionRow | null> {
  const existing = (): SuggestionRow | null =>
    one<SuggestionRow>(db, 'SELECT * FROM suggestions WHERE message_id = ?', messageId)
  const previous = existing()
  if (previous) return previous
  const message = one<MessageRow>(db, 'SELECT * FROM messages WHERE id = ?', messageId)
  if (!message || message.is_from_me) return null
  const touched = touchedLoops(db, messageId)

  if (message.is_automated && touched.length === 0) {
    const { bucket, why } = bulkBucket(message)
    store(db, message, {
      decision: 'file',
      reason: `Auto-filed under ${bucket}: ${why} (${message.automated_reason}) and no deadline that applies to you.`,
      quote: message.subject || message.body_text.split('\n')[0] || '',
      verified: true,
      bucket,
      autoFiled: true,
      version: 'rule',
      model: 'rule',
      raw: ''
    })
    return existing()
  }

  const prompt = loadPrompt('triage')
  const earlier = all<MessageRow>(
    db,
    `SELECT * FROM messages WHERE thread_id = ? AND (date_ms < ? OR (date_ms = ? AND id < ?))
     ORDER BY date_ms DESC, id DESC LIMIT 4`,
    message.thread_id,
    message.date_ms,
    message.date_ms,
    message.id
  ).reverse()
  const raw = await llm.complete(
    prompt.render({
      me_name: me.name || me.email,
      me_email: me.email,
      new_message: renderMessage(message, me, 6000),
      thread_context: earlier.map((item) => renderMessage(item, me, 800)).join('\n\n') || '(none)',
      touched_loops:
        touched
          .map((loop) =>
            JSON.stringify({
              event: loop.event,
              direction: loop.direction,
              action: loop.action,
              deadline: loop.deadline
            })
          )
          .join('\n') || '(none)'
    })
  )
  const parsed = parseJsonObject(raw)
  const decision = DECISIONS.find((value) => value === parsed.decision)
  if (!decision) throw new Error(`Model returned an unknown triage decision for ${messageId}`)
  const quote = cleanQuote(parsed.evidence_quote)
  const verified = quoteAppearsIn(quote, [message.body_text, message.subject])
  const bucket =
    typeof parsed.bucket === 'string' && BUCKETS.includes(parsed.bucket) ? parsed.bucket : null
  store(db, message, {
    decision,
    reason: typeof parsed.reason === 'string' ? parsed.reason.trim() : '',
    quote: verified ? quote : message.subject,
    verified,
    bucket,
    autoFiled: false,
    version: prompt.version,
    model: llm.model,
    raw
  })
  return existing()
}
