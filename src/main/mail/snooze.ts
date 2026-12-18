import { app } from 'electron'
import { join } from 'path'
import { readFileSync, renameSync, writeFileSync } from 'fs'
import type { gmail_v1 } from 'googleapis'
import type { GmailClient } from '../auth'
import { getGmailClient, getMailSession, isSignedIn } from '../auth'
import { createUserLabelByName, findUserLabelByName } from './labels'
import { modifyLabels } from './modify'
import { isNotFoundError, withQuotaRetry } from './resilience'
import {
  isSnoozeEntry,
  inboxWitnesses,
  parkWithIntent,
  parkingWasApplied,
  reconcileIntent,
  updateSnoozeSchedule,
  type SnoozeEntry,
  type SnoozeSchedule
} from './snoozeIntent'

export const SNOOZE_LABEL_NAME = 'Snoozed by Mailsy'

const MAX_TIMEOUT_MS = 2 ** 31 - 1
const RETRY_MS = 30_000

let schedule: SnoozeSchedule | null = null
let wakeTimer: NodeJS.Timeout | null = null
let sweep: Promise<number> | null = null
const parking = new Set<string>()

function getSchedule(): SnoozeSchedule {
  if (schedule) return schedule
  try {
    const parsed = JSON.parse(readFileSync(storePath(), 'utf8')) as Record<string, unknown>
    schedule = new Map(
      Object.entries(parsed).filter((entry): entry is [string, SnoozeEntry] =>
        isSnoozeEntry(entry[1])
      )
    )
  } catch {
    schedule = new Map()
  }
  return schedule
}

export function getSnoozeUntil(threadId: string): number | null {
  const entry = getSchedule().get(threadId)
  return typeof entry === 'number' ? entry : (entry?.restoreAt ?? null)
}

function storePath(): string {
  return join(app.getPath('userData'), 'snooze-schedules.json')
}

function persistSchedule(next: SnoozeSchedule): void {
  const path = storePath()
  const tmp = `${path}.tmp`
  writeFileSync(tmp, JSON.stringify(Object.fromEntries(next)))
  renameSync(tmp, path)
}

function writeEntry(threadId: string, entry: SnoozeEntry | null): void {
  schedule = updateSnoozeSchedule(getSchedule(), threadId, entry, persistSchedule, (error) =>
    console.warn('snooze schedule write failed:', error)
  )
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
  const existing = await findUserLabelByName(gmail, SNOOZE_LABEL_NAME)
  if (existing?.id) return existing.id
  if (!createIfMissing) return null
  const created = await createUserLabelByName(gmail, SNOOZE_LABEL_NAME)
  if (!created.id) throw new Error('Gmail did not return an id for the snooze label')
  return created.id
}

function armNextWake(minDelay = 0): void {
  if (wakeTimer) clearTimeout(wakeTimer)
  wakeTimer = null
  if (!isSignedIn()) return
  const now = Date.now()
  const next = Math.min(
    ...[...getSchedule().values()].map((entry) =>
      typeof entry === 'number' ? (entry <= now ? now + minDelay : entry) : now + RETRY_MS
    )
  )
  if (next === Infinity) {
    return
  }
  const delay = Math.min(next - now, MAX_TIMEOUT_MS)
  wakeTimer = setTimeout(() => {
    wakeTimer = null
    void sweepDueSnoozed().catch((e) => console.warn('snooze sweep failed:', e))
  }, delay)
}

function recall(threadId: string): void {
  if (getSchedule().has(threadId)) writeEntry(threadId, null)
}

async function accountOf(gmail: GmailClient, session: symbol): Promise<string> {
  const { data } = await withQuotaRetry(() => gmail.users.getProfile({ userId: 'me' }), session)
  if (!data.emailAddress) throw new Error('Could not determine the signed-in Gmail address')
  return data.emailAddress
}

