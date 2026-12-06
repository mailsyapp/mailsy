import assert from 'node:assert/strict'
import { test } from 'node:test'
import { privateRouting } from '../llm/openaiCompatible.ts'
import { all } from '../db.ts'
import type { LoopRow } from '../db.ts'
import { extractMessage } from '../extract.ts'
import { ME, PRIYA, SAM, scriptedLlm, seededDb } from './helpers.ts'
import type { Mail } from './helpers.ts'

const REQUEST: Mail = {
  id: 'm1',
  from: PRIYA,
  date: '2026-03-02T09:10:00Z',
  body: 'Hi Sam,\n\nCould you send me the revised quote by Friday?\n\nLet me know if you need anything.'
}

const create = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  op: 'create',
  direction: 'i_owe',
  counterparty: 'Priya Shah',
  action: 'Send Priya the revised quote',
  deadline: '2026-03-06',
  deadline_quote: 'by Friday',
  evidence_quote: 'Could you send me the revised quote by Friday?',
  confidence: 0.95,
  reason: 'Direct request to me',
  ...extra
})

const loops = (db: ReturnType<typeof seededDb>): LoopRow[] =>
  all<LoopRow>(db, 'SELECT * FROM loops ORDER BY id')

async function run(
  mails: Mail[],
  script: Record<string, unknown>
): Promise<ReturnType<typeof seededDb>> {
  const db = seededDb(mails)
  const llm = scriptedLlm(script)
  for (const mail of mails) await extractMessage(db, llm, mail.id, ME)
  return db
}

test('a request creates an i_owe loop with its evidence and stated deadline', async () => {
  const db = await run([REQUEST], { 'revised quote by Friday': { operations: [create()] } })
  const [loop] = loops(db)
  assert.equal(loop!.direction, 'i_owe')
  assert.equal(loop!.status, 'open')
  assert.equal(loop!.source_message_id, 'm1')
  assert.equal(loop!.evidence_quote, 'Could you send me the revised quote by Friday?')
  assert.equal(loop!.deadline, '2026-03-06')
  assert.equal(loop!.deadline_quote, 'by Friday')
  assert.equal(loop!.flagged, 0)
})

test('a loop whose evidence is not in the message is rejected and logged', async () => {
  const db = await run([REQUEST], {
    'revised quote by Friday': {
      operations: [create({ evidence_quote: 'Please send the contract today.' })]
    }
  })
  assert.equal(loops(db).length, 0)
  const logged = all<{ outcomes_json: string }>(db, 'SELECT outcomes_json FROM extractions')
  assert.match(logged[0]!.outcomes_json, /does not appear word for word/)
})

test('an invented deadline is dropped but the loop is kept', async () => {
  const db = await run([REQUEST], {
    'revised quote by Friday': {
      operations: [create({ deadline: '2026-03-04', deadline_quote: 'by Wednesday' })]
    }
  })
  assert.equal(loops(db).length, 1)
  assert.equal(loops(db)[0]!.deadline, null)
  assert.equal(loops(db)[0]!.deadline_quote, null)
})

test('"let me know if you need anything" never becomes a loop', async () => {
  const db = await run([REQUEST], {
    'revised quote by Friday': {
      operations: [
        create({
          action: 'Tell Priya if I need anything',
          deadline: null,
          deadline_quote: null,
          evidence_quote: 'Let me know if you need anything.'
        })
      ]
    }
  })
  assert.equal(loops(db).length, 0)
})

test('low confidence keeps the loop and flags it', async () => {
  const db = await run([REQUEST], {
    'revised quote by Friday': { operations: [create({ confidence: 0.6 })] }
  })
  assert.equal(loops(db)[0]!.flagged, 1)
  assert.match(loops(db)[0]!.flag_reason!, /low confidence/)
})

test('re-running extraction on the same message changes nothing and does not call the model', async () => {
  const db = seededDb([REQUEST])
  const llm = scriptedLlm({ 'revised quote by Friday': { operations: [create()] } })
  await extractMessage(db, llm, 'm1', ME)
  const again = await extractMessage(db, llm, 'm1', ME)
  assert.equal(again.reused, true)
  assert.equal(llm.requests.length, 1)
  assert.equal(loops(db).length, 1)
  assert.equal(all(db, 'SELECT * FROM loop_events').length, 1)
})

