import { app } from 'electron'
import { join } from 'path'
import { readFileSync, renameSync, writeFileSync } from 'fs'
import type { GmailClient } from '../auth'
import { getAccountEmail, getGmailClient, getMailSession, isSignedIn } from '../auth'
import { createUserLabelByName, findUserLabelByName } from './labels'
import { modifyLabels } from './modify'
import { isNotFoundError, withQuotaRetry } from './resilience'
import { SnoozeSchedule } from './snoozeSchedule'

export const SNOOZE_LABEL_NAME = 'Snoozed by Mailsy'

const MAX_TIMEOUT_MS = 2 ** 31 - 1
const RETRY_MS = 30_000
const LABEL_CACHE_MS = 5 * 60_000

let schedule: SnoozeSchedule | null = null
let wakeTimer: NodeJS.Timeout | null = null
let sweep: Promise<number> | null = null
const busy = new Set<string>()
let snoozeLabel: { session: symbol; id: string | null; at: number } | null = null
let labelLookup: { session: symbol; promise: ReturnType<typeof findUserLabelByName> } | null = null

function lookupSnoozeLabel(
  gmail: GmailClient,
  session: symbol
): ReturnType<typeof findUserLabelByName> {
  if (labelLookup?.session === session) return labelLookup.promise
  const promise = findUserLabelByName(gmail, SNOOZE_LABEL_NAME)
  const clear = (): void => {
    if (labelLookup?.promise === promise) labelLookup = null
  }
  labelLookup = { session, promise }
  void promise.then(clear, clear)
  return promise
}

export function forgetSnoozeLabel(name: string): void {
  if (name !== SNOOZE_LABEL_NAME) return
  snoozeLabel = null
  labelLookup = null
}

function getSchedule(): SnoozeSchedule {
  if (schedule) return schedule
  const path = join(app.getPath('userData'), 'snooze-schedules.json')
  let stored: Record<string, unknown> = {}
  try {
    stored = JSON.parse(readFileSync(path, 'utf8')) ?? {}
  } catch {
    stored = {}
  }
  schedule = new SnoozeSchedule(
    stored,
    (snapshot) => {
      const tmp = `${path}.tmp`
      writeFileSync(tmp, JSON.stringify(snapshot))
      renameSync(tmp, path)
    },
    (error) => console.warn('snooze schedule write failed:', error)
  )
  return schedule
}

export function getSnoozeUntil(threadId: string): number | null {
  const entry = getSchedule().entry(threadId)
  return entry && entry.state !== 'deleted' ? entry.restoreAt : null
}

export async function resolveSnoozeLabelId(
  gmail: GmailClient,
  createIfMissing: true
): Promise<string>
export async function resolveSnoozeLabelId(
  gmail: GmailClient,
  createIfMissing: false
): Promise<string | null>
export async function resolveSnoozeLabelId(
  gmail: GmailClient,
  createIfMissing: boolean
): Promise<string | null> {
  const session = getMailSession()
  if (snoozeLabel?.session === session && Date.now() - snoozeLabel.at < LABEL_CACHE_MS) {
    if (snoozeLabel.id) return snoozeLabel.id
    if (!createIfMissing) return null
  }
  const existing = await lookupSnoozeLabel(gmail, session)
  if (existing?.id) {
    snoozeLabel = { session, id: existing.id, at: Date.now() }
    return existing.id
  }
  if (!createIfMissing) {
    snoozeLabel = { session, id: null, at: Date.now() }
    return null
  }
  const created = await createUserLabelByName(gmail, SNOOZE_LABEL_NAME)
  if (!created.id) throw new Error('Gmail did not return an id for the snooze label')
  snoozeLabel = { session, id: created.id, at: Date.now() }
  return created.id
}

function armNextWake(minDelay = 0): void {
  if (wakeTimer) clearTimeout(wakeTimer)
  wakeTimer = null
  const store = getSchedule()
  const now = Date.now()
  const next = Math.min(
    store.needsRetry() ? now + RETRY_MS : Infinity,
    ...(isSignedIn()
      ? store.due().map(([, { restoreAt }]) => (restoreAt <= now ? now + minDelay : restoreAt))
      : [])
  )
  if (next === Infinity) return
  const delay = Math.min(next - now, MAX_TIMEOUT_MS)
  wakeTimer = setTimeout(() => {
    wakeTimer = null
    void sweepDueSnoozed().catch((e) => console.warn('snooze sweep failed:', e))
  }, delay)
}

