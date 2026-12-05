import { all, one } from './db.ts'
import type { Db } from './db.ts'
import { median } from './people.ts'

export interface Report {
  sinceMs: number
  days: number
  extractedLoops: number
  markedWrong: number
  markedNotALoop: number
  precision: number | null
  flaggedLoops: number
  flaggedMarkedBad: number
  missedAddedByHand: number
  closedAuto: number
  closedManual: number
  autoClosesReopened: number
  suggestionsShown: number
  suggestionsDecided: number
  suggestionsAccepted: number
  acceptance: number | null
  autoFiled: number
  autoFiledOverridden: number
  medianEmailToDecisionMs: number | null
  messagesProcessed: number
  rejectedOperations: number
  daily: { day: string; loops: number; bad: number; decided: number; accepted: number }[]
}

const BAD = `('wrong', 'not-a-loop')`

function localDay(ms: number): string {
  const date = new Date(ms)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function buildReport(db: Db, days: number, now = Date.now()): Report {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  const sinceMs = start.getTime()
  const count = (sql: string, ...params: (string | number)[]): number =>
    one<{ total: number }>(db, sql, ...params)?.total ?? 0

  const loops = all<{ id: number; created_at: number; flagged: number; bad: number }>(
    db,
    `SELECT id, created_at, flagged,
       EXISTS (SELECT 1 FROM corrections WHERE loop_id = loops.id AND kind IN ${BAD}) AS bad
     FROM loops WHERE origin = 'extracted' AND created_at >= ?`,
    sinceMs
  )
  const extractedLoops = loops.length
  const bad = loops.filter((loop) => loop.bad).length
  const decided = all<{
    decision: string
    my_decision: string
    decided_at: number
    auto_filed: number
    date_ms: number
  }>(
    db,
    `SELECT s.decision, s.my_decision, s.decided_at, s.auto_filed, m.date_ms
     FROM suggestions s JOIN messages m ON m.id = s.message_id
     WHERE s.my_decision IS NOT NULL AND m.date_ms >= ?`,
    sinceMs
  )
  const judged = decided.filter((row) => !row.auto_filed)
  const accepted = judged.filter((row) => row.decision === row.my_decision).length
  const outcomes = all<{ outcomes_json: string }>(
    db,
    `SELECT outcomes_json FROM extractions e JOIN messages m ON m.id = e.message_id WHERE m.date_ms >= ?`,
    sinceMs
  )
  let rejected = 0
  for (const row of outcomes) {
    for (const outcome of JSON.parse(row.outcomes_json) as { result: string }[]) {
      if (outcome.result === 'rejected') rejected++
    }
  }
  const daily = new Map<
    string,
    { day: string; loops: number; bad: number; decided: number; accepted: number }
  >()
  const dayOf = (
    ms: number
  ): { day: string; loops: number; bad: number; decided: number; accepted: number } => {
    const day = localDay(ms)
    if (!daily.has(day)) daily.set(day, { day, loops: 0, bad: 0, decided: 0, accepted: 0 })
    return daily.get(day)!
  }
  for (const loop of loops) {
    const entry = dayOf(loop.created_at)
    entry.loops++
    if (loop.bad) entry.bad++
  }
  for (const row of judged) {
    const entry = dayOf(row.date_ms)
    entry.decided++
    if (row.decision === row.my_decision) entry.accepted++
  }
  return {
    sinceMs,
    days,
    extractedLoops,
    markedWrong: count(
      `SELECT COUNT(*) AS total FROM corrections c JOIN loops l ON l.id = c.loop_id
       WHERE c.kind = 'wrong' AND l.origin = 'extracted' AND l.created_at >= ?`,
      sinceMs
    ),
    markedNotALoop: count(
      `SELECT COUNT(*) AS total FROM corrections c JOIN loops l ON l.id = c.loop_id
       WHERE c.kind = 'not-a-loop' AND l.origin = 'extracted' AND l.created_at >= ?`,
      sinceMs
    ),
    precision: extractedLoops === 0 ? null : (extractedLoops - bad) / extractedLoops,
    flaggedLoops: loops.filter((loop) => loop.flagged).length,
    flaggedMarkedBad: loops.filter((loop) => loop.flagged && loop.bad).length,
    missedAddedByHand: count(
      `SELECT COUNT(*) AS total FROM loops WHERE origin = 'manual' AND created_at >= ?`,
      sinceMs
    ),
    closedAuto: count(
      `SELECT COUNT(*) AS total FROM loops WHERE closed_how = 'auto' AND closed_at >= ?
         AND id NOT IN (SELECT loop_id FROM corrections WHERE kind IN ${BAD})`,
      sinceMs
    ),
    closedManual: count(
      `SELECT COUNT(*) AS total FROM corrections WHERE kind = 'closed' AND created_at >= ?`,
      sinceMs
    ),
    autoClosesReopened: count(
      `SELECT COUNT(*) AS total FROM corrections WHERE kind = 'reopen' AND created_at >= ?`,
      sinceMs
    ),
    suggestionsShown: count(
      `SELECT COUNT(*) AS total FROM suggestions s JOIN messages m ON m.id = s.message_id
       WHERE s.auto_filed = 0 AND m.date_ms >= ?`,
      sinceMs
    ),
    suggestionsDecided: judged.length,
    suggestionsAccepted: accepted,
    acceptance: judged.length === 0 ? null : accepted / judged.length,
    autoFiled: count(
      `SELECT COUNT(*) AS total FROM suggestions s JOIN messages m ON m.id = s.message_id
       WHERE s.auto_filed = 1 AND m.date_ms >= ?`,
      sinceMs
    ),
    autoFiledOverridden: decided.filter((row) => row.auto_filed && row.my_decision !== row.decision)
      .length,
    medianEmailToDecisionMs: median(decided.map((row) => row.decided_at - row.date_ms)),
    messagesProcessed: outcomes.length,
    rejectedOperations: rejected,
    daily: [...daily.values()].sort((a, b) => a.day.localeCompare(b.day))
  }
}