test('a repeated request in the same thread merges into the open loop', async () => {
  const reminder: Mail = {
    id: 'm2',
    from: PRIYA,
    date: '2026-03-04T09:00:00Z',
    body: 'Just checking: can you send the revised quote?'
  }
  const db = await run([REQUEST, reminder], {
    'revised quote by Friday': { operations: [create()] },
    'Just checking': {
      operations: [
        create({
          deadline: null,
          deadline_quote: null,
          action: 'Send Priya the revised quote',
          evidence_quote: 'can you send the revised quote?'
        })
      ]
    }
  })
  assert.equal(loops(db).length, 1)
})

const REPLY: Mail = {
  id: 'm2',
  from: SAM,
  date: '2026-03-05T15:00:00Z',
  body: 'Hi Priya, the revised quote is attached.',
  attachments: ['quote-v2.pdf']
}
const close = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  op: 'close',
  loop_id: 'L1',
  evidence_quote: 'the revised quote is attached.',
  close_status: 'closed',
  confidence: 0.95,
  reason: 'I sent the quote as an attachment',
  ...extra
})

test('a fulfilling reply closes the loop and stores the closing message as evidence', async () => {
  const db = await run([REQUEST, REPLY], {
    'revised quote by Friday': { operations: [create()] },
    'quote is attached': { operations: [close()] }
  })
  const [loop] = loops(db)
  assert.equal(loop!.status, 'closed')
  assert.equal(loop!.closed_how, 'auto')
  assert.equal(loop!.closed_by_message_id, 'm2')
  assert.equal(loop!.closing_quote, 'the revised quote is attached.')
})

test('the model sees the open loop it may close', async () => {
  const db = seededDb([REQUEST, REPLY])
  const llm = scriptedLlm({ 'revised quote by Friday': { operations: [create()] } })
  await extractMessage(db, llm, 'm1', ME)
  await extractMessage(db, llm, 'm2', ME)
  assert.match(llm.requests[1]!.user, /L1/)
  assert.match(llm.requests[1]!.user, /Send Priya the revised quote/)
})

test('a close needs its own word-for-word quote', async () => {
  const db = await run([REQUEST, REPLY], {
    'revised quote by Friday': { operations: [create()] },
    'quote is attached': { operations: [close({ evidence_quote: 'Here you go, all done!' })] }
  })
  assert.equal(loops(db)[0]!.status, 'open')
})

test('a close cannot name a loop that was not offered', async () => {
  const db = await run([REQUEST, REPLY], {
    'revised quote by Friday': { operations: [create()] },
    'quote is attached': { operations: [close({ loop_id: 'L99' })] }
  })
  assert.equal(loops(db)[0]!.status, 'open')
})

test('cross-thread closing needs 0.9 confidence; same-thread needs 0.75', async () => {
  const other = { ...REPLY, thread: 't2', subject: 'Quote v2' }
  const script = (confidence: number): Record<string, unknown> => ({
    'revised quote by Friday': { operations: [create()] },
    'quote is attached': { operations: [close({ confidence })] }
  })
  assert.equal(loops(await run([REQUEST, other], script(0.85)))[0]!.status, 'open')
  assert.equal(loops(await run([REQUEST, other], script(0.92)))[0]!.status, 'closed')
  assert.equal(loops(await run([REQUEST, REPLY], script(0.8)))[0]!.status, 'closed')
  assert.equal(loops(await run([REQUEST, REPLY], script(0.7)))[0]!.status, 'open')
})

test('a cancellation drops the loop', async () => {
  const cancel: Mail = {
    id: 'm2',
    from: PRIYA,
    date: '2026-03-03T10:00:00Z',
    body: 'No need for the quote any more, finance pulled the budget.'
  }
  const db = await run([REQUEST, cancel], {
    'revised quote by Friday': { operations: [create()] },
    'No need for the quote': {
      operations: [
        close({ evidence_quote: 'No need for the quote any more', close_status: 'dropped' })
      ]
    }
  })
  assert.equal(loops(db)[0]!.status, 'dropped')
})