async function exclusive<T>(threadId: string, action: () => Promise<T>): Promise<T> {
  if (busy.has(threadId)) throw new Error('A snooze action is already running for this thread')
  busy.add(threadId)
  try {
    return await action()
  } finally {
    busy.delete(threadId)
  }
}

export async function snoozeThread(threadId: string, restoreAt: number): Promise<void> {
  if (typeof threadId !== 'string' || !threadId.trim()) {
    throw new Error('Thread ID is required')
  }
  if (typeof restoreAt !== 'number' || !Number.isFinite(restoreAt) || restoreAt <= Date.now()) {
    throw new Error('Snooze wake time is required')
  }
  try {
    await exclusive(threadId, async () => {
      const gmail = getGmailClient()
      const session = getMailSession()
      const [account, labelId] = await Promise.all([
        getAccountEmail(),
        resolveSnoozeLabelId(gmail, true)
      ])
      if (session !== getMailSession()) throw new Error('Mail session changed')
      await getSchedule().park(threadId, restoreAt, account, () =>
        modifyLabels({
          kind: 'thread',
          id: threadId,
          addLabelIds: [labelId],
          removeLabelIds: ['INBOX']
        })
      )
    })
  } finally {
    armNextWake()
  }
}

export async function restoreThread(threadId: string): Promise<void> {
  if (typeof threadId !== 'string' || !threadId.trim()) {
    throw new Error('Thread ID is required')
  }
  try {
    await exclusive(threadId, async () => {
      const session = getMailSession()
      const labelId = await resolveSnoozeLabelId(getGmailClient(), false)
      await restoreLabels(threadId, labelId, session)
      getSchedule().forget(threadId)
    })
  } finally {
    armNextWake()
  }
}

function restoreLabels(threadId: string, labelId: string | null, session: symbol): Promise<void> {
  if (session !== getMailSession()) throw new Error('Mail session changed')
  return modifyLabels({
    kind: 'thread',
    id: threadId,
    addLabelIds: ['INBOX'],
    ...(labelId ? { removeLabelIds: [labelId] } : {})
  })
}

async function sweepSchedule(): Promise<number> {
  const store = getSchedule()
  store.retry()
  if (!isSignedIn()) return 0
  const due = store.due(Date.now())
  if (!due.length) return 0
  const gmail = getGmailClient()
  const session = getMailSession()
  const [labelId, account] = await Promise.all([
    resolveSnoozeLabelId(gmail, false),
    due.some(([, entry]) => entry.account) ? getAccountEmail() : undefined
  ])
  let restored = 0
  for (const [threadId, entry] of due) {
    if (session !== getMailSession()) break
    if (
      busy.has(threadId) ||
      store.entry(threadId) !== entry ||
      (entry.account && entry.account !== account)
    )
      continue
    await exclusive(threadId, async () => {
      try {
        const woke = await store.wake(
          threadId,
          labelId
            ? async () => {
                const { data } = await withQuotaRetry(
                  () => gmail.users.threads.get({ userId: 'me', id: threadId, format: 'minimal' }),
                  session,
                  { method: 'threads.get', cost: 20, site: 'snoozeWake' }
                )
                if (session !== getMailSession()) throw new Error('Mail session changed')
                return (
                  data.messages?.some((message) => message.labelIds?.includes(labelId)) ?? false
                )
              }
            : null,
          () => restoreLabels(threadId, labelId, session)
        )
        if (woke) restored++
      } catch (error) {
        if (isNotFoundError(error)) store.forget(threadId)
        else console.warn(`snooze wake for ${threadId} deferred:`, error)
      }
    })
  }
  return restored
}

export function sweepDueSnoozed(): Promise<number> {
  sweep ??= sweepSchedule().finally(() => {
    sweep = null
    armNextWake(RETRY_MS)
  })
  return sweep
}
