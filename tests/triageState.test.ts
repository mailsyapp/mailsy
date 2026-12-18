import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classifyThread, WAITING_MS } from '../src/main/mail/triageState.ts'

const day = WAITING_MS / 30
const now = Date.UTC(2026, 11, 17)
const mail = (at: number, ...labelIds: string[]): { internalDate: string; labelIds: string[] } => ({
  internalDate: String(at),
  labelIds
})

test('first sync keeps unread Inbox, snoozes and recent unanswered sends out of Settled', () => {
  const cases = [
    [[mail(now - day, 'INBOX', 'UNREAD')], true, 'Open'],
    [[mail(now - day, 'INBOX')], false, 'Settled'],
    [[mail(now - 29 * day, 'SENT'), mail(now, 'DRAFT')], false, 'Waiting'],
    [[mail(now - 31 * day, 'SENT', 'INBOX')], false, 'Settled'],
    [[mail(now - 3 * day), mail(now - 4 * day, 'SENT')], false, 'Settled'],
    [[mail(now - day, 'parking', 'INBOX', 'UNREAD')], true, 'Snoozed'],
    [[mail(now - day, 'SNOOZED')], false, 'Snoozed']
  ] as const
  for (const [messages, initialUnread, group] of cases) {
    assert.equal(
      classifyThread([...messages], 'parking', now, initialUnread, undefined, now)?.group,
      group
    )
  }
})

test('an inbound reply reopens a settled conversation, even if the reply is already read', () => {
  const messages = [mail(now - day)]
  const move = { group: 'Settled', at: now } as const
  assert.equal(classifyThread(messages, null, now, false, move, now)?.group, 'Settled')
  messages.push(mail(now + 1, 'INBOX'))
  assert.equal(classifyThread(messages, null, now, false, move, now + 1)?.group, 'Open')
})

test('restoring Inbox in Gmail reopens a locally settled conversation without a new message', () => {
  const move = { group: 'Settled', at: now } as const
  const messages = [mail(now - day, 'SENT')]
  assert.deepEqual(classifyThread(messages, null, now, false, move, now), { group: 'Settled' })
  messages[0].labelIds.push('INBOX')
  assert.deepEqual(classifyThread(messages, null, now, false, move, now), {
    group: 'Open',
    reopened: true
  })
})

test('Waiting expires at 30 days and a manual settle hides a sent-only conversation immediately', () => {
  const sent = [mail(now + 1, 'SENT')]
  const expires = now + 1 + WAITING_MS
  assert.deepEqual(classifyThread(sent, null, now, false, undefined, expires - 1), {
    group: 'Waiting',
    waitingUntil: expires
  })
  assert.equal(classifyThread(sent, null, now, false, undefined, expires)?.group, 'Settled')
  const move = { group: 'Settled', at: now + 2 } as const
  assert.equal(classifyThread(sent, null, now, false, move, now + 2)?.group, 'Settled')
})

test('trashed and spam messages do not determine the latest reply or create triage rows', () => {
  const discarded = [mail(now, 'TRASH'), mail(now, 'SPAM')]
  assert.equal(classifyThread(discarded, null, now, false, undefined, now), null)
  assert.equal(
    classifyThread([mail(now - day, 'SENT'), ...discarded], null, now, false, undefined, now)
      ?.group,
    'Waiting'
  )
  assert.equal(
    classifyThread(
      [mail(now - day, 'INBOX'), mail(now, 'TRASH', 'SENT'), mail(now, 'SPAM', 'SENT')],
      null,
      now,
      false,
      undefined,
      now
    )?.group,
    'Settled'
  )
})
