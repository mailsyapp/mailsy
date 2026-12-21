import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject
} from 'react'
import type { SnoozePreset } from '../lib/snooze'
import { useLatest } from './useLatest'
import { useSubscription } from './useSubscription'
import { useTimers } from './useTimers'

export type SwipeAction = 'settle' | 'snooze'
export type SwipeMotion = { dx: number; dy: number; rotate: number }
export type SnoozeMenu = { x: number; y: number; active: number | null }
export const SWIPE_EXIT_MS = 180
const SLOP = 7
const COMMIT = 84
const READER_COMMIT = 380
const READER_MENU_AT = READER_COMMIT / 2
const READER_MENU_ROTATION = 32.5
const READER_MAX_ROTATION = 45
const WHEEL_IDLE_MS = 125
const ROTATION_PER_PX = 0.05
const MAX_ROTATION = 14
const EXIT_MAX_ROTATION = 45
const EXIT_SCALE = 1.15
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
  exit?: ExitPoint
  snoozeMenu?: SnoozeMenu
  snoozeOptions?: SnoozePreset[]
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
  selectSnoozeMenu: (index: number) => void
}
type ReaderDrag = {
  id: number
  x: number
  y: number
  motionStartedAt: number | null
  engaged: boolean
  doc: Document
  frame: HTMLIFrameElement | null
  direction: SwipeAction | null
  menuOpen: boolean
  menuOffset: number
  menuOffsetY: number
  menuRotate: number
  menuOptions: SnoozePreset[]
  menuActive: number | null
}
type WheelSnoozeMenu = {
  options: SnoozePreset[]
  distance: number
  offset: number
  offsetY: number
  rotate: number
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

function viewportPoint(
  event: MouseEvent,
  frame: HTMLIFrameElement | null
): { x: number; y: number } {
  if (!frame) return { x: event.clientX, y: event.clientY }
  const view = frame.ownerDocument.defaultView ?? window
  const sideBorder = Math.max(0, (view.outerWidth - view.innerWidth) / 2)
  const topChrome = Math.max(0, view.outerHeight - view.innerHeight - sideBorder)
  return {
    x: event.screenX - view.screenX - sideBorder,
    y: event.screenY - view.screenY - topChrome
  }
}

function selectionAt(doc: Document, x: number, y: number): boolean {
  const selection = doc.getSelection()
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return false
  for (const rect of selection.getRangeAt(0).getClientRects()) {
    if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return true
  }
  return false
}

function optionAt(x: number, y: number): number | null {
  const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-snooze-index]')
  if (!target) return null
  const index = Number(target.dataset.snoozeIndex)
  return Number.isInteger(index) ? index : null
}

function readerRotation(offset: number): number {
  const magnitude = Math.abs(offset)
  const half = READER_MENU_AT
  const angle =
    magnitude <= half
      ? (READER_MENU_ROTATION * magnitude) / half
      : READER_MENU_ROTATION +
        ((READER_MAX_ROTATION - READER_MENU_ROTATION) * (magnitude - half)) / half
  return Math.sign(offset) * Math.min(angle, READER_MAX_ROTATION)
}

