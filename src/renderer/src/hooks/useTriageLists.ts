import { useRef, useState } from 'react'
import type { ThreadSummary, TriageGroup } from '../../../shared/types'
import { useInterval } from './useInterval'
import { useReaction } from './useReaction'

type Group = Exclude<TriageGroup, 'Open'>
const GROUPS = ['Waiting', 'Snoozed', 'Settled'] as const
type GroupPage = { rows: ThreadSummary[]; nextPageToken: string | null; loading: boolean }
type RowTransform = (rows: ThreadSummary[]) => ThreadSummary[]
type Request = { updates: RowTransform[]; depth: number }
interface TriageLists {
  groups: Record<Group, GroupPage>
  failure: { error: unknown } | null
  load: (group: Group, pageToken?: string) => void
  refresh: () => void
  update: (transform: (rows: ThreadSummary[], group: Group) => ThreadSummary[]) => void
  move: (id: string, destination?: Group, row?: ThreadSummary) => void
}
function empty(): GroupPage {
  return { rows: [], nextPageToken: null, loading: false }
}

function emptyGroups(): Record<Group, GroupPage> {
  return { Waiting: empty(), Snoozed: empty(), Settled: empty() }
}

export function useTriageLists(active: boolean): TriageLists {
  const [groups, setGroups] = useState(emptyGroups)
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  const requests = useRef<Partial<Record<Group, Request>>>({})
  const loadedDepth = useRef<Partial<Record<Group, number>>>({})

  function load(group: Group, pageToken?: string): void {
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
      do {
        const page = await window.api.listFolder({ triageGroup: group, pageToken: token })
        if (requests.current[group] !== request) return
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
    for (const group of GROUPS) load(group)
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

  return { groups, failure, load, refresh, update, move }
}
