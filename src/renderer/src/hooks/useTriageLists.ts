import { useRef, useState } from 'react'
import type { ListFolderOptions, ThreadSummary } from '../../../shared/types'
import { useReaction } from './useReaction'

type Group = 'Snoozed' | 'Settled'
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
const OPTIONS: Record<Group, ListFolderOptions> = {
  Snoozed: { folder: 'snoozed' },
  Settled: { folder: 'all', q: '-in:inbox -in:snoozed -in:drafts' }
}

function empty(): GroupPage {
  return { rows: [], nextPageToken: null, loading: false }
}

export function useTriageLists(active: boolean): TriageLists {
  const [groups, setGroups] = useState(() => ({ Snoozed: empty(), Settled: empty() }))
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
        const page = await window.api.listFolder({ ...OPTIONS[group], pageToken: token })
        if (requests.current[group] !== request) return
        for (const row of page.threads) {
          if (group === 'Snoozed' || (!row.inInbox && !row.snoozedByMailsy)) {
            incoming.set(row.id, row)
          }
        }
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
    load('Snoozed')
    load('Settled')
  }

  useReaction([active], () => {
    if (active) refresh()
    else {
      requests.current = {}
      loadedDepth.current = {}
      setGroups({ Snoozed: empty(), Settled: empty() })
    }
  })

  function update(transform: (rows: ThreadSummary[], group: Group) => ThreadSummary[]): void {
    for (const group of ['Snoozed', 'Settled'] as const) {
      requests.current[group]?.updates.push((rows) => transform(rows, group))
    }
    setGroups((prev) => ({
      Snoozed: { ...prev.Snoozed, rows: transform(prev.Snoozed.rows, 'Snoozed') },
      Settled: { ...prev.Settled, rows: transform(prev.Settled.rows, 'Settled') }
    }))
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