async function threadMessages(
  gmail: GmailClient,
  session: symbol,
  threadId: string
): Promise<gmail_v1.Schema$Message[]> {
  const { data } = await withQuotaRetry(
    () => gmail.users.threads.get({ userId: 'me', id: threadId, format: 'minimal' }),
    session
  )
  return data.messages ?? []
}

export async function snoozeThread(threadId: string, restoreAt: number): Promise<void> {
  if (typeof threadId !== 'string' || !threadId.trim()) {
    throw new Error('Thread ID is required')
  }
  if (typeof restoreAt !== 'number' || !Number.isFinite(restoreAt) || restoreAt <= Date.now()) {
    throw new Error('Snooze wake time is required')
  }
  const gmail = getGmailClient()
  const session = getMailSession()
  const previous = getSchedule().get(threadId)
  if (parking.has(threadId) || typeof previous === 'object') {
    throw new Error('A snooze is already pending for this thread')
  }
  parking.add(threadId)
  try {
    const [account, labelId, witnesses] = await Promise.all([
      accountOf(gmail, session),
      resolveSnoozeLabelId(gmail, true),
      previous === undefined
        ? undefined
        : threadMessages(gmail, session, threadId).then(inboxWitnesses)
    ])
    if (session !== getMailSession()) throw new Error('Mail session changed')
    await parkWithIntent(
      { restoreAt, account, labelId, previous: previous ?? null, inboxWitnesses: witnesses },
      (entry) => writeEntry(threadId, entry),
      () =>
        modifyLabels({
          kind: 'thread',
          id: threadId,
          addLabelIds: [labelId],
          removeLabelIds: ['INBOX']
        })
    )
  } finally {
    parking.delete(threadId)
    armNextWake()
  }
}

export async function restoreThread(threadId: string): Promise<void> {
  if (typeof threadId !== 'string' || !threadId.trim()) {
    throw new Error('Thread ID is required')
  }
  if (parking.has(threadId)) throw new Error('A snooze is already pending for this thread')
  const gmail = getGmailClient()
  const session = getMailSession()
  const labelId = await resolveSnoozeLabelId(gmail, false)
  if (session !== getMailSession()) throw new Error('Mail session changed')
  await modifyLabels({
    kind: 'thread',
    id: threadId,
    addLabelIds: ['INBOX'],
    ...(labelId ? { removeLabelIds: [labelId] } : {})
  })
  recall(threadId)
}

async function reconcilePending(): Promise<void> {
  const pending = [...getSchedule()].filter(([, entry]) => typeof entry === 'object')
  if (pending.length === 0) return
  const gmail = getGmailClient()
  const session = getMailSession()
  const account = await accountOf(gmail, session)
  for (const [threadId, intent] of pending) {
    if (typeof intent !== 'object' || intent.account !== account || parking.has(threadId)) continue
    try {
      await reconcileIntent(
        intent,
        async () => {
          try {
            return parkingWasApplied(intent, await threadMessages(gmail, session, threadId))
          } catch (error) {
            if (isNotFoundError(error)) return false
            throw error
          }
        },
        (entry) => {
          if (session === getMailSession() && getSchedule().get(threadId) === intent) {
            writeEntry(threadId, entry)
          }
        }
      )
    } catch (error) {
      console.warn('pending snooze reconciliation deferred:', error)
    }
  }
}

async function sweepSchedule(): Promise<number> {
  if (!isSignedIn()) return 0
  const session = getMailSession()
  try {
    await reconcilePending()
  } catch (error) {
    console.warn('pending snooze lookup deferred:', error)
  }
  const now = Date.now()
  const due = [...getSchedule()].filter(([, entry]) => typeof entry === 'number' && entry <= now)
  let restored = 0
  for (const [threadId, entry] of due) {
    if (session !== getMailSession()) break
    if (parking.has(threadId) || getSchedule().get(threadId) !== entry) continue
    try {
      await restoreThread(threadId)
      restored++
    } catch (e) {
      if (isNotFoundError(e)) recall(threadId)
      else console.warn(`snooze wake for ${threadId} deferred:`, e)
    }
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
