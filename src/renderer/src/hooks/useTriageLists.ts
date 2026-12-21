import { useRef, useState } from 'react'
import type { ThreadSummary, TriageGroup } from '../../../shared/types'
import type { MailSyncDelta, ThreadSynced } from '../../../shared/sync'
import { useInterval } from './useInterval'
import { useReaction } from './useReaction'

type Group = Exclude<TriageGroup, 'Open'>
const GROUPS = ['Waiting', 'Snoozed', 'Settled'] as const
type GroupPage = {
  rows: ThreadSummary[]
  nextPageToken: string | null
  total?: number
  loading: boolean
}
type RowTransform = (rows: ThreadSummary[]) => ThreadSummary[]
type Request = { updates: RowTransform[]; depth: number }
interface TriageLists {
  groups: Record<Group, GroupPage>
  failure: { error: unknown } | null
  load: (group: Group, pageToken?: string) => void
  refresh: () => void
  apply: (delta: MailSyncDelta) => void
  update: (transform: (rows: ThreadSummary[], group: Group) => ThreadSummary[]) => void
  move: (id: string, destination?: Group, row?: ThreadSummary) => void
}
function empty(): GroupPage {
  return { rows: [], nextPageToken: null, loading: false }
}

function emptyGroups(): Record<Group, GroupPage> {
  return { Waiting: empty(), Snoozed: empty(), Settled: empty() }
}

function rowTime(row: ThreadSummary): number {
  const at = Date.parse(row.date)
  return Number.isFinite(at) ? at : 0
}

function applyDelta(
  rows: ThreadSummary[],
  group: Group,
  changed: Map<string, ThreadSynced>,
  deleted: Set<string>
): ThreadSummary[] {
  const kept = rows.filter((row) => !deleted.has(row.id) && !changed.has(row.id))
  for (const row of changed.values()) {
    if (row.triageGroup !== group) continue
    const index = kept.findIndex((existing) => rowTime(existing) <= rowTime(row))
    if (index === -1) kept.push(row)
    else kept.splice(index, 0, row)
  }
  return kept
}

export function useTriageLists(active: boolean): TriageLists {
  const [groups, setGroups] = useState(emptyGroups)
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  const requests = useRef<Partial<Record<Group, Request>>>({})
  const loadedDepth = useRef<Partial<Record<Group, number>>>({})

  function load(group: Group, pageToken?: string, countOnly = false): void {
    if (!active) return
    if (pageToken && requests.current[group]) return
    const previousDepth = loadedDepth.current[group] ?? 0
    const request: Request = {
      updates: requests.current[group]?.updates ?? [],
      depth: pageToken
        ? previousDepth + 1
        : (requests.current[group]?.depth ?? Math.max(1, previousDepth))
    }
    requests.current[group] = request
    setGroups((prev) => ({ ...prev, [group]: { ...prev[group], loading: true } }))
    async function read(): Promise<void> {
      const incoming = new Map<string, ThreadSummary>()
      let token: string | null | undefined = pageToken
      let depth = pageToken ? previousDepth : 0
      let total: number | undefined
      do {
        const page = await window.api.listFolder({
          triageGroup: group,
          pageToken: token,
          ...(countOnly ? { countOnly: true } : {})
        })
        if (requests.current[group] !== request) return
        if (page.total !== undefined) total = page.total
        for (const row of page.threads) incoming.set(row.id, row)
        token = page.nextPageToken
        depth++
      } while (token !== null && depth < request.depth)
      delete requests.current[group]
      loadedDepth.current[group] = depth
      const nextPageToken = token
      setGroups((prev) => {
        const merged = new Map((pageToken ? prev[group].rows : []).map((row) => [row.id, row]))
        for (const row of incoming.values()) merged.set(row.id, row)
        return {
          ...prev,
          [group]: {
            rows: request.updates.reduce(
              (rows, transform) => transform(rows),
              [...merged.values()]
            ),
            nextPageToken,
            total: total ?? prev[group].total,
            loading: false
          }
        }
      })
    }
    void read().catch((error: unknown) => {
      if (requests.current[group] !== request) return
      delete requests.current[group]
      setGroups((prev) => ({ ...prev, [group]: { ...prev[group], loading: false } }))
      setFailure({ error })
    })
  }

  function refresh(): void {
    for (const group of GROUPS) load(group, undefined, group === 'Settled')
  }

  function apply(delta: MailSyncDelta): void {
    if (!active) return
    const changed = new Map(delta.threads.map((row) => [row.id, row]))
    const deleted = new Set(delta.deletedThreadIds)
    for (const group of GROUPS) {
      requests.current[group]?.updates.push((rows) => applyDelta(rows, group, changed, deleted))
    }
    setGroups((prev) => {
      const next = { ...prev }
      for (const group of GROUPS) {
        next[group] = {
          ...prev[group],
          rows: applyDelta(prev[group].rows, group, changed, deleted)
        }
      }
      return next
    })
  }

  useReaction([active], () => {
    if (active) refresh()
    else {
      requests.current = {}
      loadedDepth.current = {}
      setGroups(emptyGroups())
    }
  })

  useInterval(active, 30_000, () => {
    if (
      !requests.current.Waiting &&
      groups.Waiting.rows.some((row) => (row.waitingUntil ?? Infinity) <= Date.now())
    ) {
      load('Waiting')
      load('Settled')
    }
  })

  function update(transform: (rows: ThreadSummary[], group: Group) => ThreadSummary[]): void {
    for (const group of GROUPS) {
      requests.current[group]?.updates.push((rows) => transform(rows, group))
    }
    setGroups((prev) => {
      const next = { ...prev }
      for (const group of GROUPS) {
        next[group] = { ...prev[group], rows: transform(prev[group].rows, group) }
      }
      return next
    })
  }

  function move(id: string, destination?: Group, row?: ThreadSummary): void {
    update((previous, group) => {
      const rows = previous.filter((row) => row.id !== id)
      if (destination === group && row) rows.unshift(row)
      return rows
    })
  }

  return { groups, failure, load, refresh, apply, update, move }
}
