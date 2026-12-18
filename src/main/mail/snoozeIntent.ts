export type PendingSnooze = {
  restoreAt: number
  account: string
  labelId: string
  previous: number | null
}
export type SnoozeEntry = number | PendingSnooze
export type SnoozeSchedule = Map<string, SnoozeEntry>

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
    (pending.previous === null || Number.isFinite(pending.previous))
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
  hasParkingLabel: () => Promise<boolean>,
  write: (entry: SnoozeEntry | null) => void
): Promise<void> {
  write((await hasParkingLabel()) ? intent.restoreAt : intent.previous)
}
