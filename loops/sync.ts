import { getSyncState, one, transaction } from './db.ts'
import type { Db } from './db.ts'
import type { GmailReader } from './gmail.ts'
import { normalizeMessage } from './normalize.ts'
import type { Address, NormalizedMessage } from './normalize.ts'

const SKIPPED_LABELS = ['DRAFT', 'SPAM', 'TRASH', 'CHAT']
const FETCH_CONCURRENCY = 8

export interface SyncResult {
  mode: 'backfill' | 'incremental' | 'relist'
  listed: number
  stored: number
  accountEmail: string
}

export function upsertPerson(db: Db, address: Address): number | null {
  if (!address.email) return null
  const domain = address.email.split('@')[1] ?? ''
  db.prepare(
    `INSERT INTO people (email, name, domain) VALUES (?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET name = CASE WHEN excluded.name != '' THEN excluded.name ELSE people.name END`
  ).run(address.email, address.name, domain)
  return one<{ id: number }>(db, 'SELECT id FROM people WHERE email = ?', address.email)?.id ?? null
}

export function storeMessage(db: Db, message: NormalizedMessage, accountEmail: string): boolean {
  if (!message.id || !message.threadId) return false
  if (one(db, 'SELECT 1 AS found FROM messages WHERE id = ?', message.id)) return false
  transaction(db, () => {
    db.prepare(
      `INSERT INTO threads (id, subject, last_message_at) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         last_message_at = MAX(threads.last_message_at, excluded.last_message_at),
         subject = CASE WHEN threads.subject = '' THEN excluded.subject ELSE threads.subject END`
    ).run(message.threadId, message.subject, message.dateMs)
    db.prepare(
      `INSERT INTO messages (id, thread_id, rfc_message_id, from_name, from_email, to_json, cc_json,
         date_ms, subject, body_text, is_from_me, is_automated, automated_reason, attachments_json,
         label_ids_json, synced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      message.id,
      message.threadId,
      message.rfcMessageId,
      message.from.name,
      message.from.email,
      JSON.stringify(message.to),
      JSON.stringify(message.cc),
      message.dateMs,
      message.subject,
      message.bodyText,
      message.isFromMe ? 1 : 0,
      message.isAutomated ? 1 : 0,
      message.automatedReason,
      JSON.stringify(message.attachments),
      JSON.stringify(message.labelIds),
      Date.now()
    )
    const me = accountEmail.toLowerCase()
    for (const address of [message.from, ...message.to, ...message.cc]) {
      if (address.email !== me && !(message.isFromMe && address === message.from)) {
        upsertPerson(db, address)
      }
    }
    if (message.isFromMe && message.from.name) {
      db.prepare('UPDATE sync_state SET my_name = ? WHERE id = 1').run(message.from.name)
    }
  })
  return true
}

async function fetchAndStore(
  db: Db,
  gmail: GmailReader,
  ids: string[],
  accountEmail: string,
  log: (line: string) => void
): Promise<number> {
  const missing = ids.filter((id) => !one(db, 'SELECT 1 AS found FROM messages WHERE id = ?', id))
  let stored = 0
  let done = 0
  let next = 0
  let failure: unknown = null
  const workers = Array.from({ length: Math.min(FETCH_CONCURRENCY, missing.length) }, async () => {
    while (next < missing.length && failure === null) {
      const id = missing[next++]!
      try {
        const raw = await gmail.getMessage(id)
        done++
        if (done % 100 === 0) log(`  fetched ${done}/${missing.length}`)
        if (!raw) continue
        if ((raw.labelIds ?? []).some((label) => SKIPPED_LABELS.includes(label))) continue
        if (storeMessage(db, normalizeMessage(raw, accountEmail), accountEmail)) stored++
      } catch (error) {
        failure = error
      }
    }
  })
  await Promise.all(workers)
  if (failure !== null) throw failure
  return stored
}

export async function syncMail(
  db: Db,
  gmail: GmailReader,
  options: { backfillDays: number; log?: (line: string) => void }
): Promise<SyncResult> {
  const log = options.log ?? (() => {})
  const profile = await gmail.getProfile()
  const accountEmail = profile.emailAddress.toLowerCase()
  let state = getSyncState(db)
  if (state && state.account_email !== accountEmail) {
    throw new Error(
      `This database belongs to ${state.account_email} but you are signed in as ${accountEmail}. Use a different MAILSY_LOOPS_DIR.`
    )
  }
  if (!state) {
    db.prepare(
      'INSERT INTO sync_state (id, account_email, backfill_history_id) VALUES (1, ?, ?)'
    ).run(accountEmail, profile.historyId)
    state = getSyncState(db)!
  }
  const query = `newer_than:${options.backfillDays}d -in:chats -in:drafts`
  const finish = (historyId: string): void => {
    db.prepare('UPDATE sync_state SET history_id = ?, last_sync_at = ? WHERE id = 1').run(
      historyId,
      Date.now()
    )
  }

  if (!state.backfill_done_at) {
    log(`Backfilling the last ${options.backfillDays} days for ${accountEmail}...`)
    const ids = await gmail.listMessageIds(query)
    const stored = await fetchAndStore(db, gmail, ids, accountEmail, log)
    db.prepare('UPDATE sync_state SET backfill_done_at = ? WHERE id = 1').run(Date.now())
    finish(state.backfill_history_id ?? profile.historyId)
    return { mode: 'backfill', listed: ids.length, stored, accountEmail }
  }

  const history = await gmail.listAddedMessageIds(state.history_id ?? profile.historyId)
  if (history === 'expired') {
    log('History ID expired; re-listing recent mail to catch up...')
    const ids = await gmail.listMessageIds(query)
    const stored = await fetchAndStore(db, gmail, ids, accountEmail, log)
    finish(profile.historyId)
    return { mode: 'relist', listed: ids.length, stored, accountEmail }
  }
  const stored = await fetchAndStore(db, gmail, history.ids, accountEmail, log)
  finish(history.historyId ?? state.history_id ?? profile.historyId)
  return { mode: 'incremental', listed: history.ids.length, stored, accountEmail }
}
