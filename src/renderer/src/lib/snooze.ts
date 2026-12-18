export interface SnoozePreset {
  key: string
  label: string
  at: number
}

function morningIn(now: Date, days: number): number {
  const when = new Date(now)
  when.setDate(when.getDate() + days)
  when.setHours(8, 0, 0, 0)
  return when.getTime()
}

export function resolveSnoozePresets(now = new Date()): SnoozePreset[] {
  const day = now.getDay()
  const beforeThursday = day >= 1 && day <= 3
  const beforeWeekend = day === 4 || day === 5
  const middleDays = beforeThursday ? 5 - day : 2
  const untilMonday = (8 - day) % 7 || 7

  return [
    { key: 'tomorrow', label: 'Tomorrow', at: morningIn(now, 1) },
    {
      key: 'later',
      label: beforeThursday ? 'Later this week' : beforeWeekend ? 'This weekend' : 'In two days',
      at: morningIn(now, middleDays)
    },
    {
      key: 'next-week',
      label: 'Next week',
      at: morningIn(now, Math.max(untilMonday, middleDays + 1))
    }
  ]
}
