import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject
} from 'react'
import { useLatest } from './useLatest'
import { useSubscription } from './useSubscription'
import { useTimers } from './useTimers'

export type SwipeAction = 'settle' | 'snooze'
export const SWIPE_EXIT_MS = 180
const SLOP = 7
const COMMIT = 84
const WHEEL_IDLE_MS = 125
const SWIPE_CURVE = 0.45
const CURVE_PARAM = 'swipeCurve'
const ROTATION_FACTOR = 0.35
const EXIT_SCALE = 1.15
const EXIT_CURVE = 0.3
const EXIT_CONTROL_CURVE = 0.45
const EXIT_CONTROL_SHARE = 0.45
const FORCE_WINDOW_MS = 220
const FORCE_DISTANCE = 24
const FORCE_SPEED = 0.4
const VERTICAL_SLOPE = 0.9
const MIN_DIAGONAL = 0.12
const INTERACTIVE =
  'button, a, input, textarea, select, summary, label, [contenteditable], [role="button"], [role="link"], [role="textbox"]'
type SwipePointerEvent = ReactPointerEvent<HTMLElement>
export const SWIPE_SHORTCUTS = { settle: 'Shift+ArrowRight', snooze: 'Shift+ArrowLeft' }
type ExitPoint = { x: number; y: number; rotate: number }
type SwipeView = {
  offset: number
  offsetY: number
  rotate: number
  following: boolean
  exiting: boolean
  armed: boolean
  direction: SwipeAction | null
  exit?: { mid1: ExitPoint; mid2: ExitPoint; end: ExitPoint }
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
type ReaderDrag = {
  id: number
  x: number
  y: number
  startedAt: number
  engaged: boolean
  doc: Document
  frame: HTMLIFrameElement | null
  lastDx: number
}

function isHorizontalScrollTarget(event: WheelEvent, boundary?: HTMLElement): boolean {
  for (const target of event.composedPath()) {
    if (target === boundary) break
    if (!('nodeType' in target) || target.nodeType !== 1) continue
    const el = target as HTMLElement
    if (el.closest('input, textarea, select, [contenteditable]')) return true
    const style = el.ownerDocument.defaultView?.getComputedStyle(el)
    if (!style || !/^(auto|scroll)$/.test(style.overflowX)) continue
    if (el.scrollWidth - el.clientWidth > 1) return true
  }
  return false
}

function isElement(target: EventTarget | null): target is Element {
  return (
    target !== null &&
    typeof target === 'object' &&
    'nodeType' in target &&
    (target as Node).nodeType === 1
  )
}

function interactiveTarget(target: EventTarget | null): boolean {
  return isElement(target) && target.closest(INTERACTIVE) !== null
}

function pagePoint(event: PointerEvent, frame: HTMLIFrameElement | null): { x: number; y: number } {
  if (!frame) return { x: event.clientX, y: event.clientY }
  const rect = frame.getBoundingClientRect()
  return { x: event.clientX + rect.left, y: event.clientY + rect.top }
}

function selectionAt(doc: Document, x: number, y: number): boolean {
  const selection = doc.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false
  for (const rect of selection.getRangeAt(0).getClientRects()) {
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return true
  }
  return false
}

function curveIntensity(): number {
  const raw = new URLSearchParams(window.location.search).get(CURVE_PARAM)
  const value = raw === null ? NaN : Number(raw)
  return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1.5) : SWIPE_CURVE
}

