type LiveEntry = { restoreAt: number; state: 'pending' | 'confirmed'; account?: string }
type Entry = LiveEntry | { state: 'deleted' }

function decode(raw: unknown): Entry | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return { state: 'confirmed', restoreAt: raw }
  }
  if (!raw || typeof raw !== 'object') return undefined
  const { state, restoreAt, account } = raw as Record<string, unknown>
  if (state === 'deleted') return { state }
  if (typeof restoreAt !== 'number' || !Number.isFinite(restoreAt)) return undefined
  return {
    state: state === 'confirmed' ? state : 'pending',
    restoreAt,
    ...(typeof account === 'string' ? { account } : {})
  }
}

export class SnoozeSchedule {
  private entries = new Map<string, Entry>()
  private readonly persist: (snapshot: Record<string, Entry>) => void
  private readonly onError: (error: unknown) => void
  private dirty = false

  constructor(
    stored: Record<string, unknown>,
    persist: (snapshot: Record<string, Entry>) => void,
    onError: (error: unknown) => void
  ) {
    this.persist = persist
    this.onError = onError
    for (const [id, raw] of Object.entries(stored)) {
      const entry = decode(raw)
      if (entry && entry.state !== 'deleted') this.entries.set(id, entry)
    }
  }

  due(now = Infinity): [string, LiveEntry][] {
    return [...this.entries].filter(
      (pair): pair is [string, LiveEntry] => pair[1].state !== 'deleted' && pair[1].restoreAt <= now
    )
  }

  entry(id: string): Entry | undefined {
    return this.entries.get(id)
  }

  needsRetry(): boolean {
    return this.dirty
  }

  retry(): void {
    if (!this.dirty) return
    try {
      this.save(this.entries)
    } catch (error) {
      this.onError(error)
    }
  }

  private save(entries: Map<string, Entry>): void {
    this.persist(Object.fromEntries(entries))
    this.entries = entries
    this.dirty = false
    for (const [id, entry] of this.entries) {
      if (entry.state === 'deleted') this.entries.delete(id)
    }
  }

  forget(id: string): void {
    if (this.entries.has(id)) this.set(id, { state: 'deleted' })
  }

  private set(id: string, entry: Entry): void {
    this.entries.set(id, entry)
    this.dirty = true
    this.retry()
  }

  async park(
    id: string,
    restoreAt: number,
    account: string,
    write: () => Promise<void>
  ): Promise<void> {
    const previous = this.entries.get(id)
    this.save(new Map(this.entries).set(id, { state: 'pending', restoreAt, account }))
    try {
      await write()
    } catch (error) {
      const status = (error as { response?: { status?: number } } | null)?.response?.status
      if (status !== undefined && status >= 400 && status < 500 && status !== 408) {
        this.set(id, previous ?? { state: 'deleted' })
      }
      throw error
    }
    this.set(id, { state: 'confirmed', restoreAt, account })
  }

  async wake(
    id: string,
    isParked: (() => Promise<boolean>) | null,
    restore: () => Promise<void>
  ): Promise<boolean> {
    const parked = isParked === null || (await isParked())
    if (parked) await restore()
    this.forget(id)
    return parked
  }
}
