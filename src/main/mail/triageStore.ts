import { app } from 'electron'
import { readFileSync, renameSync, writeFileSync } from 'fs'
import { join } from 'path'
import { getAccountEmail, getMailSession } from '../auth'
import type { GmailClient } from '../auth'
import { withQuotaRetry } from './resilience'
import type { TriageState } from './triageState'

let accounts: Record<string, TriageState> | undefined
const initializing = new Map<symbol, Promise<TriageState>>()

function path(): string {
  return join(app.getPath('userData'), 'triage.json')
}

function states(): Record<string, TriageState> {
  if (!accounts) {
    try {
      accounts = JSON.parse(readFileSync(path(), 'utf8')) ?? {}
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      accounts = {}
    }
  }
  return accounts!
}

function save(account: string, state: TriageState): void {
  const next = { ...states(), [account]: state }
  const tmp = `${path()}.tmp`
  writeFileSync(tmp, JSON.stringify(next))
  renameSync(tmp, path())
  accounts = next
}

export async function getTriageState(gmail: GmailClient, session: symbol): Promise<TriageState> {
  const account = (await getAccountEmail()).toLowerCase()
  if (session !== getMailSession()) throw new Error('Mail session changed')
  const existing = states()[account]
  if (existing) return existing
  const pending = initializing.get(session)
  if (pending) return pending
  const init = (async (): Promise<TriageState> => {
    const startedAt = Date.now()
    const initialUnread: string[] = []
    let pageToken: string | undefined
    do {
      const { data } = await withQuotaRetry(
        () =>
          gmail.users.threads.list({
            userId: 'me',
            labelIds: ['INBOX', 'UNREAD'],
            maxResults: 500,
            pageToken
          }),
        session,
        { method: 'threads.list', cost: 100, site: 'triageState:initialUnread' }
      )
      for (const thread of data.threads ?? []) {
        if (thread.id) initialUnread.push(thread.id)
      }
      pageToken = data.nextPageToken ?? undefined
    } while (pageToken)
    if (session !== getMailSession()) throw new Error('Mail session changed')
    const state: TriageState = { startedAt, initialUnread, moves: {} }
    save(account, state)
    return state
  })()
  initializing.set(session, init)
  try {
    return await init
  } finally {
    initializing.delete(session)
  }
}

export async function recordTriageMove(
  id: string,
  group: 'Open' | 'Settled',
  at: number,
  gmail: GmailClient,
  session: symbol
): Promise<void> {
  await getTriageState(gmail, session)
  const account = (await getAccountEmail()).toLowerCase()
  if (session !== getMailSession()) throw new Error('Mail session changed')
  const state = states()[account]
  if ((state.moves[id]?.at ?? 0) > at) return
  save(account, { ...state, moves: { ...state.moves, [id]: { at, group } } })
}

export async function reopenSettledThreads(
  ids: Set<string>,
  snapshot: TriageState,
  session: symbol
): Promise<void> {
  if (!ids.size) return
  const account = (await getAccountEmail()).toLowerCase()
  if (session !== getMailSession()) return
  const state = states()[account]
  const moves = { ...state.moves }
  let changed = false
  for (const id of ids) {
    const move = moves[id]
    if (move === snapshot.moves[id] && move?.group === 'Settled') {
      moves[id] = { ...move, group: 'Open' }
      changed = true
    }
  }
  if (changed) save(account, { ...state, moves })
}
