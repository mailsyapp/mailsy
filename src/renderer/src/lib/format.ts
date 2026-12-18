export function sizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function senderNameOf(from: string): string {
  return from.match(/^(.*?)\s*<[^>]+>$/)?.[1].replace(/^"|"$/g, '') ?? from
}

export function listDateLabel(date: string, now = Date.now()): string {
  const then = new Date(date)
  if (Number.isNaN(then.getTime())) return ''
  const today = new Date(now)
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const startOfThen = new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime()
  const days = Math.round((startOfToday - startOfThen) / 86_400_000)
  if (days <= 0) return then.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  if (days === 1) return '1d'
  if (days < 7) return `${days}d`
  if (then.getFullYear() === today.getFullYear())
    return then.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return then.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
}

const relativeTime = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
const relativeUnits = [
  ['year', 365 * 24 * 60],
  ['month', 30 * 24 * 60],
  ['day', 24 * 60],
  ['hour', 60],
  ['minute', 1]
] as const

export function readerDateLabel(date: string, now = Date.now()): string {
  const minutes = (Date.parse(date) - now) / 60_000
  if (!Number.isFinite(minutes)) return ''
  const [unit, size] =
    relativeUnits.find(([, size]) => Math.abs(minutes) >= size) ??
    relativeUnits[relativeUnits.length - 1]
  return relativeTime.format(Math.trunc(minutes / size), unit)
}