const NEWSLETTER: Mail = {
  id: 'n1',
  thread: 'tn',
  from: 'Deals <news@shopmail.example>',
  date: '2026-03-02T08:00:00Z',
  subject: 'Spring picks',
  body: 'New arrivals this week. Could you send us your feedback?',
  headers: { 'List-Unsubscribe': '<mailto:u@shopmail.example>' }
}

test('automated mail without deadline wording never reaches the model', async () => {
  const db = seededDb([NEWSLETTER])
  const llm = scriptedLlm({})
  const result = await extractMessage(db, llm, 'n1', ME)
  assert.equal(llm.requests.length, 0)
  assert.equal(result.outcomes[0]!.result, 'skipped')
  assert.equal(loops(db).length, 0)
})

test('automated mail creates a loop only with a real stated deadline', async () => {
  const bill: Mail = {
    ...NEWSLETTER,
    id: 'b1',
    from: 'City Power <billing@citypower.example>',
    subject: 'Your bill is ready',
    body: 'Your March bill of $84.10 is due on March 20, 2026.'
  }
  const op = {
    op: 'create',
    direction: 'i_owe',
    counterparty: 'City Power',
    action: 'Pay the City Power bill',
    evidence_quote: 'Your March bill of $84.10 is due on March 20, 2026.',
    confidence: 0.9,
    reason: 'bill due'
  }
  const withDeadline = await run([bill], {
    'March bill': {
      operations: [{ ...op, deadline: '2026-03-20', deadline_quote: 'due on March 20, 2026' }]
    }
  })
  assert.equal(loops(withDeadline)[0]!.deadline, '2026-03-20')
  const without = await run([bill], { 'March bill': { operations: [{ ...op, deadline: null }] } })
  assert.equal(loops(without).length, 0)
})

test('two different things asked of me in one thread stay two loops', async () => {
  const both: Mail = {
    ...REQUEST,
    body: 'Could you send me the revised quote by Friday? Also please send me the invoice.'
  }
  const db = await run([both], {
    'revised quote by Friday': {
      operations: [
        create({ action: 'Send Priya the quote' }),
        create({
          action: 'Send Priya the invoice',
          deadline: null,
          deadline_quote: null,
          evidence_quote: 'please send me the invoice.'
        })
      ]
    }
  })
  assert.equal(loops(db).length, 2)
})

test('an update that changes the task replaces the action and keeps the old one in the history', async () => {
  const change: Mail = {
    id: 'm2',
    from: PRIYA,
    date: '2026-03-03T09:00:00Z',
    body: 'Change of plan: send the quote to Omar instead of me.'
  }
  const db = await run([REQUEST, change], {
    'revised quote by Friday': { operations: [create()] },
    'Change of plan': {
      operations: [
        {
          op: 'update',
          loop_id: 'L1',
          action: 'Send Omar the revised quote',
          evidence_quote: 'send the quote to Omar instead of me.',
          confidence: 0.9,
          reason: 'New recipient'
        }
      ]
    }
  })
  assert.equal(loops(db)[0]!.action, 'Send Omar the revised quote')
  const events = all<{ reason: string }>(db, `SELECT reason FROM loop_events WHERE type = 'update'`)
  assert.match(events[0]!.reason, /Send Priya the revised quote/)
})

test('zero-retention routing is requested from OpenRouter gateways and no other server', () => {
  const routing = { provider: { zdr: true, data_collection: 'deny' } }
  assert.deepEqual(privateRouting('https://openrouter.ai/api/v1'), routing)
  assert.deepEqual(privateRouting('https://ai.hackclub.com/proxy/v1'), routing)
  assert.deepEqual(privateRouting('http://localhost:11434/v1'), {})
  assert.deepEqual(privateRouting('https://openrouter.ai.example.com/v1'), {})
  assert.deepEqual(privateRouting('not a url'), {})
})
