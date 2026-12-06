import fs from 'node:fs'
import path from 'node:path'
import type { gmail_v1 } from 'googleapis'
import { all, openDb } from './db.ts'
import type { LoopRow, MessageRow } from './db.ts'
import { extractMessage } from './extract.ts'
import type { Outcome } from './extract.ts'
import type { LlmProvider } from './llm/provider.ts'
import { normalizeMessage } from './normalize.ts'
import type { Me } from './render.ts'
import { storeMessage } from './sync.ts'
import { suggestForMessage } from './triage.ts'

export const FIXTURES_DIR = path.join(import.meta.dirname, 'fixtures')
export const RECORDINGS_FILE = path.join(FIXTURES_DIR, 'recorded-outputs.json')

interface FixtureMessage {
  from: string
  to: string[]
  cc?: string[]
  date: string
  subject: string
  body: string
  attachments?: string[]
  headers?: Record<string, string>
  thread?: string
}

interface ExpectedLoop {
  direction: 'i_owe' | 'owed_to_me'
  who: string
  match: string[]
  status: 'open' | 'closed' | 'dropped' | 'resolved'
  // A list means any of these days is an acceptable reading of the stated deadline.
  deadline: string | string[] | null
}

export interface FixtureThread {
  id: string
  category: string
  note?: string
  messages: FixtureMessage[]
  expect: { loops: ExpectedLoop[]; triage?: string[] }
}

export interface Fixtures {
  me: { name: string; email: string }
  threads: FixtureThread[]
}

export function loadFixtures(): Fixtures {
  return JSON.parse(fs.readFileSync(path.join(FIXTURES_DIR, 'threads.json'), 'utf8')) as Fixtures
}

function toGmailMessage(
  fixture: FixtureThread,
  message: FixtureMessage,
  index: number,
  me: Fixtures['me']
): gmail_v1.Schema$Message {
  const address = (value: string): string => (value === 'me' ? `${me.name} <${me.email}>` : value)
  const headers = [
    { name: 'From', value: address(message.from) },
    { name: 'To', value: message.to.map(address).join(', ') },
    { name: 'Cc', value: (message.cc ?? []).map(address).join(', ') },
    { name: 'Subject', value: message.subject },
    { name: 'Date', value: new Date(message.date).toUTCString() },
    ...Object.entries(message.headers ?? {}).map(([name, value]) => ({ name, value }))
  ]
  const encode = (value: string): string => Buffer.from(value, 'utf8').toString('base64url')
  return {
    id: `${fixture.id}-${index + 1}`,
    threadId: `${fixture.id}-${message.thread ?? 't'}`,
    internalDate: String(Date.parse(message.date)),
    labelIds: message.from === 'me' ? ['SENT'] : ['INBOX'],
    payload: {
      mimeType: 'multipart/mixed',
      headers,
      parts: [
        { mimeType: 'text/plain', body: { data: encode(message.body) } },
        ...(message.attachments ?? []).map((filename, part) => ({
          mimeType: 'application/octet-stream',
          filename,
          body: { attachmentId: `att-${part}`, size: 1024 }
        }))
      ]
    }
  }
}

export interface ThreadScore {
  id: string
  category: string
  loops: LoopRow[]
  outcomes: Outcome[]
  matched: number
  expected: number
  falsePositives: string[]
  missed: string[]
  wrongStatus: string[]
  wrongDeadline: string[]
  triage: { expected: string[]; got: string; reason: string; ok: boolean } | null
}

function matches(expected: ExpectedLoop, loop: LoopRow, email: string): boolean {
  if (loop.direction !== expected.direction) return false
  if (!`${email} ${loop.counterparty}`.toLowerCase().includes(expected.who)) return false
  const haystack = `${loop.action} ${loop.evidence_quote}`.toLowerCase()
  return expected.match.some((word) => haystack.includes(word))
}

