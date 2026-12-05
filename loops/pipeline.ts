import { all, getSyncState } from './db.ts'
import type { Db } from './db.ts'
import { extractMessage } from './extract.ts'
import type { LlmProvider } from './llm/provider.ts'
import type { Me } from './render.ts'
import { suggestForMessage } from './triage.ts'

export function currentMe(db: Db): Me {
  const state = getSyncState(db)
  if (!state) throw new Error('Nothing synced yet. Run `mailsy sync` first.')
  return {
    name: state.my_name ?? '',
    email: state.account_email,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
  }
}

export interface PipelineResult {
  extracted: number
  created: number
  closed: number
  rejected: number
  suggested: number
}

export async function processPending(
  db: Db,
  llm: LlmProvider,
  me: Me,
  options: { triageSinceMs: number; log?: (line: string) => void }
): Promise<PipelineResult> {
  const log = options.log ?? (() => {})
  const pending = all<{ id: string; date_ms: number; is_from_me: number }>(
    db,
    `SELECT id, date_ms, is_from_me FROM messages
     WHERE id NOT IN (SELECT message_id FROM extractions)
     ORDER BY date_ms, id`
  )
  const result: PipelineResult = { extracted: 0, created: 0, closed: 0, rejected: 0, suggested: 0 }
  for (const [index, message] of pending.entries()) {
    const extraction = await extractMessage(db, llm, message.id, me)
    result.extracted++
    for (const outcome of extraction.outcomes) {
      if (outcome.result === 'created') result.created++
      if (outcome.result === 'closed') result.closed++
      if (outcome.result === 'rejected') result.rejected++
    }
    if ((index + 1) % 25 === 0) log(`  extracted ${index + 1}/${pending.length}`)
  }
  result.suggested = await ensureSuggestions(db, llm, me, options.triageSinceMs)
  return result
}

export async function ensureSuggestions(
  db: Db,
  llm: LlmProvider,
  me: Me,
  sinceMs: number
): Promise<number> {
  const missing = all<{ id: string }>(
    db,
    `SELECT id FROM messages
     WHERE is_from_me = 0 AND date_ms >= ?
       AND id IN (SELECT message_id FROM extractions)
       AND id NOT IN (SELECT message_id FROM suggestions)
     ORDER BY date_ms, id`,
    sinceMs
  )
  for (const message of missing) await suggestForMessage(db, llm, message.id, me)
  return missing.length
}
