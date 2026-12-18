import { useRef, useState } from 'react'
import type { ListFolderOptions, ThreadSummary } from '../../../shared/types'
import { useReaction } from './useReaction'

type Group = 'Snoozed' | 'Settled'
type GroupPage = { rows: ThreadSummary[]; nextPageToken: string | null; loading: boolean }
type RowTransform = (rows: ThreadSummary[]) => ThreadSummary[]
type Request = { updates: RowTransform[] }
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

  function load(group: Group, pageToken?: string): void {
    if (!active) return
    const request: Request = { updates: [] }
    requests.current[group] = request
    setGroups((prev) => ({ ...prev, [group]: { ...prev[group], loading: true } }))
    void window.api
      .listFolder({ ...OPTIONS[group], pageToken })
      .then((page) => {
        if (requests.current[group] !== request) return
        delete requests.current[group]
        const rows =
          group === 'Snoozed'
            ? page.threads
            : page.threads.filter((row) => !row.inInbox && !row.snoozedByMailsy)
        setGroups((prev) => {
          const merged = new Map((pageToken ? prev[group].rows : []).map((row) => [row.id, row]))
          for (const row of rows) merged.set(row.id, row)
          return {
            ...prev,
            [group]: {
              rows: request.updates.reduce(
                (rows, transform) => transform(rows),
                [...merged.values()]
              ),
              nextPageToken: page.nextPageToken,
              loading: false
            }
          }
        })
      })
      .catch((error: unknown) => {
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