export async function runThread(
  fixture: FixtureThread,
  fixtures: Fixtures,
  llm: LlmProvider,
  options: { triage: boolean }
): Promise<ThreadScore> {
  const db = openDb(':memory:')
  const me: Me = { name: fixtures.me.name, email: fixtures.me.email, timeZone: 'UTC' }
  db.prepare('INSERT INTO sync_state (id, account_email, my_name) VALUES (1, ?, ?)').run(
    me.email,
    me.name
  )
  fixture.messages.forEach((message, index) => {
    storeMessage(
      db,
      normalizeMessage(toGmailMessage(fixture, message, index, fixtures.me)),
      me.email
    )
  })
  const stored = all<MessageRow>(db, 'SELECT * FROM messages ORDER BY date_ms, id')
  const outcomes: Outcome[] = []
  for (const message of stored) {
    outcomes.push(...(await extractMessage(db, llm, message.id, me)).outcomes)
  }
  const loops = all<LoopRow & { email: string | null }>(
    db,
    'SELECT loops.*, people.email AS email FROM loops LEFT JOIN people ON people.id = loops.person_id ORDER BY loops.id'
  )
  const score: ThreadScore = {
    id: fixture.id,
    category: fixture.category,
    loops,
    outcomes,
    matched: 0,
    expected: fixture.expect.loops.length,
    falsePositives: [],
    missed: [],
    wrongStatus: [],
    wrongDeadline: [],
    triage: null
  }
  const unused = new Set(loops.map((loop) => loop.id))
  for (const expected of fixture.expect.loops) {
    const found = loops.find(
      (loop) => unused.has(loop.id) && matches(expected, loop, loop.email ?? '')
    )
    if (!found) {
      score.missed.push(`${expected.direction} ${expected.who} [${expected.match.join('|')}]`)
      continue
    }
    unused.delete(found.id)
    score.matched++
    const statusOk =
      expected.status === 'resolved' ? found.status !== 'open' : found.status === expected.status
    if (!statusOk)
      score.wrongStatus.push(`"${found.action}" is ${found.status}, expected ${expected.status}`)
    const deadlineChecked = expected.status !== 'resolved'
    const accepted = Array.isArray(expected.deadline) ? expected.deadline : [expected.deadline]
    if (deadlineChecked && !accepted.includes(found.deadline)) {
      score.wrongDeadline.push(
        `"${found.action}" has deadline ${found.deadline ?? 'none'}, expected ${accepted.map((day) => day ?? 'none').join(' or ')}`
      )
    }
  }
  for (const loop of loops) {
    if (unused.has(loop.id))
      score.falsePositives.push(`${loop.direction}: ${loop.action} ("${loop.evidence_quote}")`)
  }
  const lastInbound = [...stored].reverse().find((message) => !message.is_from_me)
  if (options.triage && fixture.expect.triage && lastInbound === stored[stored.length - 1]) {
    const suggestion = await suggestForMessage(db, llm, lastInbound!.id, me)
    if (suggestion) {
      score.triage = {
        expected: fixture.expect.triage,
        got: suggestion.decision,
        reason: suggestion.reason,
        ok:
          fixture.expect.triage.includes(suggestion.decision) && suggestion.evidence_verified === 1
      }
    }
  }
  db.close()
  return score
}

export interface EvalSummary {
  threads: ThreadScore[]
  extracted: number
  correct: number
  expected: number
  precision: number
  recall: number
  wrongStatus: number
  wrongDeadline: number
  triageTotal: number
  triageCorrect: number
}

export async function runFixtures(
  llm: LlmProvider,
  options: { triage?: boolean; only?: string } = {}
): Promise<EvalSummary> {
  const fixtures = loadFixtures()
  const threads: ThreadScore[] = []
  for (const fixture of fixtures.threads) {
    if (options.only && !fixture.id.includes(options.only)) continue
    threads.push(await runThread(fixture, fixtures, llm, { triage: options.triage ?? true }))
  }
  const sum = (pick: (score: ThreadScore) => number): number =>
    threads.reduce((total, score) => total + pick(score), 0)
  const extracted = sum((score) => score.loops.length)
  const correct = sum((score) => score.matched)
  const expected = sum((score) => score.expected)
  return {
    threads,
    extracted,
    correct,
    expected,
    precision: extracted === 0 ? 1 : correct / extracted,
    recall: expected === 0 ? 1 : correct / expected,
    wrongStatus: sum((score) => score.wrongStatus.length),
    wrongDeadline: sum((score) => score.wrongDeadline.length),
    triageTotal: sum((score) => (score.triage ? 1 : 0)),
    triageCorrect: sum((score) => (score.triage?.ok ? 1 : 0))
  }
}

export function formatEval(summary: EvalSummary): string {
  const lines: string[] = []
  for (const score of summary.threads) {
    const problems = [
      ...score.falsePositives.map((item) => `    wrong loop: ${item}`),
      ...score.missed.map((item) => `    missed: ${item}`),
      ...score.wrongStatus.map((item) => `    status: ${item}`),
      ...score.wrongDeadline.map((item) => `    deadline: ${item}`),
      ...(score.triage && !score.triage.ok
        ? [
            `    triage: got ${score.triage.got}, expected ${score.triage.expected.join(' or ')} (${score.triage.reason})`
          ]
        : [])
    ]
    lines.push(
      `${problems.length === 0 ? 'ok  ' : 'FAIL'} ${score.id} [${score.category}]`,
      ...problems
    )
  }
  const percent = (value: number): string => `${(value * 100).toFixed(1)}%`
  lines.push(
    '',
    `Threads:        ${summary.threads.length}`,
    `Loop precision: ${percent(summary.precision)} (${summary.correct} of ${summary.extracted} extracted loops are expected ones)`,
    `Loop recall:    ${percent(summary.recall)} (${summary.correct} of ${summary.expected} expected loops found)`,
    `Wrong status:   ${summary.wrongStatus}`,
    `Wrong deadline: ${summary.wrongDeadline}`,
    `Triage:         ${summary.triageCorrect} of ${summary.triageTotal} suggestions match the label`
  )
  return lines.join('\n')
}
