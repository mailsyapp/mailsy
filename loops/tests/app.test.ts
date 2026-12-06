import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addLoop,
  correct,
  listLoops,
  listPeople,
  listSuggestions,
  loopDetail,
  openCounts,
  recordDecision,
  report
} from '../app.ts'
import { extractMessage } from '../extract.ts'
import { suggestForMessage } from '../triage.ts'
import { ME, PRIYA, SAM, scriptedLlm, seededDb } from './helpers.ts'
import type { Mail } from './helpers.ts'

const MAILS: Mail[] = [
  {
    id: 'm1',
    from: PRIYA,
    date: '2026-03-02T09:00:00Z',
    body: 'Could you send me the revised quote by Friday?'
  },
  {
    id: 'm2',
    from: SAM,
    date: '2026-03-02T11:00:00Z',
    body: 'Sure. What budget did finance approve?'
  },
  { id: 'm3', from: PRIYA, date: '2026-03-03T09:00:00Z', body: 'They approved 40k.' },
  {
    id: 'n1',
    thread: 'tn',
    from: 'Acme Store <receipts@acme.example>',
    date: '2026-03-03T16:00:00Z',
    subject: 'Your receipt from Acme',
    body: 'Thanks for your order. Total $20.00.'
  }
]
const op = (o: Record<string, unknown>): Record<string, unknown> => ({
  counterparty: 'Priya Shah',
  confidence: 0.95,
  reason: 'r',
  ...o
})
const EXTRACT = {
  'revised quote by Friday': {
    operations: [
      op({
        op: 'create',
        direction: 'i_owe',
        action: 'Send Priya the revised quote',
        deadline: '2026-03-06',
        deadline_quote: 'by Friday',
        confidence: 0.6,
        evidence_quote: 'Could you send me the revised quote by Friday?'
      })
    ]
  },
  'What budget': {
    operations: [
      op({
        op: 'create',
        direction: 'owed_to_me',
        action: 'Priya tells me the approved budget',
        evidence_quote: 'What budget did finance approve?'
      })
    ]
  },
  'They approved 40k': {
    operations: [op({ op: 'close', loop_id: 'L2', evidence_quote: 'They approved 40k.' })]
  }
}

async function world(): Promise<ReturnType<typeof seededDb>> {
  const db = seededDb(MAILS)
  const llm = scriptedLlm(EXTRACT)
  for (const mail of MAILS) await extractMessage(db, llm, mail.id, ME)
  const triage = scriptedLlm({
    'revised quote by Friday': {
      decision: 'reply',
      reason: 'Priya asks for the revised quote.',
      evidence_quote: 'Could you send me the revised quote by Friday?'
    }
  })
  for (const id of ['m1', 'n1']) await suggestForMessage(db, triage, id, ME)
  return db
}

test('the loop list carries evidence, deadline, flag and closing state for the app', async () => {
  const db = await world()
  const open = listLoops(db)
  assert.deepEqual(
    open.map((loop) => loop.id),
    [1]
  )
  const quote = open[0]!
  assert.equal(quote.direction, 'i_owe')
  assert.equal(quote.counterparty, 'Priya Shah')
  assert.equal(quote.evidenceQuote, 'Could you send me the revised quote by Friday?')
  assert.equal(quote.deadline, '2026-03-06')
  assert.equal(quote.flagged, true)
  assert.equal(quote.sourceSubject, 'Quote')

  const closed = listLoops(db, { includeResolved: true }).find((loop) => loop.id === 2)!
  assert.equal(closed.status, 'closed')
  assert.equal(closed.closedHow, 'auto')
  assert.equal(closed.closingQuote, 'They approved 40k.')

  assert.deepEqual(
    loopDetail(db, 2).history.map((event) => event.type),
    ['create', 'close']
  )
  assert.throws(() => loopDetail(db, 99), /No loop L99/)
})

test('corrections and hand-added loops flow through to counts, people and the report', async () => {
  const db = await world()
  assert.deepEqual(openCounts(db, 0), { i_owe: 1, owed_to_me: 0, toDecide: 1 })

  correct(db, 1, 'wrong')
  correct(db, 2, 'reopen')
  assert.throws(() => correct(db, 1, 'bogus' as never), /Unknown correction/)
  const added = addLoop(db, {
    direction: 'owed_to_me',
    person: 'Priya',
    action: 'Priya sends the PO',
    deadline: null
  })
  assert.throws(
    () => addLoop(db, { direction: 'i_owe', person: ' ', action: 'x', deadline: null }),
    /required/
  )
  assert.throws(
    () => addLoop(db, { direction: 'i_owe', person: 'Priya', action: 'x', deadline: 'soon' }),
    /deadline/
  )

  const open = listLoops(db)
  assert.deepEqual(open.map((loop) => loop.id).sort(), [2, added])
  assert.equal(open.find((loop) => loop.id === added)!.origin, 'manual')
  assert.deepEqual(openCounts(db, 0), { i_owe: 0, owed_to_me: 2, toDecide: 1 })

  const [priya] = listPeople(db)
  assert.equal(priya!.name, 'Priya Shah')
  assert.equal(priya!.openOwedToMe, 2)
  assert.equal(priya!.openIOwe, 0)
  assert.deepEqual(
    listLoops(db, { includeResolved: true, personId: priya!.id }).map((loop) => loop.id),
    listLoops(db, { includeResolved: true }).map((loop) => loop.id)
  )

  const summary = report(db, 36500)
  assert.equal(summary.extractedLoops, 2)
  assert.equal(summary.markedWrong, 1)
  assert.equal(summary.precision, 0.5)
  assert.equal(summary.missedAddedByHand, 1)
  assert.equal(summary.autoClosesReopened, 1)
})

test('the decide queue hides auto-filed mail, records a decision once and drops it', async () => {
  const db = await world()
  const queue = listSuggestions(db, { sinceMs: 0, autoFiled: false }, 1000)
  assert.equal(queue.length, 1)
  assert.equal(queue[0]!.decision, 'reply')
  assert.equal(queue[0]!.evidenceVerified, true)
  assert.deepEqual(
    queue[0]!.loops.map((loop) => ({ ...loop })),
    [{ id: 1, type: 'create', action: 'Send Priya the revised quote' }]
  )

  const filed = listSuggestions(db, { sinceMs: 0, autoFiled: true })
  assert.equal(filed.length, 1)
  assert.equal(filed[0]!.bucket, 'receipts')

  assert.throws(() => recordDecision(db, queue[0]!.id, 'archive'), /Unknown decision/)
  assert.throws(() => recordDecision(db, 999, 'reply'), /No suggestion/)
  recordDecision(db, queue[0]!.id, 'wait', 5000)
  assert.equal(listSuggestions(db, { sinceMs: 0, autoFiled: false }).length, 0)
  const summary = report(db, 36500)
  assert.equal(summary.suggestionsDecided, 1)
  assert.equal(summary.suggestionsAccepted, 0)
})
