import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveSnoozePresets } from '../src/renderer/src/lib/snooze.ts'

const week = [
  { day: 'Monday', date: 14, label: 'Later this week', middle: 18, next: 21 },
  { day: 'Tuesday', date: 15, label: 'Later this week', middle: 18, next: 21 },
  { day: 'Wednesday', date: 16, label: 'Later this week', middle: 18, next: 21 },
  { day: 'Thursday', date: 17, label: 'This weekend', middle: 19, next: 21 },
  { day: 'Friday', date: 18, label: 'This weekend', middle: 20, next: 21 },
  { day: 'Saturday', date: 19, label: 'In two days', middle: 21, next: 22 },
  { day: 'Sunday', date: 20, label: 'In two days', middle: 22, next: 23 }
]

for (const { day, date, label, middle, next } of week) {
  test(`snooze presets resolve to three distinct local mornings on ${day}`, () => {
    const presets = resolveSnoozePresets(new Date(2026, 11, date, 18, 30))
    assert.deepEqual(
      presets.map(({ label }) => label),
      ['Tomorrow', label, 'Next week']
    )
    assert.deepEqual(
      presets.map(({ at }) => at),
      [date + 1, middle, next].map((dayOfMonth) => new Date(2026, 11, dayOfMonth, 8).getTime())
    )
  })
}
