import { useEffect } from 'react'
import { useLatest } from './useLatest'

export function useInterval(
  active: boolean,
  everyMs: number,
  tick: () => void,
  immediate = false
): void {
  const latest = useLatest(tick)
  useEffect(() => {
    if (!active) return
    if (immediate) latest.current()
    const timer = window.setInterval(() => latest.current(), everyMs)
    return () => window.clearInterval(timer)
  }, [active, everyMs, immediate, latest])
}
