import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { SnoozeOption, ThreadState } from './state'
import { dateTime } from './format'

export interface SnoozeAnchor {
  x: number
  y: number
  kind: 'pointer' | 'trigger'
  triggerTop?: number
}

const VIEWPORT_MARGIN = 12
const ANCHOR_GAP = 8

export function SnoozeMenu({
  anchor,
  pointer,
  options,
  returnTo,
  naturalState,
  onSnooze,
  onClose
}: {
  anchor: SnoozeAnchor
  pointer: { x: number; y: number } | null
  options: SnoozeOption[]
  returnTo: string
  naturalState: ThreadState
  onSnooze: (until: number) => void
  onClose: () => void
}): React.JSX.Element {
  const menuRef = useRef<HTMLDivElement | null>(null)
  const focusedRef = useRef(false)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  useLayoutEffect(() => {
    const menu = menuRef.current
    if (!menu) return
    const place = (): void => {
      const rect = menu.getBoundingClientRect()
      const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - VIEWPORT_MARGIN - rect.width)
      const horizontalAnchor = anchor.kind === 'pointer' ? anchor.x - ANCHOR_GAP : anchor.x
      const left = Math.min(Math.max(horizontalAnchor, VIEWPORT_MARGIN), maxLeft)
      const below = anchor.y + ANCHOR_GAP
      const aboveY = anchor.kind === 'trigger' ? (anchor.triggerTop ?? anchor.y) : anchor.y
      const above = aboveY - ANCHOR_GAP - rect.height
      const top =
        below + rect.height <= window.innerHeight - VIEWPORT_MARGIN
          ? below
          : Math.max(
              VIEWPORT_MARGIN,
              Math.min(above, window.innerHeight - VIEWPORT_MARGIN - rect.height)
            )
      setPosition({ left: Math.round(left), top: Math.round(top) })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor])

  useEffect(() => {
    if (!position || focusedRef.current) return
    const firstOption = menuRef.current?.querySelector<HTMLButtonElement>('.snooze-option')
    if (!firstOption) return
    const frame = window.requestAnimationFrame(() => {
      firstOption.focus()
      focusedRef.current = true
    })
    return () => window.cancelAnimationFrame(frame)
  }, [position])

  useEffect(() => {
    const menu = menuRef.current
    if (!position || !pointer || !menu) {
      setOverIndex(null)
      return
    }
    const rect = menu.getBoundingClientRect()
    const inside =
      pointer.x >= rect.left &&
      pointer.x <= rect.right &&
      pointer.y >= rect.top &&
      pointer.y <= rect.bottom
    if (!inside) {
      setOverIndex(null)
      return
    }
    const optionButtons = Array.from(menu.querySelectorAll<HTMLButtonElement>('.snooze-option'))
    const index = optionButtons.findIndex((option) => {
      const optionRect = option.getBoundingClientRect()
      return pointer.y >= optionRect.top && pointer.y <= optionRect.bottom
    })
    setOverIndex(index >= 0 ? index : null)
  }, [pointer, position])

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
    const optionButtons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('.snooze-option') ?? []
    )
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      event.stopPropagation()
      const current = optionButtons.findIndex((option) => option === document.activeElement)
      const delta = event.key === 'ArrowDown' ? 1 : -1
      const next = current < 0 ? 0 : (current + delta + optionButtons.length) % optionButtons.length
      optionButtons[next]?.focus()
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      event.stopPropagation()
      const index = event.key === 'Home' ? 0 : optionButtons.length - 1
      optionButtons[index]?.focus()
      return
    }
    if (event.key === 'Escape' || event.key === 's' || event.key === 'S') {
      event.preventDefault()
      event.stopPropagation()
      onClose()
      return
    }
    const optionIndex = Number(event.key) - 1
    if (optionIndex >= 0 && optionIndex < optionButtons.length) {
      event.preventDefault()
      event.stopPropagation()
      optionButtons[optionIndex]?.click()
    }
  }

  return createPortal(
    <div role="region" aria-label="Snooze menu">
      <div
        ref={menuRef}
        className="snooze-menu"
        role="menu"
        aria-label="Snooze until"
        style={{
          left: position?.left ?? anchor.x,
          top: position?.top ?? anchor.y
        }}
        onKeyDown={handleKeyDown}
      >
        <div className="menu-head">
          <span>Snooze until…</span>
          <span className={`menu-return state-${naturalState}`}>returns to {returnTo}</span>
        </div>
        <div className="menu-options">
          {options.map((option, index) => (
            <button
              key={option.id}
              type="button"
              role="menuitem"
              className={`snooze-option${overIndex === index ? ' pointer-over' : ''}`}
              onClick={() => onSnooze(option.at)}
            >
              <span className="menu-key">{index + 1}</span>
              <span className="snooze-option-copy">
                <strong>{option.label}</strong>
                <span>{dateTime(option.at)}</span>
              </span>
              <span className="snooze-option-return">→ {returnTo}</span>
            </button>
          ))}
        </div>
        <p className="menu-foot">New mail wakes it early. Nothing is filed by hand.</p>
      </div>
    </div>,
    document.body
  )
}