function pathOf(offset: number): { lift: number; rotate: number } {
  const magnitude = Math.abs(offset)
  if (magnitude === 0) return { lift: 0, rotate: 0 }
  const curve = curveIntensity()
  const t = magnitude / COMMIT
  const lift = t <= 1 ? -curve * COMMIT * t * (2 - t) : -curve * COMMIT * (1 + 0.12 * (t - 1))
  const slope = t <= 1 ? -2 * curve * (1 - t) : -0.12 * curve
  const rotate = (-Math.sign(offset) * Math.atan(Math.abs(slope)) * ROTATION_FACTOR * 180) / Math.PI
  return { lift, rotate }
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
  const gesture = useRef({ wheel: 0, scrolling: false, busy: false, suppressClick: false })
  const drag = useRef<{ id: number; x: number; y: number; swiping: boolean } | null>(null)
  const readerDrag = useRef<ReaderDrag | null>(null)
  const [view, setView] = useState<SwipeView>({
    offset: 0,
    offsetY: 0,
    rotate: 0,
    following: false,
    exiting: false,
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
    const path = reader ? pathOf(offset) : { lift: 0, rotate: 0 }
    setView({
      offset: Math.sign(distance) * offset,
      offsetY: path.lift,
      rotate: path.rotate,
      following: true,
      exiting: false,
      armed: allowed && magnitude >= COMMIT,
      direction: allowed && distance !== 0 ? (distance > 0 ? 'settle' : 'snooze') : null,
      exit: undefined
    })
  }

  function reset(): void {
    setView((previous) => ({
      ...previous,
      offset: 0,
      offsetY: 0,
      rotate: 0,
      following: false,
      exiting: false,
      armed: false,
      exit: undefined
    }))
  }

  function finish(distance: number, shouldCommit: boolean): void {
    const action = latest.current.onAction
    if (!action || !shouldCommit || Math.abs(distance) < COMMIT || !allows(distance)) {
      reset()
      return
    }
    gesture.current.busy = true
    const direction = distance > 0 ? 'settle' : 'snooze'
    const width = (reader ? surface.current?.parentElement : surface.current)?.clientWidth ?? 320
    const magnitude = Math.abs(distance)
    const startOffset = reader
      ? Math.min(magnitude, COMMIT) + Math.max(0, magnitude - COMMIT) * 0.78
      : Math.min(magnitude, COMMIT) * 0.94 + Math.max(0, magnitude - COMMIT) ** 0.65
    const startX = Math.sign(distance) * startOffset
    const startPath = reader ? pathOf(startX) : { lift: 0, rotate: 0 }
    let exit: SwipeView['exit']
    if (reader) {
      const curve = curveIntensity()
      const endX = Math.sign(distance) * width * EXIT_SCALE
      const endY = startPath.lift - curve * width * EXIT_CURVE
      const controlX = startX + (endX - startX) * EXIT_CONTROL_SHARE
      const controlY = startPath.lift - curve * width * EXIT_CONTROL_CURVE
      const point = (t: number): ExitPoint => {
        const mt = 1 - t
        const x = mt * mt * startX + 2 * mt * t * controlX + t * t * endX
        const y = mt * mt * startPath.lift + 2 * mt * t * controlY + t * t * endY
        const dx = 2 * mt * (controlX - startX) + 2 * t * (endX - controlX)
        const dy = 2 * mt * (controlY - startPath.lift) + 2 * t * (endY - controlY)
        const rotate =
          (-Math.sign(distance) * Math.atan(Math.abs(dy / (dx || 1))) * ROTATION_FACTOR * 180) /
          Math.PI
        return { x, y, rotate }
      }
      exit = { mid1: point(0.4), mid2: point(0.75), end: point(1) }
    }
    setView({
      offset: reader ? startX : Math.sign(distance) * width,
      offsetY: startPath.lift,
      rotate: startPath.rotate,
      following: false,
      exiting: reader,
      armed: true,
      direction,
      exit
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
      if (event.ctrlKey || event.shiftKey || drag.current || readerDrag.current) return
      const state = gesture.current
      if (
        state.scrolling ||
        (reader && !timers.isPending('wheel') && isHorizontalScrollTarget(event, node ?? undefined))
      ) {
        state.scrolling = true
        timers.start('wheel', WHEEL_IDLE_MS, () => {
          state.scrolling = false
        })
        return
      }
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
      gesture.current.scrolling = false
    }
  })

  useSubscription(enabled && reader, () => {
    const node = surface.current
    if (!node) return () => {}
    const doc = node.ownerDocument
    const frames = new Map<HTMLIFrameElement, () => void>()

    function begin(event: PointerEvent, frame: HTMLIFrameElement | null, source: Document): void {
      if (readerDrag.current || !event.isPrimary || event.button !== 0) return
      if (gesture.current.busy || gesture.current.wheel || drag.current) return
      if (interactiveTarget(event.target)) return
      if (selectionAt(source, event.clientX, event.clientY)) return
      const point = pagePoint(event, frame)
      readerDrag.current = {
        id: event.pointerId,
        x: point.x,
        y: point.y,
        startedAt: performance.now(),
        engaged: false,
        doc: source,
        frame,
        lastDx: 0
      }
    }

    function move(event: PointerEvent, frame: HTMLIFrameElement | null): void {
      const active = readerDrag.current
      if (!active || active.id !== event.pointerId) return
      const point = pagePoint(event, frame)
      const dx = point.x - active.x
      const dy = point.y - active.y
      if (!active.engaged) {
        const elapsed = performance.now() - active.startedAt
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return
        if (Math.abs(dy) >= Math.abs(dx) * VERTICAL_SLOPE) {
          readerDrag.current = null
          return
        }
        if (elapsed > FORCE_WINDOW_MS) {
          readerDrag.current = null
          return
        }
        if (Math.abs(dx) < FORCE_DISTANCE) return
        if (Math.abs(dy) < Math.abs(dx) * MIN_DIAGONAL) {
          readerDrag.current = null
          return
        }
        if (Math.abs(dx) / Math.max(elapsed, 1) < FORCE_SPEED) {
          readerDrag.current = null
          return
        }
        active.engaged = true
        active.lastDx = dx
        gesture.current.suppressClick = true
        active.doc.getSelection()?.removeAllRanges()
        follow(dx)
        return
      }
      active.lastDx = dx
      follow(dx)
    }

    function end(event: PointerEvent, frame: HTMLIFrameElement | null, commit: boolean): void {
      const active = readerDrag.current
      if (!active || active.id !== event.pointerId) return
      readerDrag.current = null
      if (!active.engaged) return
      const point = pagePoint(event, frame)
      finish(point.x - active.x, commit)
    }

    function cancelAll(): void {
      if (!readerDrag.current) return
      readerDrag.current = null
      reset()
    }

    function selectStart(event: Event): void {
      if (readerDrag.current?.engaged) event.preventDefault()
    }

    function dragStart(event: Event): void {
      if (readerDrag.current) event.preventDefault()
    }

    function watchFrame(frame: HTMLIFrameElement): void {
      const frameDoc = frame.contentDocument
      if (!frameDoc) return
      frames.get(frame)?.()
      const down = (event: PointerEvent): void => begin(event, frame, frameDoc)
      const frameMove = (event: PointerEvent): void => move(event, frame)
      const up = (event: PointerEvent): void => end(event, frame, true)
      const cancel = (event: PointerEvent): void => end(event, frame, false)
      frameDoc.addEventListener('pointerdown', down, true)
      frameDoc.addEventListener('pointermove', frameMove, true)
      frameDoc.addEventListener('pointerup', up, true)
      frameDoc.addEventListener('pointercancel', cancel, true)
      frameDoc.addEventListener('selectstart', selectStart, true)
      frameDoc.addEventListener('dragstart', dragStart, true)
      frames.set(frame, () => {
        frameDoc.removeEventListener('pointerdown', down, true)
        frameDoc.removeEventListener('pointermove', frameMove, true)
        frameDoc.removeEventListener('pointerup', up, true)
        frameDoc.removeEventListener('pointercancel', cancel, true)
        frameDoc.removeEventListener('selectstart', selectStart, true)
        frameDoc.removeEventListener('dragstart', dragStart, true)
      })
    }
    function onFrameLoad(event: Event): void {
      if (event.target instanceof HTMLIFrameElement) watchFrame(event.target)
    }
    const nodeDown = (event: PointerEvent): void => begin(event, null, doc)
    const windowMove = (event: PointerEvent): void => move(event, null)
    const windowUp = (event: PointerEvent): void => end(event, null, true)
    const windowCancel = (event: PointerEvent): void => end(event, null, false)
    node.addEventListener('pointerdown', nodeDown)
    doc.addEventListener('selectstart', selectStart, true)
    doc.addEventListener('dragstart', dragStart, true)
    window.addEventListener('pointermove', windowMove, true)
    window.addEventListener('pointerup', windowUp, true)
    window.addEventListener('pointercancel', windowCancel, true)
    window.addEventListener('blur', cancelAll)
    node.addEventListener('load', onFrameLoad, true)
    node.querySelectorAll('iframe').forEach(watchFrame)
    return () => {
      node.removeEventListener('pointerdown', nodeDown)
      doc.removeEventListener('selectstart', selectStart, true)
      doc.removeEventListener('dragstart', dragStart, true)
      window.removeEventListener('pointermove', windowMove, true)
      window.removeEventListener('pointerup', windowUp, true)
      window.removeEventListener('pointercancel', windowCancel, true)
      window.removeEventListener('blur', cancelAll)
      node.removeEventListener('load', onFrameLoad, true)
      for (const teardown of frames.values()) teardown()
      readerDrag.current = null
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
