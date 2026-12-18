import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  inboxWitnesses,
  isSnoozeEntry,
  parkWithIntent,
  parkingWasApplied,
  reconcileIntent,
  updateSnoozeSchedule,
  type SnoozeSchedule,
  type SnoozeEntry
} from '../src/main/mail/snoozeIntent.ts'
import { readSnoozedPage } from '../src/main/mail/snoozePaging.ts'

const intent = { restoreAt: 200, account: 'mail@example.com', labelId: 'parking', previous: null }
type TestPage = { threads: { id: string }[]; nextPageToken?: string }

test('a snooze writes its intent before Gmail and commits after acceptance', async () => {
  const writes: (SnoozeEntry | null)[] = []
  await parkWithIntent(
    intent,
    (entry) => writes.push(entry),
    async () => {
      assert.deepEqual(writes, [intent])
    }
  )
  assert.deepEqual(writes, [intent, 200])
})

test('a rejected snooze rolls back but an ambiguous write remains recoverable after restart', async () => {
  const reschedule = { ...intent, previous: 100 }
  const writes: (SnoozeEntry | null)[] = []
  const write = (entry: SnoozeEntry | null): void => {
    writes.push(entry)
  }
  await assert.rejects(
    parkWithIntent(reschedule, write, async () => {
      throw Object.assign(new Error('rejected'), { response: { status: 403 } })
    }),
    /rejected/
  )
  assert.deepEqual(writes, [reschedule, 100])
  writes.length = 0
  await assert.rejects(
    parkWithIntent(intent, write, async () => {
      throw new Error('connection closed')
    }),
    /connection closed/
  )
  assert.deepEqual(writes, [intent])

  const stored: unknown = JSON.parse(JSON.stringify(writes[0]))
  assert(isSnoozeEntry(stored) && typeof stored === 'object')
  await assert.rejects(
    reconcileIntent(
      stored,
      async () => {
        throw new Error('offline')
      },
      write
    )
  )
  assert.deepEqual(writes, [intent])
  await reconcileIntent(stored, async () => true, write)
  await reconcileIntent(stored, async () => false, write)
  assert.deepEqual(writes, [intent, 200, null])
})

test('a durable intent can still arm and clear its wake when later disk writes fail', async () => {
  const threadId = 'thread'
  let onDisk: SnoozeSchedule = new Map()
  let schedule = onDisk
  let writable = true
  const errors: unknown[] = []
  const diskError = new Error('read-only filesystem')
  const persist = (next: SnoozeSchedule): void => {
    if (!writable) throw diskError
    onDisk = next
  }
  const write = (entry: SnoozeEntry | null): void => {
    schedule = updateSnoozeSchedule(schedule, threadId, entry, persist, (error) =>
      errors.push(error)
    )
  }
  await parkWithIntent(intent, write, async () => {
    assert.deepEqual(onDisk.get(threadId), intent)
    writable = false
  })
  assert.equal(schedule.get(threadId), intent.restoreAt)
  assert.deepEqual(onDisk.get(threadId), intent)

  schedule = onDisk
  await reconcileIntent(intent, async () => true, write)
  assert.equal(schedule.get(threadId), intent.restoreAt)
  write(null)
  assert.equal(schedule.has(threadId), false)
  assert.deepEqual(errors, [diskError, diskError, diskError])
  await assert.rejects(
    parkWithIntent(intent, write, async () => {
      assert.fail('Gmail must not be called if the intent cannot be saved')
    }),
    diskError
  )
})

test('interrupted re-snoozes require evidence that the write parked the Inbox reply', async () => {
  const before = [
    { id: 'original', labelIds: ['parking'] },
    { id: 'reply', labelIds: ['INBOX', 'UNREAD'] }
  ]
  const reschedule = { ...intent, previous: 100, inboxWitnesses: inboxWitnesses(before) }
  assert.deepEqual(reschedule.inboxWitnesses, ['reply'])
  const writes: (SnoozeEntry | null)[] = []
  const write = (entry: SnoozeEntry | null): void => {
    writes.push(entry)
  }
  await reconcileIntent(reschedule, async () => parkingWasApplied(reschedule, before), write)
  const after = [before[0], { id: 'reply', labelIds: ['parking', 'UNREAD'] }]
  await reconcileIntent(reschedule, async () => parkingWasApplied(reschedule, after), write)
  const indistinguishable = { ...intent, previous: 100, inboxWitnesses: inboxWitnesses(after) }
  await reconcileIntent(
    indistinguishable,
    async () => parkingWasApplied(indistinguishable, after),
    write
  )
  assert.deepEqual(writes, [100, 200, 100])
})

test('Snoozed continues past thirty emulated rows even after native results end', async () => {
  const calls: [string, string | undefined][] = []
  const readNative = async (cursor: string | undefined): Promise<TestPage> => {
    calls.push(['native', cursor])
    return { threads: [{ id: 'overlap' }], nextPageToken: 'native-more' }
  }
  const firstIds = Array.from({ length: 29 }, (_, i) => ({ id: `parked-${i}` }))
  const readEmulated = async (cursor: string | undefined): Promise<TestPage> => {
    calls.push(['emulated', cursor])
    if (!cursor) return { threads: [{ id: 'overlap' }, ...firstIds], nextPageToken: 'mailsy-more' }
    if (cursor === 'mailsy-more') return { threads: [{ id: 'parked-30' }], nextPageToken: 'last' }
    return { threads: [{ id: 'parked-31' }] }
  }
  const first = await readSnoozedPage(null, readNative, readEmulated)
  assert.equal(first.ids.length, 30)
  const second = await readSnoozedPage(
    first.nextPageToken,
    async (cursor) => {
      calls.push(['native', cursor])
      return { threads: [] }
    },
    readEmulated
  )
  assert.deepEqual(second.ids, ['parked-30'])
  const third = await readSnoozedPage(second.nextPageToken, readNative, readEmulated)
  assert.deepEqual(third, { ids: ['parked-31'], nextPageToken: null })
  assert.deepEqual(calls, [
    ['native', undefined],
    ['emulated', undefined],
    ['native', 'native-more'],
    ['emulated', 'mailsy-more'],
    ['emulated', 'last']
  ])
})
