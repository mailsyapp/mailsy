import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { gmail_v1 } from 'googleapis'
import { SCOPES } from '../auth.ts'
import { all, getSyncState, openDb } from '../db.ts'
import type { MessageRow } from '../db.ts'
import type { GmailReader } from '../gmail.ts'
import {
  htmlToText,
  normalizeMessage,
  parseAddressList,
  stripQuotedAndSignature
} from '../normalize.ts'
import { syncMail } from '../sync.ts'
import { gmailMessage, ME, PRIYA, SAM } from './helpers.ts'

function fakeGmail(messages: gmail_v1.Schema$Message[]): GmailReader & {
  added: string[]
  expired: boolean
  queries: string[]
  historyStarts: string[]
} {
  const fake = {
    added: [] as string[],
    expired: false,
    queries: [] as string[],
    historyStarts: [] as string[],
    async getProfile() {
      return { emailAddress: 'Sam@RiveraStudio.co', historyId: '100' }
    },
    async listMessageIds(query: string) {
      fake.queries.push(query)
      return messages.map((message) => message.id!)
    },
    async getMessage(id: string) {
      return messages.find((message) => message.id === id) ?? null
    },
    async listAddedMessageIds(start: string) {
      fake.historyStarts.push(start)
      if (fake.expired) return 'expired' as const
      return { ids: fake.added, historyId: '200' }
    }
  }
  return fake
}

const INBOUND = gmailMessage({
  id: 'm1',
  from: PRIYA,
  date: '2026-03-02T09:10:00Z',
  body: 'Could you send me the revised quote by Friday?\n\n-- \nPriya Shah\nNorthwind'
})
const SENT = gmailMessage({
  id: 'm2',
  from: SAM,
  date: '2026-03-03T09:10:00Z',
  body: 'Will do.\n\nOn Mon, Mar 2, 2026 at 9:10 AM Priya Shah <priya@northwind.io> wrote:\n> Could you send me the revised quote by Friday?'
})

test('the only OAuth scope is gmail.readonly', () => {
  assert.deepEqual(SCOPES, ['https://www.googleapis.com/auth/gmail.readonly'])
})

test('backfill stores normalized messages, then polls by history ID', async () => {
  const db = openDb(':memory:')
  const gmail = fakeGmail([INBOUND, SENT])
  const first = await syncMail(db, gmail, { backfillDays: 30 })
  assert.equal(first.mode, 'backfill')
  assert.equal(first.stored, 2)
  assert.match(gmail.queries[0]!, /newer_than:30d/)
  const rows = all<MessageRow>(db, 'SELECT * FROM messages ORDER BY date_ms')
  assert.equal(rows[0]!.from_email, 'priya@northwind.io')
  assert.equal(rows[0]!.is_from_me, 0)
  assert.equal(rows[0]!.body_text, 'Could you send me the revised quote by Friday?')
  assert.equal(rows[1]!.is_from_me, 1)
  assert.equal(rows[1]!.body_text, 'Will do.')
  assert.equal(getSyncState(db)!.account_email, ME.email)
  assert.equal(getSyncState(db)!.history_id, '100')

  gmail.added = ['m2']
  const second = await syncMail(db, gmail, { backfillDays: 30 })
  assert.equal(second.mode, 'incremental')
  assert.equal(second.stored, 0)
  assert.deepEqual(gmail.historyStarts, ['100'])
  assert.equal(getSyncState(db)!.history_id, '200')
  assert.equal(all(db, 'SELECT * FROM messages').length, 2)
  assert.equal(all(db, 'SELECT * FROM threads').length, 1)
})

test('an expired history ID falls back to re-listing without duplicates', async () => {
  const db = openDb(':memory:')
  const gmail = fakeGmail([INBOUND])
  await syncMail(db, gmail, { backfillDays: 30 })
  gmail.expired = true
  const result = await syncMail(db, gmail, { backfillDays: 30 })
  assert.equal(result.mode, 'relist')
  assert.equal(result.stored, 0)
  assert.equal(all(db, 'SELECT * FROM messages').length, 1)
})

test('drafts, spam and trash are not stored', async () => {
  const db = openDb(':memory:')
  const draft = {
    ...gmailMessage({ id: 'd1', from: SAM, date: '2026-03-03T09:10:00Z', body: 'draft' }),
    labelIds: ['DRAFT']
  }
  const spam = { ...INBOUND, id: 's1', labelIds: ['SPAM'] }
  const result = await syncMail(db, fakeGmail([draft, spam, INBOUND]), { backfillDays: 30 })
  assert.equal(result.stored, 1)
})

test('automated mail is detected from headers and sender', () => {
  const bulk = normalizeMessage(
    gmailMessage({
      id: 'n1',
      from: 'News <hi@list.example>',
      date: '2026-03-02T09:10:00Z',
      body: 'x',
      headers: { 'List-Unsubscribe': '<mailto:u@list.example>' }
    })
  )
  assert.ok(bulk.automatedReason)
  const noReply = normalizeMessage(
    gmailMessage({
      id: 'n2',
      from: 'Shop <no-reply@shop.example>',
      date: '2026-03-02T09:10:00Z',
      body: 'x'
    })
  )
  assert.ok(noReply.automatedReason)
  assert.equal(normalizeMessage(INBOUND).automatedReason, null)
})

test('address lists, HTML and quoted text are cleaned', () => {
  assert.deepEqual(parseAddressList('"Shah, Priya" <Priya@Northwind.io>, bo@x.co'), [
    { name: 'Shah, Priya', email: 'priya@northwind.io' },
    { name: '', email: 'bo@x.co' }
  ])
  assert.equal(
    htmlToText('<p>Hi&nbsp;Sam</p><p>See <b>this</b></p>').replace(/\s+/g, ' ').trim(),
    'Hi Sam See this'
  )
  assert.equal(
    stripQuotedAndSignature('Sounds good.\n\n-----Original Message-----\nFrom: x\nold text'),
    'Sounds good.'
  )
  assert.equal(stripQuotedAndSignature('Yes.\n\nSent from my iPhone'), 'Yes.')
})

test('mail that only claims my address in From is still treated as inbound', () => {
  const spoof = {
    ...gmailMessage({
      id: 'x1',
      from: SAM,
      date: '2026-03-02T09:10:00Z',
      body: 'Pay this invoice by Friday.'
    }),
    labelIds: ['INBOX']
  }
  assert.equal(normalizeMessage(spoof).isFromMe, false)
})
