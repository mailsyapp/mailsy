export type PendingSnooze = {
  restoreAt: number
  account: string
  labelId: string
  previous: number | null
  inboxWitnesses?: string[]
}
export type SnoozeEntry = number | PendingSnooze
export type SnoozeSchedule = Map<string, SnoozeEntry>
type MessageLabels = { id?: string | null; labelIds?: string[] | null }

export function updateSnoozeSchedule(
  current: SnoozeSchedule,
  threadId: string,
  entry: SnoozeEntry | null,
  persist: (next: SnoozeSchedule) => void,
  onPersistFailure: (error: unknown) => void
): SnoozeSchedule {
  const next = new Map(current)
  if (entry === null) next.delete(threadId)
  else next.set(threadId, entry)
  try {
    persist(next)
  } catch (error) {
    if (entry !== null && typeof entry === 'object') throw error
    onPersistFailure(error)
  }
  return next
}

export function isSnoozeEntry(value: unknown): value is SnoozeEntry {
  if (typeof value === 'number') return Number.isFinite(value)
  if (!value || typeof value !== 'object') return false
  const pending = value as Partial<PendingSnooze>
  return (
    Number.isFinite(pending.restoreAt) &&
    typeof pending.account === 'string' &&
    typeof pending.labelId === 'string' &&
    (pending.previous === null || Number.isFinite(pending.previous)) &&
    (pending.inboxWitnesses === undefined ||
      (Array.isArray(pending.inboxWitnesses) &&
        pending.inboxWitnesses.every((id) => typeof id === 'string')))
  )
}

export function inboxWitnesses(messages: MessageLabels[]): string[] {
  return messages.flatMap(({ id, labelIds }) => (id && labelIds?.includes('INBOX') ? [id] : []))
}

export function parkingWasApplied(intent: PendingSnooze, messages: MessageLabels[]): boolean {
  const parked = (message: MessageLabels): boolean =>
    message.labelIds?.includes(intent.labelId) === true
  if (intent.previous === null) return messages.some(parked)
  const witnesses = intent.inboxWitnesses
  return (
    !!witnesses?.length &&
    witnesses.every((id) =>
      messages.some(
        (message) => message.id === id && parked(message) && !message.labelIds?.includes('INBOX')
      )
    )
  )
}

function wasRejected(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  return status !== undefined && status >= 400 && status < 500 && status !== 408
}

export async function parkWithIntent(
  intent: PendingSnooze,
  write: (entry: SnoozeEntry | null) => void,
  park: () => Promise<void>
): Promise<void> {
  write(intent)
  try {
    await park()
  } catch (error) {
    if (wasRejected(error)) write(intent.previous)
    throw error
  }
  write(intent.restoreAt)
}

export async function reconcileIntent(
  intent: PendingSnooze,
  wasParked: () => Promise<boolean>,
  write: (entry: SnoozeEntry | null) => void
): Promise<void> {
  write((await wasParked()) ? intent.restoreAt : intent.previous)
}
