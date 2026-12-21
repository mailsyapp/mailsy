import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlarmClock } from 'lucide-react'
import type { SnoozeMenu } from '../hooks/useThreadSwipe'
import type { SnoozePreset } from '../lib/snooze'
import { useReaction } from '../hooks/useReaction'

const MARGIN = 10
const GAP = 10
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const clockTime = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

export function ReaderSnoozeMenu({
  menu,
  presets,
  onSelect
}: {
  menu: SnoozeMenu
  presets: SnoozePreset[]
  onSelect: (index: number) => void
}): React.JSX.Element {
  const node = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  useReaction([menu.x, menu.y, presets], () => {
    const element = node.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    let left = menu.x
    let top = menu.y + GAP
    if (left + rect.width > window.innerWidth - MARGIN) {
      left = window.innerWidth - rect.width - MARGIN
    }
    left = Math.max(MARGIN, left)
    if (top + rect.height > window.innerHeight - MARGIN) {
      top = menu.y - rect.height - GAP
    }
    top = Math.max(MARGIN, top)
    setPosition({ left, top })
  })
  return createPortal(
    <div
      ref={node}
      className="reader-snooze-menu"
      style={{
        left: position?.left ?? menu.x,
        top: position?.top ?? menu.y + GAP,
        visibility: position ? 'visible' : 'hidden'
      }}
    >
      <div className="reader-snooze-menu-title">
        <AlarmClock size={14} aria-hidden="true" />
        Snooze until
      </div>
      <div role="listbox" aria-label="Snooze until">
        {presets.map((preset, index) => (
          <button
            key={preset.key}
            type="button"
            role="option"
            aria-selected={menu.active === index}
            data-snooze-index={index}
            tabIndex={-1}
            onClick={() => onSelect(index)}
          >
            <span>{preset.label}</span>
            <time dateTime={new Date(preset.at).toISOString()}>
              {weekday.format(preset.at)} {clockTime.format(preset.at)}
            </time>
          </button>
        ))}
      </div>
    </div>,
    document.body
  )
}