export function useThreadSwipe(
  surface: RefObject<HTMLElement | null>,
  onAction:
    | ((
        action: SwipeAction,
        afterMs?: number,
        motion?: SwipeMotion,
        restoreAt?: number
      ) => Promise<void>)
    | undefined,
  canSettle: boolean,
  canSnooze: boolean,
  reader = false,
  snoozeOptions?: () => SnoozePreset[]
): ThreadSwipe {
  const latest = useLatest({ onAction, canSettle, canSnooze, snoozeOptions })
  const timers = useTimers()
  const gesture = useRef({ wheel: 0, scrolling: false, busy: false, suppressClick: false })
  const drag = useRef<{ id: number; x: number; y: number; swiping: boolean } | null>(null)
  const readerDrag = useRef<ReaderDrag | null>(null)
  const lastPointer = useRef<{ x: number; y: number } | null>(null)
  const wheelMenu = useRef<WheelSnoozeMenu | null>(null)
  const [wheelMenuOpen, setWheelMenuOpen] = useState(false)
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

  function qualifies(dx: number, dy: number, elapsed: number): boolean {
    if (!allows(dx) || elapsed > FORCE_WINDOW_MS) return false
    const magnitude = Math.abs(dx)
    if (magnitude < FORCE_DISTANCE) return false
    if (Math.abs(dy) >= magnitude * VERTICAL_SLOPE) return false
    if (Math.abs(dy) < magnitude * MIN_DIAGONAL) return false
    return magnitude / Math.max(elapsed, 1) >= FORCE_SPEED
  }

  function pathFor(
    dx: number,
    dy: number,
    pointer = false
  ): {
    allowed: boolean
    offset: number
    offsetY: number
    rotate: number
  } {
    const allowed = allows(dx)
    const magnitude = Math.abs(dx)
    const threshold = pointer ? READER_COMMIT : COMMIT
    const distance = allowed
      ? reader
        ? Math.min(magnitude, threshold) + Math.max(0, magnitude - threshold) * 0.78
        : Math.min(magnitude, COMMIT) * 0.94 + Math.max(0, magnitude - COMMIT) ** 0.65
      : Math.min(magnitude ** 0.65, 24)
    const offset = Math.sign(dx) * distance
    if (!reader) return { allowed, offset, offsetY: 0, rotate: 0 }
    const scale = magnitude === 0 ? 0 : distance / magnitude
    const rotate = pointer
      ? readerRotation(offset)
      : Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, offset * ROTATION_PER_PX))
    return { allowed, offset, offsetY: dy * scale, rotate }
  }

  function follow(dx: number, dy: number, pointer = false): void {
    const path = pathFor(dx, dy, pointer)
    setView({
      offset: path.offset,
      offsetY: path.offsetY,
      rotate: path.rotate,
      following: true,
      exiting: false,
      armed: path.allowed && Math.abs(dx) >= COMMIT,
      direction: path.allowed && dx !== 0 ? (dx > 0 ? 'settle' : 'snooze') : null,
      exit: undefined,
      snoozeMenu: undefined,
      snoozeOptions: undefined
    })
  }

  function showSnoozeMenu(
    active: ReaderDrag,
    point: { x: number; y: number },
    activeIndex: number | null
  ): void {
    active.menuActive = activeIndex
    setView({
      offset: active.menuOffset,
      offsetY: active.menuOffsetY,
      rotate: active.menuRotate,
      following: true,
      exiting: false,
      armed: true,
      direction: 'snooze',
      exit: undefined,
      snoozeMenu: { x: point.x, y: point.y, active: activeIndex },
      snoozeOptions: active.menuOptions
    })
  }

  function openSnoozeMenu(
    active: ReaderDrag,
    point: { x: number; y: number },
    dx: number,
    dy: number
  ): void {
    const options = latest.current.snoozeOptions?.() ?? []
    if (options.length === 0) return
    const openingDx = Math.sign(dx) * Math.min(Math.abs(dx), READER_MENU_AT)
    const openingDy = dx === 0 ? dy : dy * (openingDx / dx)
    const path = pathFor(openingDx, openingDy, true)
    active.menuOpen = true
    active.menuOffset = path.offset
    active.menuOffsetY = path.offsetY
    active.menuRotate = path.rotate
    active.menuOptions = options
    active.menuActive = null
    showSnoozeMenu(active, point, null)
  }

  function trackSnoozeMenu(active: ReaderDrag, point: { x: number; y: number }): void {
    showSnoozeMenu(active, point, optionAt(point.x, point.y))
  }

  function openWheelSnoozeMenu(anchor: { x: number; y: number }): boolean {
    const options = latest.current.snoozeOptions?.() ?? []
    if (options.length === 0) return false
    const distance = -READER_MENU_AT
    const path = pathFor(distance, 0, false)
    wheelMenu.current = {
      options,
      distance,
      offset: path.offset,
      offsetY: path.offsetY,
      rotate: path.rotate
    }
    setWheelMenuOpen(true)
    setView({
      offset: path.offset,
      offsetY: path.offsetY,
      rotate: path.rotate,
      following: true,
      exiting: false,
      armed: true,
      direction: 'snooze',
      exit: undefined,
      snoozeMenu: { x: anchor.x, y: anchor.y, active: null },
      snoozeOptions: options
    })
    return true
  }

  function selectSnoozeMenu(index: number): void {
    const active = wheelMenu.current
    if (!active) return
    const preset = active.options[index]
    if (!preset) return
    wheelMenu.current = null
    setWheelMenuOpen(false)
    timers.cancel('wheel')
    gesture.current.wheel = 0
    finish(active.distance, 0, true, preset.at, true, false, 'snooze', {
      offset: active.offset,
      offsetY: active.offsetY,
      rotate: active.rotate
    })
  }

  function cancelWheelSnoozeMenu(): void {
    if (!wheelMenu.current) return
    wheelMenu.current = null
    setWheelMenuOpen(false)
    timers.cancel('wheel')
    gesture.current.wheel = 0
    reset()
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
      direction: null,
      exit: undefined,
      snoozeMenu: undefined,
      snoozeOptions: undefined
    }))
  }

  function finish(
    dx: number,
    dy: number,
    shouldCommit: boolean,
    restoreAt?: number,
    force = false,
    pointer = false,
    actionDirection?: SwipeAction,
    start?: { offset: number; offsetY: number; rotate: number }
  ): void {
    const action = latest.current.onAction
    const current = pathFor(dx, dy, pointer)
    const path = start ?? current
    const threshold = pointer ? READER_COMMIT : COMMIT
    if (
      !action ||
      !shouldCommit ||
      (!force && Math.abs(dx) < threshold) ||
      (!force && !current.allowed)
    ) {
      reset()
      return
    }
    gesture.current.busy = true
    const direction = actionDirection ?? (dx > 0 ? 'settle' : 'snooze')
    const sign = direction === 'snooze' ? -1 : 1
    const motionDx = sign * Math.max(Math.abs(dx), 1)
    const width = (reader ? surface.current?.parentElement : surface.current)?.clientWidth ?? 320
    if (reader) {
      const endX = sign * width * EXIT_SCALE
      const slope = dy / motionDx
      const endY = path.offsetY + slope * (endX - path.offset)
      const endRotate = sign * Math.min(EXIT_MAX_ROTATION, Math.abs(path.rotate) + 5)
      setView({
        offset: path.offset,
        offsetY: path.offsetY,
        rotate: path.rotate,
        following: false,
        exiting: true,
        armed: true,
        direction,
        exit: { x: endX, y: endY, rotate: endRotate },
        snoozeMenu: undefined,
        snoozeOptions: undefined
      })
    } else {
      setView({
        offset: sign * width,
        offsetY: 0,
        rotate: 0,
        following: false,
        exiting: false,
        armed: true,
        direction,
        snoozeMenu: undefined,
        snoozeOptions: undefined
      })
    }
    const afterMs = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : SWIPE_EXIT_MS
    void action(direction, afterMs, { dx: motionDx, dy, rotate: path.rotate }, restoreAt).finally(
      () => {
        gesture.current.busy = false
        reset()
      }
    )
  }

  useSubscription(enabled, () => {
    const node = surface.current
    const frameDocuments = new Map<
      HTMLIFrameElement,
      { doc: Document; mouse: (event: MouseEvent) => void }
    >()
    function onWheel(event: WheelEvent): void {
      if (wheelMenu.current) {
        event.preventDefault()
        return
      }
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
      if (reader && state.wheel <= -READER_MENU_AT) {
        const anchor = lastPointer.current ?? { x: event.clientX, y: event.clientY }
        if (openWheelSnoozeMenu(anchor)) {
          state.wheel = 0
          timers.cancel('wheel')
          return
        }
      }
      follow(state.wheel, 0)
      timers.start('wheel', WHEEL_IDLE_MS, () => {
        const distance = state.wheel
        state.wheel = 0
        if (reader && distance < 0) reset()
        else finish(distance, 0, true)
      })
    }
    function trackPointer(event: MouseEvent): void {
      lastPointer.current = { x: event.clientX, y: event.clientY }
    }
    function watchFrame(frame: HTMLIFrameElement): void {
      const previous = frameDocuments.get(frame)
      if (previous) {
        previous.doc.removeEventListener('wheel', onWheel)
        previous.doc.removeEventListener('mousemove', previous.mouse, true)
      }
      const doc = frame.contentDocument
      if (doc) {
        const mouse = (event: MouseEvent): void => {
          lastPointer.current = viewportPoint(event, frame)
        }
        doc.addEventListener('wheel', onWheel, { passive: false })
        doc.addEventListener('mousemove', mouse, true)
        frameDocuments.set(frame, { doc, mouse })
      }
    }
    function onFrameLoad(event: Event): void {
      if (event.target instanceof HTMLIFrameElement) watchFrame(event.target)
    }
    node?.addEventListener('wheel', onWheel, { passive: false })
    if (reader) {
      node?.addEventListener('mousemove', trackPointer, true)
      node?.addEventListener('load', onFrameLoad, true)
      node?.querySelectorAll('iframe').forEach(watchFrame)
    }
    return () => {
      node?.removeEventListener('wheel', onWheel)
      node?.removeEventListener('mousemove', trackPointer, true)
      node?.removeEventListener('load', onFrameLoad, true)
      for (const { doc, mouse } of frameDocuments.values()) {
        doc.removeEventListener('wheel', onWheel)
        doc.removeEventListener('mousemove', mouse, true)
      }
      timers.cancel('wheel')
      gesture.current.wheel = 0
      gesture.current.scrolling = false
    }
  })

  useSubscription(wheelMenuOpen, () => {
    function onKey(event: { key: string; preventDefault: () => void }): void {
      if (event.key !== 'Escape') return
      event.preventDefault()
      cancelWheelSnoozeMenu()
    }
    function onPointerDown(event: PointerEvent): void {
      if (event.target instanceof Element && event.target.closest('.reader-snooze-menu')) return
      event.preventDefault()
      event.stopPropagation()
      cancelWheelSnoozeMenu()
    }
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  })

  useSubscription(enabled && reader, () => {
    const node = surface.current
    if (!node) return () => {}
    const doc = node.ownerDocument
    const frames = new Map<HTMLIFrameElement, () => void>()

    function begin(event: PointerEvent, frame: HTMLIFrameElement | null, source: Document): void {
      if (readerDrag.current || wheelMenu.current || !event.isPrimary || event.button !== 0) return
      if (gesture.current.busy || gesture.current.wheel || drag.current) return
      if (interactiveTarget(event.target)) return
      if (selectionAt(source, event.clientX, event.clientY)) return
      const point = pagePoint(event, frame)
      readerDrag.current = {
        id: event.pointerId,
        x: point.x,
        y: point.y,
        motionStartedAt: null,
        engaged: false,
        doc: source,
        frame,
        direction: null,
        menuOpen: false,
        menuOffset: 0,
        menuOffsetY: 0,
        menuRotate: 0,
        menuOptions: [],
        menuActive: null
      }
    }

    function move(event: PointerEvent, frame: HTMLIFrameElement | null): void {
      const active = readerDrag.current
      if (!active || active.id !== event.pointerId) return
      const point = pagePoint(event, frame)
      const cursor = viewportPoint(event, frame)
      const dx = point.x - active.x
      const dy = point.y - active.y
      if (!active.engaged) {
        const now = performance.now()
        if (active.motionStartedAt === null && Math.max(Math.abs(dx), Math.abs(dy)) >= SLOP)
          active.motionStartedAt = now
        const elapsed = active.motionStartedAt === null ? 0 : now - active.motionStartedAt
        if (qualifies(dx, dy, elapsed)) {
          active.engaged = true
          active.direction = dx < 0 ? 'snooze' : 'settle'
          gesture.current.suppressClick = true
          active.doc.getSelection()?.removeAllRanges()
          follow(dx, dy, true)
        }
        return
      }
      if (active.menuOpen) {
        trackSnoozeMenu(active, cursor)
        return
      }
      if (reader && active.direction === 'snooze' && allows(dx) && Math.abs(dx) >= READER_MENU_AT) {
        openSnoozeMenu(active, cursor, dx, dy)
        return
      }
      follow(dx, dy, true)
    }

    function end(event: PointerEvent, frame: HTMLIFrameElement | null, commit: boolean): void {
      const active = readerDrag.current
      if (!active || active.id !== event.pointerId) return
      readerDrag.current = null
      if (!active.engaged && !active.menuOpen) return
      const point = pagePoint(event, frame)
      const cursor = viewportPoint(event, frame)
      const dx = point.x - active.x
      const dy = point.y - active.y
      if (active.menuOpen) {
        const index = commit ? (active.menuActive ?? optionAt(cursor.x, cursor.y)) : null
        active.menuOpen = false
        const preset = active.engaged && index !== null ? active.menuOptions[index] : undefined
        if (preset)
          finish(dx, dy, true, preset.at, true, true, 'snooze', {
            offset: active.menuOffset,
            offsetY: active.menuOffsetY,
            rotate: active.menuRotate
          })
        else reset()
        return
      }
      if (!active.engaged) return
      finish(dx, dy, commit, undefined, false, true)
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
    follow(x, 0)
  }

  function endPointer(event: SwipePointerEvent, commit: boolean): void {
    const active = drag.current
    if (!active || active.id !== event.pointerId) return
    drag.current = null
    if (active.swiping) finish(event.clientX - active.x, 0, commit)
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
        finish(distance, 0, true)
    },
    canOpen: (mouseClick: boolean) => !mouseClick || !gesture.current.suppressClick,
    selectSnoozeMenu
  }
}
