import type { gmail_v1 } from 'googleapis'
import { getMailSession, onSessionEnded } from '../auth'
import type { GmailClient } from '../auth'
import { withQuotaRetry } from './resilience'

const WINDOW_MS = 5000
const cache = new Map<string, { at: number; promise: Promise<gmail_v1.Schema$Thread> }>()
let cacheSession = getMailSession()

onSessionEnded(() => {
  cache.clear()
  cacheSession = getMailSession()
})

export function fetchThreadMetadata(
  gmail: GmailClient,
  session: symbol,
  id: string
): Promise<gmail_v1.Schema$Thread> {
  if (session !== cacheSession) {
    cache.clear()
    cacheSession = session
  }
  const now = Date.now()
  const hit = cache.get(id)
  if (hit && now - hit.at < WINDOW_MS) return hit.promise
  const promise = withQuotaRetry(
    () =>
      gmail.users.threads.get({
        userId: 'me',
        id,
        format: 'metadata',
        metadataHeaders: ['From', 'Subject', 'Date']
      }),
    session,
    { method: 'threads.get', cost: 20, site: 'threadMetadata' }
  ).then(({ data }) => data)
  cache.set(id, { at: now, promise })
  void promise.catch(() => {
    if (cache.get(id)?.promise === promise) cache.delete(id)
  })
  return promise
}
