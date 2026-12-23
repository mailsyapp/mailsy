import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SnoozeSchedule } from '../src/main/mail/snoozeSchedule.ts'
import { readSnoozedPage } from '../src/main/mail/snoozePaging.ts'

const account = 'mail@example.com'
type TestPage = { threads: { id: string }[]; nextPageToken?: string }
type Disk = { writable: boolean; reopen: () => SnoozeSchedule }

function disk(initial: Record<string, unknown> = {}): Disk {
  let snapshot = initial
  const io: Disk = {
    writable: true,
    reopen: () =>
      new SnoozeSchedule(
        structuredClone(snapshot),
        (next) => {
          if (!io.writable) throw new Error('read-only filesystem')
          snapshot = structuredClone(next)
        },
        () => {}
      )
  }
  return io
}

test('snooze persists before Gmail and keeps the wake after interruption', async () => {
  const io = disk()
  const store = io.reopen()
  io.writable = false
  await assert.rejects(
    store.park('thread', 200, account, async () => {
      assert.fail('Gmail must not be called without a durable entry')
    }),
    /read-only/
  )
  io.writable = true
  await assert.rejects(
    store.park('thread', 200, account, async () => {
      assert.deepEqual(io.reopen().entry('thread'), { state: 'pending', restoreAt: 200, account })
      throw new Error('connection closed after Gmail parked the thread')
    }),
    /connection closed/
  )
  const restarted = io.reopen()
  assert.equal(restarted.due(200)[0]?.[0], 'thread')
  assert.equal(
    await restarted.wake(
      'thread',
      async () => true,
      async () => {}
    ),
    true
  )
  assert.deepEqual(io.reopen().due(200), [])
})

test('a final save failure does not stop a wake while storage is unwritable', async () => {
  const io = disk()
  const store = io.reopen()
  await store.park('thread', 200, account, async () => {
    io.writable = false
  })
  assert.equal(io.reopen().entry('thread')?.state, 'pending')
  store.retry()
  assert.equal(store.needsRetry(), true)
  assert.equal(store.due(200)[0]?.[1].state, 'confirmed')
  let restores = 0
  assert.equal(
    await store.wake(
      'thread',
      async () => true,
      async () => {
        restores++
      }
    ),
    true
  )
  assert.equal(restores, 1)
  assert.deepEqual(store.due(200), [])
  io.writable = true
  store.retry()
  assert.equal(store.needsRetry(), false)
  assert.deepEqual(io.reopen().due(200), [])
})

test('re-snooze keeps the newer wake after restart unless Gmail rejects it', async () => {
  for (const outcome of ['accepted', 'unknown', 'rejected'] as const) {
    const io = disk()
    const store = io.reopen()
    await store.park('thread', 100, account, async () => {})
    const resnooze = store.park('thread', 200, account, async () => {
      if (outcome === 'accepted') io.writable = false
      if (outcome === 'unknown') throw new Error('connection closed')
      if (outcome === 'rejected')
        throw Object.assign(new Error('rejected'), { response: { status: 403 } })
    })
    if (outcome === 'accepted') await resnooze
    else await assert.rejects(resnooze)
    const restarted = io.reopen()
    assert.equal(restarted.due(100).length, outcome === 'rejected' ? 1 : 0)
    assert.equal(restarted.due(200)[0]?.[1].restoreAt, outcome === 'rejected' ? 100 : 200)
  }
})

test('a stale wake cannot undo an archive even if its tombstone was not saved', async () => {
  const io = disk()
  const store = io.reopen()
  let parked = true
  await store.park('thread', 100, account, async () => {})
  io.writable = false
  await store.wake(
    'thread',
    async () => parked,
    async () => {
      parked = false
    }
  )
  assert.equal(store.entry('thread')?.state, 'deleted')
  const restarted = io.reopen()
  assert.equal(restarted.due(200).length, 1)
  assert.equal(
    await restarted.wake(
      'thread',
      async () => parked,
      async () => {
        assert.fail('no parking label: restoring would undo the later archive')
      }
    ),
    false
  )
  io.writable = true
  restarted.retry()
  assert.deepEqual(io.reopen().due(200), [])
})

test('a due wake restores the thread even when the parking label was deleted', async () => {
  const io = disk({ thread: 100 })
  const store = io.reopen()
  const restores: string[] = []
  for (const [id] of store.due(200)) {
    assert.equal(
      await store.wake(id, null, async () => {
        restores.push(id)
      }),
      true
    )
  }
  assert.deepEqual(restores, ['thread'])
  assert.deepEqual(io.reopen().due(200), [])
})

test('legacy schedules migrate and persisted tombstones never wake', () => {
  const store = disk({
    legacy: 100,
    resnooze: { restoreAt: 200, account, previous: 100, inboxWitnesses: [] },
    deleted: { state: 'deleted' }
  }).reopen()
  assert.equal(store.due(100)[0]?.[0], 'legacy')
  assert.equal(store.due(200)[1]?.[1].restoreAt, 200)
  assert.equal(store.entry('deleted'), undefined)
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
