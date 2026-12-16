import { AlarmClock, Archive, Hourglass, Inbox, type LucideIcon } from 'lucide-react'
import type { ThreadState } from './state'
import { shortStateLabel } from './copy'

const STATE_ICONS: Record<ThreadState, LucideIcon> = {
  active: Inbox,
  waiting: Hourglass,
  snoozed: AlarmClock,
  settled: Archive
}

function avatarFill(color: string): string {
  const value = color.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16))
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  const tone = Math.round(22 + luminance * 14)
  return `rgb(${tone}, ${tone}, ${tone})`
}

export function StateIcon({
  state,
  size = 14,
  strokeWidth = 1.8
}: {
  state: ThreadState
  size?: number
  strokeWidth?: number
}): React.JSX.Element {
  const Icon = STATE_ICONS[state]
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />
}

export function Avatar({
  name,
  color,
  size = 34
}: {
  name: string
  color: string
  size?: number
}): React.JSX.Element {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span
      className="avatar"
      style={{
        background: avatarFill(color),
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.34))
      }}
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}

export function Kbd({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <kbd className="kbd">{children}</kbd>
}

export function StateTag({ state }: { state: ThreadState }): React.JSX.Element {
  return (
    <span className={`state-tag ${state}`}>
      <span className="state-tag-dot" aria-hidden="true" />
      {shortStateLabel(state)}
    </span>
  )
}
