import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { formatEval, loadFixtures, RECORDINGS_FILE, runFixtures } from '../evalFixtures.ts'
import { createReplayProvider } from '../llm/replay.ts'

test('the fixture set covers every category with around 40 threads', () => {
  const { threads } = loadFixtures()
  assert.ok(threads.length >= 40)
  assert.equal(new Set(threads.map((thread) => thread.id)).size, threads.length)
  const categories = new Set(threads.map((thread) => thread.category))
  for (const category of ['request', 'promise', 'follow-up', 'resolution', 'bulk', 'tricky']) {
    assert.ok(categories.has(category), `no ${category} fixtures`)
  }
  const courtesy = threads.filter((thread) =>
    thread.messages.some((message) => /let me know if you need anything/i.test(message.body))
  )
  assert.ok(courtesy.some((thread) => thread.expect.loops.length === 0))
})

// Replays model outputs saved by `npm run loops:eval -- --record`, so the test needs no network.
test(
  'the extractor meets the precision bar on the labeled fixtures',
  {
    skip: fs.existsSync(RECORDINGS_FILE)
      ? false
      : 'no recorded model outputs; run `npm run loops:eval -- --record`'
  },
  async () => {
    const summary = await runFixtures(createReplayProvider(RECORDINGS_FILE))
    const detail = formatEval(summary)
    assert.ok(summary.precision >= 0.9, detail)
    assert.ok(summary.recall >= 0.8, detail)
    assert.equal(summary.wrongDeadline, 0, detail)
  }
)
