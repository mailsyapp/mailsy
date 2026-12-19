import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readerDateLabel } from '../src/renderer/src/lib/format.ts'

test('reader dates are relative and invalid timestamps are omitted', () => {
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  const now = Date.UTC(2026, 11, 17, 12)
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  assert.equal(
    readerDateLabel(new Date(now - 4 * minute).toISOString(), now),
    relative.format(-4, 'minute')
  )
  assert.equal(
    readerDateLabel(new Date(now - 2 * hour).toISOString(), now),
    relative.format(-2, 'hour')
  )
  assert.equal(readerDateLabel(new Date(now - day).toISOString(), now), relative.format(-1, 'day'))
  assert.equal(
    readerDateLabel(new Date(now - 90 * day).toISOString(), now),
    relative.format(-3, 'month')
  )
  assert.equal(readerDateLabel('invalid', now), '')
})
