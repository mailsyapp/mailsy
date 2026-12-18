import { useRef, useState, type PointerEvent, type RefObject } from 'react'
import { useLatest } from './useLatest'
import { useSubscription } from './useSubscription'
import { useTimers } from './useTimers'

export type SwipeAction = 'settle' | 'snooze'
export const SWIPE_EXIT_MS = 180
const SLOP = 7
const COMMIT = 84
const WHEEL_IDLE_MS = 125
type RowPointerEvent = PointerEvent<HTMLButtonElement>
type SwipeView = {
  offset: number
  following: boolean
  armed: boolean
  direction: SwipeAction | null
}
interface ThreadSwipe {
  enabled: boolean
  view: SwipeView
  onPointerDown: (event: RowPointerEvent) => void
  onPointerMove: (event: RowPointerEvent) => void
  onPointerUp: (event: RowPointerEvent) => void
  onPointerCancel: (event: RowPointerEvent) => void
  canOpen: (mouseClick: boolean) => boolean
}

export function useThreadSwipe(
  row: RefObject<HTMLLIElement | null>,
  onAction: ((action: SwipeAction) => Promise<void>) | undefined,
  canSettle: boolean,
  canSnooze: boolean
): ThreadSwipe {
  const latest = useLatest({ onAction, canSettle, canSnooze })
  const timers = useTimers()
  const gesture = useRef({ wheel: 0, busy: false, suppressClick: false })
  const drag = useRef<{ id: number; x: number; y: number; swiping: boolean } | null>(null)
  const [view, setView] = useState<SwipeView>({
    offset: 0,
    following: false,
    armed: false,
    direction: null
  })
  const enabled = !!onAction && (canSettle || canSnooze)

  function allows(distance: number): boolean {
    return distance > 0 ? latest.current.canSettle : latest.current.canSnooze
  }

  function follow(distance: number): void {
    const allowed = allows(distance)
    const magnitude = Math.abs(distance)
    const offset = allowed
      ? Math.min(magnitude, COMMIT) * 0.94 + Math.max(0, magnitude - COMMIT) ** 0.65
      : Math.min(magnitude ** 0.65, 24)
    setView({
      offset: Math.sign(distance) * offset,
      following: true,
      armed: allowed && magnitude >= COMMIT,
      direction: allowed && distance !== 0 ? (distance > 0 ? 'settle' : 'snooze') : null
    })
  }

  function reset(): void {
    setView((previous) => ({ ...previous, offset: 0, following: false, armed: false }))
  }

  function finish(distance: number, shouldCommit: boolean): void {
    const action = latest.current.onAction
    if (!action || !shouldCommit || Math.abs(distance) < COMMIT || !allows(distance)) {
      reset()
      return
    }
    gesture.current.busy = true
    const direction = distance > 0 ? 'settle' : 'snooze'
    setView({
      offset: Math.sign(distance) * (row.current?.clientWidth ?? 320),
      following: false,
      armed: true,
      direction
    })
    const commit = (): void => {
      void action(direction).finally(() => {
        gesture.current.busy = false
        reset()
      })
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) commit()
    else timers.start('commit', SWIPE_EXIT_MS, commit)
  }

  useSubscription(enabled, () => {
    const node = row.current
    function onWheel(event: WheelEvent): void {
      if (event.ctrlKey || drag.current) return
      const state = gesture.current
      if (state.wheel === 0 && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
      if (!event.deltaX || !event.cancelable) return
      event.preventDefault()
      if (state.busy) return
      const scale =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? (node?.clientWidth ?? 1) : 1
      state.wheel -= event.deltaX * scale
      follow(state.wheel)
      timers.start('wheel', WHEEL_IDLE_MS, () => {
        const distance = state.wheel
        state.wheel = 0
        finish(distance, true)
      })
    }
    node?.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      node?.removeEventListener('wheel', onWheel)
      timers.cancel('wheel')
      gesture.current.wheel = 0
    }
  })

  function onPointerDown(event: PointerEvent<HTMLButtonElement>): void {
    if (drag.current || !event.isPrimary || event.button !== 0) return
    gesture.current.suppressClick = gesture.current.busy
    if (!enabled || gesture.current.busy || gesture.current.wheel) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, swiping: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>): void {
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    const x = event.clientX - active.x
    const y = event.clientY - active.y
    if (!active.swiping) {
      if (Math.max(Math.abs(x), Math.abs(y)) < SLOP) return
      if (Math.abs(y) >= Math.abs(x)) {
        drag.current = null
        gesture.current.suppressClick = true
        return
      }
      active.swiping = true
      gesture.current.suppressClick = true
    }
    follow(x)
  }

  function endPointer(event: PointerEvent<HTMLButtonElement>, commit: boolean): void {
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    drag.current = null
    if (active.swiping) finish(event.clientX - active.x, commit)
  }

  return {
    enabled,
    view,
    onPointerDown,
    onPointerMove,
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => endPointer(event, true),
    onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => endPointer(event, false),
    canOpen: (mouseClick: boolean) => !mouseClick || !gesture.current.suppressClick
  }
}
