import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addManualLoop, correctLoop, getLoop } from '../corrections.ts'
import { all } from '../db.ts'
import type { SuggestionRow } from '../db.ts'
import { extractMessage } from '../extract.ts'
import { findPeople, replyTimes, rollupPerson } from '../people.ts'
import { buildReport } from '../report.ts'
import { suggestForMessage } from '../triage.ts'
import { ME, PRIYA, SAM, scriptedLlm, seededDb } from './helpers.ts'
import type { Mail } from './helpers.ts'

const HOUR = 3600000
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
  {
    id: 'm3',
    from: PRIYA,
    date: '2026-03-03T09:00:00Z',
    body: 'They approved 40k. Can you also share the timeline?'
  },
  {
    id: 'm4',
    from: SAM,
    date: '2026-03-03T15:00:00Z',
    body: 'The revised quote is attached.',
    attachments: ['q.pdf']
  },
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
const SCRIPT = {
  'revised quote by Friday': {
    operations: [
      op({
        op: 'create',
        direction: 'i_owe',
        action: 'Send Priya the revised quote',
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
    operations: [
      op({ op: 'close', loop_id: 'L2', evidence_quote: 'They approved 40k.' }),
      op({
        op: 'create',
        direction: 'i_owe',
        action: 'Share the timeline with Priya',
        evidence_quote: 'Can you also share the timeline?'
      })
    ]
  },
  'quote is attached': {
    operations: [
      op({ op: 'close', loop_id: 'L1', evidence_quote: 'The revised quote is attached.' })
    ]
  }
}

async function world(): Promise<ReturnType<typeof seededDb>> {
  const db = seededDb(MAILS)
  const llm = scriptedLlm(SCRIPT)
  for (const mail of MAILS) await extractMessage(db, llm, mail.id, ME)
  return db
}

test('people roll up open and closed loops, last contact and my reply time', async () => {
  const db = await world()
  const [person] = findPeople(db, 'priya')
  const rollup = rollupPerson(db, person!)
  assert.equal(rollup.openIOwe, 1)
  assert.equal(rollup.openOwedToMe, 0)
  assert.equal(rollup.closed, 2)
  assert.equal(rollup.lastContact, Date.parse('2026-03-03T15:00:00Z'))
  assert.deepEqual(replyTimes(db, 'priya@northwind.io'), [2 * HOUR, 6 * HOUR])
  assert.equal(rollup.typicalReplyMs, 4 * HOUR)
})

test('obvious bulk mail is auto-filed into a bucket with the reason recorded', async () => {
  const db = await world()
  const llm = scriptedLlm({})
  const suggestion = await suggestForMessage(db, llm, 'n1', ME)
  assert.equal(llm.requests.length, 0)
  assert.equal(suggestion!.decision, 'file')
  assert.equal(suggestion!.bucket, 'receipts')
  assert.equal(suggestion!.auto_filed, 1)
  assert.match(suggestion!.reason, /receipts/)
})

test('a triage suggestion carries a reason and a verified quote, and is created once', async () => {
  const db = await world()
  const llm = scriptedLlm({
    'They approved 40k': {
      decision: 'reply',
      reason: 'Priya asks for the timeline.',
      evidence_quote: 'Can you also share the timeline?',
      bucket: null
    }
  })
  const first = await suggestForMessage(db, llm, 'm3', ME)
  await suggestForMessage(db, llm, 'm3', ME)
  assert.equal(llm.requests.length, 1)
  assert.equal(first!.decision, 'reply')
  assert.equal(first!.evidence_verified, 1)
  assert.equal(await suggestForMessage(db, llm, 'm2', ME), null)
})

test('a triage quote that is not in the email is marked unverified', async () => {
  const db = await world()
  const llm = scriptedLlm({
    'They approved 40k': {
      decision: 'reply',
      reason: 'x',
      evidence_quote: 'Please reply urgently today',
      bucket: null
    }
  })
  const suggestion = await suggestForMessage(db, llm, 'm3', ME)
  assert.equal(suggestion!.evidence_verified, 0)
})

test('corrections are recorded once and the report counts them', async () => {
  const db = await world()
  const now = Date.parse('2026-03-04T12:00:00Z')
  assert.match(correctLoop(db, getLoop(db, 'L3'), 'not-a-loop', now), /dropped/)
  assert.match(correctLoop(db, getLoop(db, '3'), 'not-a-loop', now), /already/)
  assert.throws(() => getLoop(db, 'L99'), /No loop/)
  const added = addManualLoop(
    db,
    {
      direction: 'owed_to_me',
      person: null,
      counterparty: 'Lee',
      action: 'Lee sends the invoice',
      deadline: null,
      messageId: null
    },
    now
  )
  correctLoop(db, getLoop(db, String(added)), 'closed', now)
  const llm = scriptedLlm({
    'They approved 40k': {
      decision: 'reply',
      reason: 'x',
      evidence_quote: 'Can you also share the timeline?',
      bucket: null
    },
    'revised quote by Friday': {
      decision: 'wait',
      reason: 'x',
      evidence_quote: 'Could you send me the revised quote by Friday?',
      bucket: null
    }
  })
  for (const id of ['m1', 'm3', 'n1']) await suggestForMessage(db, llm, id, ME)
  const decide = db.prepare(
    'UPDATE suggestions SET my_decision = ?, decided_at = ? WHERE message_id = ?'
  )
  decide.run('reply', Date.parse('2026-03-02T10:00:00Z'), 'm1')
  decide.run('reply', Date.parse('2026-03-03T12:00:00Z'), 'm3')

  const report = buildReport(db, 7, now)
  assert.equal(report.extractedLoops, 3)
  assert.equal(report.markedNotALoop, 1)
  assert.equal(report.precision, 2 / 3)
  assert.equal(report.missedAddedByHand, 1)
  assert.equal(report.closedAuto, 2)
  assert.equal(report.closedManual, 1)
  assert.equal(report.suggestionsDecided, 2)
  assert.equal(report.suggestionsAccepted, 1)
  assert.equal(report.acceptance, 0.5)
  assert.equal(report.autoFiled, 1)
  assert.equal(report.medianEmailToDecisionMs, 2 * HOUR)
  assert.equal(all<SuggestionRow>(db, 'SELECT * FROM suggestions').length, 3)
})

test('reopening a wrongly auto-closed loop is counted against automatic closing', async () => {
  const db = await world()
  const now = Date.parse('2026-03-04T12:00:00Z')
  assert.match(correctLoop(db, getLoop(db, 'L1'), 'reopen', now), /reopened/)
  assert.equal(getLoop(db, 'L1').status, 'open')
  const report = buildReport(db, 7, now)
  assert.equal(report.autoClosesReopened, 1)
  assert.equal(report.closedAuto, 1)
})

test('a loop can be closed and reopened by hand more than once', async () => {
  const db = await world()
  for (let round = 0; round < 2; round++) {
    assert.match(correctLoop(db, getLoop(db, 'L3'), 'closed'), /closed by hand/)
    assert.match(correctLoop(db, getLoop(db, 'L3'), 'reopen'), /reopened/)
  }
  assert.equal(getLoop(db, 'L3').status, 'open')
  assert.match(correctLoop(db, getLoop(db, 'L3'), 'reopen'), /already open/)
})
