import type { people_v1 } from 'googleapis'
import { getMailSession, getPeopleClient, type PeopleClient } from './auth'
import { rankContactSuggestions, type ContactSuggestion } from '../shared/contacts'
import { withQuotaRetry } from './mail/resilience'

const READ_MASK = 'names,emailAddresses'
const warnedContactErrors = new Set<string>()
let warmup: { session: symbol; promise: Promise<void> } | undefined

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

function warnOnce(label: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  const key = `${label}:${message}`
  if (warnedContactErrors.has(key)) return
  warnedContactErrors.add(key)
  console.warn(`${label}:`, error)
}

function warmPeople(people: PeopleClient): Promise<void> {
  const session = getMailSession()
  if (!warmup || warmup.session !== session) {
    const promise = Promise.all([
      withQuotaRetry(() =>
        people.people.searchContacts({ query: '', readMask: READ_MASK, pageSize: 1 })
      ),
      withQuotaRetry(() =>
        people.otherContacts.search({ query: '', readMask: READ_MASK, pageSize: 1 })
      )
    ])
      .then(() => undefined)
      .catch((error) => {
        if (warmup?.promise === promise) warmup = undefined
        throw error
      })
    warmup = { session, promise }
  }
  return warmup.promise
}

async function searchPeople(
  people: PeopleClient,
  query: string,
  source: ContactSuggestion['source']
): Promise<ContactSuggestion[]> {
  try {
    const response =
      source === 'contacts'
        ? await withQuotaRetry(() =>
            people.people.searchContacts({ query, readMask: READ_MASK, pageSize: 10 })
          )
        : await withQuotaRetry(() =>
            people.otherContacts.search({ query, readMask: READ_MASK, pageSize: 10 })
          )
    return personSuggestions(response.data, source)
  } catch (error) {
    warnOnce(`contact ${source} search failed`, error)
    return []
  }
}

export async function searchContacts(input: unknown): Promise<ContactSuggestion[]> {
  if (typeof input !== 'string') throw new Error('Contact search query is required')
  const query = input.trim().slice(0, 100)
  if (!query) return []
  const people = getPeopleClient()
  try {
    await warmPeople(people)
  } catch (error) {
    warnOnce('contact search warmup failed', error)
    return []
  }
  const [contacts, others] = await Promise.all([
    searchPeople(people, query, 'contacts'),
    searchPeople(people, query, 'other')
  ])
  return rankContactSuggestions([...contacts, ...others], query)
}
