import { useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { useLatest } from './useLatest'
import { useSubscription } from './useSubscription'
import { useTimers } from './useTimers'

export type SwipeAction = 'settle' | 'snooze'
export const SWIPE_EXIT_MS = 180
const SLOP = 7
const COMMIT = 84
const WHEEL_IDLE_MS = 125
type SwipePointerEvent = PointerEvent<HTMLElement>
export const SWIPE_SHORTCUTS = { settle: 'Shift+ArrowRight', snooze: 'Shift+ArrowLeft' }
type SwipeView = {
  offset: number
  following: boolean
  armed: boolean
  direction: SwipeAction | null
}
interface ThreadSwipe {
  enabled: boolean
  view: SwipeView
  onPointerDown: (event: SwipePointerEvent) => void
  onPointerMove: (event: SwipePointerEvent) => void
  onPointerUp: (event: SwipePointerEvent) => void
  onPointerCancel: (event: SwipePointerEvent) => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  canOpen: (mouseClick: boolean) => boolean
}

function canScrollHorizontally(event: WheelEvent, boundary?: HTMLElement): boolean {
  for (const target of event.composedPath()) {
    if (target === boundary) break
    if (!('nodeType' in target) || target.nodeType !== 1) continue
    const el = target as HTMLElement
    if (el.closest('input, textarea, select, [contenteditable]')) return true
    const style = el.ownerDocument.defaultView?.getComputedStyle(el)
    if (!style || !/^(auto|scroll)$/.test(style.overflowX)) continue
    const width = el.scrollWidth - el.clientWidth
    const left = el.scrollLeft
    if (
      width > 1 &&
      (style.direction === 'rtl'
        ? event.deltaX < 0
          ? left > -width + 1
          : left < 0
        : event.deltaX < 0
          ? left > 0
          : left < width - 1)
    )
      return true
  }
  return false
}

export function useThreadSwipe(
  surface: RefObject<HTMLElement | null>,
  onAction: ((action: SwipeAction, afterMs?: number) => Promise<void>) | undefined,
  canSettle: boolean,
  canSnooze: boolean,
  reader = false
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
      ? reader
        ? Math.min(magnitude, COMMIT) + Math.max(0, magnitude - COMMIT) * 0.78
        : Math.min(magnitude, COMMIT) * 0.94 + Math.max(0, magnitude - COMMIT) ** 0.65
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
      offset:
        Math.sign(distance) *
        ((reader ? surface.current?.parentElement : surface.current)?.clientWidth ?? 320),
      following: false,
      armed: true,
      direction
    })
    const afterMs = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : SWIPE_EXIT_MS
    void action(direction, afterMs).finally(() => {
      gesture.current.busy = false
      reset()
    })
  }

  useSubscription(enabled, () => {
    const node = surface.current
    const frameDocuments = new Map<HTMLIFrameElement, Document>()
    function onWheel(event: WheelEvent): void {
      if (event.ctrlKey || event.shiftKey || drag.current) return
      const state = gesture.current
      if (
        state.wheel === 0 &&
        (Math.abs(event.deltaX) <= Math.abs(event.deltaY) ||
          (reader && canScrollHorizontally(event, node ?? undefined)))
      )
        return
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
    function watchFrame(frame: HTMLIFrameElement): void {
      frameDocuments.get(frame)?.removeEventListener('wheel', onWheel)
      const doc = frame.contentDocument
      if (doc) {
        doc.addEventListener('wheel', onWheel, { passive: false })
        frameDocuments.set(frame, doc)
      }
    }
    function onFrameLoad(event: Event): void {
      if (event.target instanceof HTMLIFrameElement) watchFrame(event.target)
    }
    node?.addEventListener('wheel', onWheel, { passive: false })
    if (reader) {
      node?.addEventListener('load', onFrameLoad, true)
      node?.querySelectorAll('iframe').forEach(watchFrame)
    }
    return () => {
      node?.removeEventListener('wheel', onWheel)
      node?.removeEventListener('load', onFrameLoad, true)
      for (const doc of frameDocuments.values()) doc.removeEventListener('wheel', onWheel)
      timers.cancel('wheel')
      gesture.current.wheel = 0
    }
  })

  function onPointerDown(event: SwipePointerEvent): void {
    if (drag.current || !event.isPrimary || event.button !== 0) return
    if (reader && event.target instanceof Element && event.target.closest('button, a, input'))
      return
    gesture.current.suppressClick = gesture.current.busy
    if (!enabled || gesture.current.busy || gesture.current.wheel) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, swiping: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event: SwipePointerEvent): void {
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

  function endPointer(event: SwipePointerEvent, commit: boolean): void {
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
    onPointerUp: (event: SwipePointerEvent) => endPointer(event, true),
    onPointerCancel: (event: SwipePointerEvent) => endPointer(event, false),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (
        !enabled ||
        event.target !== event.currentTarget ||
        !event.shiftKey ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.nativeEvent.isComposing
      )
        return
      const distance = event.key === 'ArrowRight' ? COMMIT : event.key === 'ArrowLeft' ? -COMMIT : 0
      if (!distance || !allows(distance)) return
      event.preventDefault()
      if (!event.repeat && !gesture.current.busy && !gesture.current.wheel && !drag.current)
        finish(distance, true)
    },
    canOpen: (mouseClick: boolean) => !mouseClick || !gesture.current.suppressClick
  }
}
