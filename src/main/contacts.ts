import type { people_v1 } from 'googleapis'
import { getMailSession, getPeopleClient, type PeopleClient } from './auth'
import { rankContactSuggestions, type ContactSuggestion } from '../shared/contacts'
import { withQuotaRetry } from './mail/resilience'

const READ_MASK = 'names,emailAddresses'
const WARMUP_SETTLE_MS = 5000
const warnedContactErrors = new Set<string>()
let warmups:
  | {
      session: symbol
      promises: Partial<Record<ContactSuggestion['source'], Promise<void>>>
    }
  | undefined

function personSuggestions(
  response: people_v1.Schema$SearchResponse,
  source: ContactSuggestion['source']
): ContactSuggestion[] {
  return (response.results ?? []).flatMap(({ person }) => {
    if (!person) return []
    const name = person.names?.find((entry) => entry.displayName)?.displayName ?? ''
    return (person.emailAddresses ?? []).flatMap(({ value }) => {
      const email = value?.trim()
      return email ? [{ name, email, source }] : []
    })
  })
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function warnOnce(label: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  const key = `${label}:${message}`
  if (warnedContactErrors.has(key)) return
  warnedContactErrors.add(key)
  console.warn(`${label}:`, error)
}

function searchPeopleRequest(
  people: PeopleClient,
  query: string,
  source: ContactSuggestion['source'],
  pageSize: number
): Promise<{ data: people_v1.Schema$SearchResponse }> {
  if (source === 'contacts') {
    return people.people.searchContacts({ query, readMask: READ_MASK, pageSize })
  }
  return people.otherContacts.search({ query, readMask: READ_MASK, pageSize })
}

function warmPeople(people: PeopleClient, source: ContactSuggestion['source']): Promise<void> {
  const session = getMailSession()
  if (!warmups || warmups.session !== session) warmups = { session, promises: {} }
  const existing = warmups.promises[source]
  if (existing) return existing
  const promise = withQuotaRetry(() => searchPeopleRequest(people, '', source, 1), undefined, {
    method: 'people.search',
    cost: 1,
    site: 'warmContactSearch'
  })
    .then(() => sleep(WARMUP_SETTLE_MS))
    .catch((error) => {
      if (warmups?.session === session && warmups.promises[source] === promise) {
        delete warmups.promises[source]
      }
      throw error
    })
  warmups.promises[source] = promise
  return promise
}

async function searchPeople(
  people: PeopleClient,
  query: string,
  source: ContactSuggestion['source']
): Promise<ContactSuggestion[]> {
  try {
    await warmPeople(people, source)
    const response = await withQuotaRetry(
      () => searchPeopleRequest(people, query, source, 10),
      undefined,
      { method: 'people.search', cost: 1, site: 'searchContacts' }
    )
    return personSuggestions(response.data, source)
  } catch (error) {
    warnOnce(`contact ${source} search failed`, error)
    return []
  }
}

export function warmContactSearch(): void {
  try {
    const people = getPeopleClient()
    for (const source of ['contacts', 'other'] as const) {
      warmPeople(people, source).catch((error) => {
        warnOnce(`contact ${source} warmup failed`, error)
      })
    }
  } catch {
    return
  }
}

export async function searchContacts(input: unknown): Promise<ContactSuggestion[]> {
  if (typeof input !== 'string') throw new Error('Contact search query is required')
  const query = input.trim().slice(0, 100)
  if (!query) return []
  const people = getPeopleClient()
  const [contacts, others] = await Promise.all([
    searchPeople(people, query, 'contacts'),
    searchPeople(people, query, 'other')
  ])
  return rankContactSuggestions([...contacts, ...others], query)
}
