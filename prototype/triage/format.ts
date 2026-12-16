const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const weekdayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
const monthDayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })
const weekdayLongFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric'
})

function startOfDay(value: number): number {
  const date = new Date(value)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function calendarDays(from: number, to: number): number {
  return Math.round((startOfDay(to) - startOfDay(from)) / 86400000)
}

export function time(value: number): string {
  return timeFormat.format(value)
}

export function weekday(value: number): string {
  return weekdayFormat.format(value)
}

export function monthDay(value: number): string {
  return monthDayFormat.format(value)
}

export function dateTime(value: number): string {
  return `${weekdayLongFormat.format(value)} · ${time(value)}`
}

export function clockDate(value: number): string {
  return weekdayLongFormat.format(value)
}

export function ago(value: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - value) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return monthDay(value)
}

export function elapsed(value: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - value) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}

export function until(value: number, now: number): string {
  const minutes = Math.ceil((value - now) / 60000)
  if (minutes <= 0) return 'now'
  if (minutes < 60) return `in ${minutes}m`
  const days = calendarDays(now, value)
  if (days === 0) return `today · ${time(value)}`
  if (days === 1) return `tomorrow · ${time(value)}`
  if (days < 7) return `${weekday(value)} · ${time(value)}`
  return `${monthDay(value)} · ${time(value)}`
}

export function messageWhen(value: number, now: number): string {
  const days = calendarDays(value, now)
  if (days === 0) return time(value)
  if (days === 1) return `Yesterday · ${time(value)}`
  if (days < 7) return `${weekday(value)} · ${time(value)}`
  return `${monthDay(value)} · ${time(value)}`
}

export function waitingFor(value: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - value) / 60000))
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}

export function firstName(name: string): string {
  return name.split(' ')[0]
}

export function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`)
}
