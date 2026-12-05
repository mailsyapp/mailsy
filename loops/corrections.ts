import { one, transaction } from './db.ts'
import type { Db, LoopRow } from './db.ts'
import { upsertPerson } from './sync.ts'

export const CORRECTIONS = ['wrong', 'closed', 'not-a-loop', 'reopen'] as const
export type Correction = (typeof CORRECTIONS)[number]

export function getLoop(db: Db, idText: string): LoopRow {
  const match = /^L?(\d+)$/i.exec(idText.trim())
  const loop = match ? one<LoopRow>(db, 'SELECT * FROM loops WHERE id = ?', Number(match[1])) : null
  if (!loop) throw new Error(`No loop with id "${idText}".`)
  return loop
}

export function correctLoop(db: Db, loop: LoopRow, kind: Correction, now = Date.now()): string {
  return transaction(db, () => {
    const recorded = db
      .prepare('INSERT OR IGNORE INTO corrections (loop_id, kind, created_at) VALUES (?, ?, ?)')
      .run(loop.id, kind, now)
    if (recorded.changes === 0) return `L${loop.id} was already corrected as ${kind}.`
    const event = (reason: string): void => {
      db.prepare(
        `INSERT INTO loop_events (loop_id, type, reason, at) VALUES (?, 'correct', ?, ?)`
      ).run(loop.id, reason, now)
    }
    if (kind === 'closed') {
      if (loop.status !== 'open') {
        db.prepare('DELETE FROM corrections WHERE loop_id = ? AND kind = ?').run(loop.id, kind)
        return `L${loop.id} is already ${loop.status}.`
      }
      db.prepare(
        `UPDATE loops SET status = 'closed', closed_how = 'manual', closed_at = ? WHERE id = ?`
      ).run(now, loop.id)
      event('I marked this loop closed by hand')
      return `L${loop.id} closed by hand.`
    }
    if (kind === 'reopen') {
      if (loop.status === 'open') {
        db.prepare('DELETE FROM corrections WHERE loop_id = ? AND kind = ?').run(loop.id, kind)
        return `L${loop.id} is already open.`
      }
      db.prepare(
        `UPDATE loops SET status = 'open', closed_how = NULL, closed_at = NULL,
           closed_by_message_id = NULL, closing_quote = NULL WHERE id = ?`
      ).run(loop.id)
      db.prepare(`DELETE FROM corrections WHERE loop_id = ? AND kind = 'closed'`).run(loop.id)
      event(`I reopened this loop; it had been ${loop.status} (${loop.closed_how ?? 'unknown'})`)
      return `L${loop.id} reopened.`
    }
    db.prepare(
      `UPDATE loops SET status = 'dropped', closed_how = 'manual', closed_at = ? WHERE id = ?`
    ).run(now, loop.id)
    event(
      kind === 'wrong'
        ? 'I marked this loop wrong (details such as person, direction or action are incorrect)'
        : 'I marked this as not a loop'
    )
    return `L${loop.id} dropped and recorded as ${kind}.`
  })
}

export function addManualLoop(
  db: Db,
  input: {
    direction: 'i_owe' | 'owed_to_me'
    person: { name: string; email: string } | null
    counterparty: string
    action: string
    deadline: string | null
    messageId: string | null
  },
  now = Date.now()
): number {
  return transaction(db, () => {
    const personId = input.person ? upsertPerson(db, input.person) : null
    const threadId = input.messageId
      ? (one<{ thread_id: string }>(
          db,
          'SELECT thread_id FROM messages WHERE id = ?',
          input.messageId
        )?.thread_id ?? null)
      : null
    if (input.messageId && !threadId)
      throw new Error(`No stored message with id ${input.messageId}.`)
    const inserted = db
      .prepare(
        `INSERT INTO loops (direction, person_id, counterparty, action, deadline, source_message_id,
           thread_id, evidence_quote, status, confidence, origin, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Added by hand: the extractor missed this loop.', 'open', 1, 'manual', ?)`
      )
      .run(
        input.direction,
        personId,
        input.counterparty,
        input.action,
        input.deadline,
        input.messageId,
        threadId,
        now
      )
    const loopId = Number(inserted.lastInsertRowid)
    db.prepare(
      `INSERT INTO loop_events (loop_id, message_id, type, reason, at) VALUES (?, ?, 'create', ?, ?)`
    ).run(loopId, input.messageId, 'Added by hand with `mailsy add`', now)
    return loopId
  })
}
