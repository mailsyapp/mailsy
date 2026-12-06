const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export function spanLabel(ms: number): string {
  const span = Math.max(0, ms)
  if (span < HOUR) return `${Math.max(1, Math.round(span / MINUTE))}m`
  if (span < 2 * DAY) return `${Math.round(span / HOUR)}h`
  return `${Math.round(span / DAY)}d`
}

export function localDay(ms: number): string {
  const date = new Date(ms)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function dayLabel(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  })
}

export type DeadlineState = 'overdue' | 'today' | 'upcoming'

export function deadlineState(deadline: string, now: number): DeadlineState {
  const today = localDay(now)
  if (deadline < today) return 'overdue'
  return deadline === today ? 'today' : 'upcoming'
}

export function deadlineLabel(deadline: string, now: number): string {
  const state = deadlineState(deadline, now)
  if (state === 'today') return 'Due today'
  return `${state === 'overdue' ? 'Overdue since' : 'Due'} ${dayLabel(deadline)}`
}

export function momentLabel(ms: number): string {
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

export function percentLabel(value: number | null): string {
  return value === null ? 'n/a' : `${(value * 100).toFixed(1)}%`
}
