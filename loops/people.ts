import { all } from './db.ts'
import type { Db } from './db.ts'

export interface PersonRollup {
  id: number
  name: string
  email: string
  openIOwe: number
  openOwedToMe: number
  closed: number
  lastContact: number | null
  typicalReplyMs: number | null
  replySamples: number
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

export function replyTimes(db: Db, email: string): number[] {
  const rows = all<{ thread_id: string; date_ms: number; is_from_me: number; from_email: string }>(
    db,
    `SELECT thread_id, date_ms, is_from_me, from_email FROM messages
     WHERE thread_id IN (SELECT thread_id FROM messages WHERE from_email = ? AND is_from_me = 0)
     ORDER BY thread_id, date_ms, id`,
    email
  )
  const times: number[] = []
  let waitingSince: number | null = null
  let thread = ''
  for (const row of rows) {
    if (row.thread_id !== thread) {
      thread = row.thread_id
      waitingSince = null
    }
    if (!row.is_from_me && row.from_email === email) {
      if (waitingSince === null) waitingSince = row.date_ms
    } else if (row.is_from_me && waitingSince !== null) {
      times.push(row.date_ms - waitingSince)
      waitingSince = null
    }
  }
  return times
}

export function findPeople(db: Db, query: string): { id: number; name: string; email: string }[] {
  const like = `%${query.toLowerCase()}%`
  return all(
    db,
    `SELECT id, name, email FROM people WHERE lower(name) LIKE ? OR lower(email) LIKE ?
     ORDER BY (lower(name) = ?) DESC, name LIMIT 20`,
    like,
    like,
    query.toLowerCase()
  )
}

export function rollupPerson(
  db: Db,
  person: { id: number; name: string; email: string }
): PersonRollup {
  const counts = all<{ direction: string; status: string; total: number }>(
    db,
    `SELECT direction, status, COUNT(*) AS total FROM loops WHERE person_id = ?
       AND id NOT IN (SELECT loop_id FROM corrections WHERE kind IN ('wrong', 'not-a-loop'))
     GROUP BY direction, status`,
    person.id
  )
  const count = (direction: string | null, status: string): number =>
    counts
      .filter((row) => row.status === status && (direction === null || row.direction === direction))
      .reduce((total, row) => total + row.total, 0)
  const last = all<{ last: number | null }>(
    db,
    `SELECT MAX(date_ms) AS last FROM messages
     WHERE from_email = ? OR to_json LIKE ? OR cc_json LIKE ?`,
    person.email,
    `%"${person.email}"%`,
    `%"${person.email}"%`
  )[0]
  const times = replyTimes(db, person.email)
  return {
    id: person.id,
    name: person.name,
    email: person.email,
    openIOwe: count('i_owe', 'open'),
    openOwedToMe: count('owed_to_me', 'open'),
    closed: count(null, 'closed'),
    lastContact: last?.last ?? null,
    typicalReplyMs: median(times),
    replySamples: times.length
  }
}
