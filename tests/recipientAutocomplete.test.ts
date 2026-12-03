import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  formatContactSuggestion,
  rankContactSuggestions,
  type ContactSuggestion
} from '../src/shared/contacts.ts'
import {
  recipientSegmentAt,
  replaceRecipientSegment
} from '../src/renderer/src/lib/recipientAutocomplete.ts'

test('recipient segment uses the recipient at the caret, not the whole field', () => {
  const value = 'manual@example.com, gr'
  assert.deepEqual(recipientSegmentAt(value, value.length), {
    start: 20,
    end: value.length,
    query: 'gr'
  })
  assert.equal(recipientSegmentAt(value, 6).query, 'manual')
})

test('commas inside quoted names and angle brackets do not split recipients', () => {
  const value = '"Lovelace, Ada" <ada@example.com>, gr'
  const segment = recipientSegmentAt(value, value.length)
  assert.equal(segment.query, 'gr')
  assert.equal(segment.start, 35)
})

test('replacing a segment preserves earlier recipients and prepares the next one', () => {
  const value = 'manual@example.com, gr'
  const segment = recipientSegmentAt(value, value.length)
  const replacement = replaceRecipientSegment(value, segment, 'Grace Hopper <grace@example.com>')
  assert.equal(replacement.value, 'manual@example.com, Grace Hopper <grace@example.com>, ')
  assert.equal(replacement.caret, replacement.value.length)
})

test('replacing a middle segment keeps the following recipients', () => {
  const value = 'ada@example.com, gr, ben@example.com'
  const caret = 'ada@example.com, gr'.length
  const segment = recipientSegmentAt(value, caret)
  const replacement = replaceRecipientSegment(value, segment, 'Grace Hopper <grace@example.com>')
  assert.equal(
    replacement.value,
    'ada@example.com, Grace Hopper <grace@example.com>, ben@example.com'
  )
})

test('contact formatting quotes separator characters without hiding the address', () => {
  assert.equal(
    formatContactSuggestion({ name: 'Ada Lovelace', email: 'ada@example.com', source: 'contacts' }),
    'Ada Lovelace <ada@example.com>'
  )
  assert.equal(
    formatContactSuggestion({
      name: 'Lovelace, Ada',
      email: 'ada@example.com',
      source: 'contacts'
    }),
    '"Lovelace, Ada" <ada@example.com>'
  )
  assert.equal(
    formatContactSuggestion({
      name: 'J. Robert Oppenheimer',
      email: 'robert@example.com',
      source: 'contacts'
    }),
    '"J. Robert Oppenheimer" <robert@example.com>'
  )
})

test('ranking prefers precise contact matches and dedupes by address', () => {
  const contacts: ContactSuggestion[] = [
    { name: 'Adam Correspondent', email: 'adam@example.com', source: 'other' },
    { name: 'Ada Lovelace', email: 'ada@example.com', source: 'contacts' },
    { name: 'Ada Duplicate', email: 'ada@example.com', source: 'other' }
  ]
  assert.deepEqual(
    rankContactSuggestions(contacts, 'ada').map(({ email }) => email),
    ['ada@example.com', 'adam@example.com']
  )
  assert.equal(rankContactSuggestions(contacts, 'ada')[0].name, 'Ada Lovelace')
})
