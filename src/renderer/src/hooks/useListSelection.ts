import { useMemo, useState } from 'react'

interface SelectionState {
  scope: string
  keys: ReadonlySet<string>
  anchor: string | null
}

export interface ListSelection {
  keys: ReadonlySet<string>
  allSelected: boolean
  someSelected: boolean
  toggle: (key: string, extendRange?: boolean) => void
  toggleAll: () => void
  clear: () => void
}

const NONE: ReadonlySet<string> = new Set()

export function useListSelection(scope: string, visibleKeys: readonly string[]): ListSelection {
  const [state, setState] = useState<SelectionState>({ scope, keys: NONE, anchor: null })
  const visible = useMemo(() => new Set(visibleKeys), [visibleKeys])
  let current = state
  if (state.scope !== scope) {
    current = { scope, keys: NONE, anchor: null }
  } else if ([...state.keys].some((key) => !visible.has(key))) {
    current = {
      scope,
      keys: new Set([...state.keys].filter((key) => visible.has(key))),
      anchor: state.anchor !== null && visible.has(state.anchor) ? state.anchor : null
    }
  }
  if (current !== state) setState(current)

  const keys = current.keys
  const anchor = current.anchor

  function toggle(key: string, extendRange = false): void {
    if (!visible.has(key)) return
    const next = new Set(keys)
    const from = extendRange && anchor !== null ? visibleKeys.indexOf(anchor) : -1
    if (from !== -1) {
      const to = visibleKeys.indexOf(key)
      const select = keys.has(anchor!)
      for (const rangeKey of visibleKeys.slice(Math.min(from, to), Math.max(from, to) + 1)) {
        if (select) next.add(rangeKey)
        else next.delete(rangeKey)
      }
    } else if (next.has(key)) {
      next.delete(key)
    } else {
      next.add(key)
    }
    setState({ scope, keys: next, anchor: key })
  }

  const allSelected = visibleKeys.length > 0 && keys.size === visibleKeys.length

  function toggleAll(): void {
    setState({ scope, keys: allSelected ? NONE : new Set(visibleKeys), anchor: null })
  }

  function clear(): void {
    setState({ scope, keys: NONE, anchor: null })
  }

  return { keys, allSelected, someSelected: keys.size > 0, toggle, toggleAll, clear }
}
