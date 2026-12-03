export interface ContactSuggestion {
  name: string
  email: string
  source: 'contacts' | 'other'
}

function normalized(value: string): string {
  return value.trim().toLowerCase()
}

function suggestionScore({ name, email, source }: ContactSuggestion, query: string): number {
  const contactName = normalized(name)
  const address = normalized(email)
  let score = 6
  if (address === query) score = 0
  else if (contactName === query) score = 1
  else if (address.startsWith(query)) score = 2
  else if (contactName.startsWith(query)) score = 3
  else if (contactName.split(/\s+/).some((part) => part.startsWith(query))) score = 4
  else if (address.includes(query) || contactName.includes(query)) score = 5
  return score + (source === 'other' ? 0.5 : 0)
}

export function rankContactSuggestions(
  suggestions: ContactSuggestion[],
  query: string,
  limit = 8
): ContactSuggestion[] {
  const search = normalized(query)
  if (!search) return []
  const unique = new Map<string, ContactSuggestion>()
  for (const suggestion of suggestions) {
    const email = normalized(suggestion.email)
    if (!email || unique.has(email)) continue
    unique.set(email, {
      ...suggestion,
      email: suggestion.email.trim(),
      name: suggestion.name.trim()
    })
  }
  return [...unique.values()]
    .map((suggestion, index) => ({ suggestion, index, score: suggestionScore(suggestion, search) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, limit)
    .map(({ suggestion }) => suggestion)
}

export function formatContactSuggestion({ name, email }: ContactSuggestion): string {
  const address = email.replace(/[\s<>]/g, '')
  const display = name
    .replace(/[\r\n<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!display) return address
  const escaped = display.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  const phrase = display
    .split(/\s+/)
    .every((word) => /^[\p{L}\p{N}!#$%&'*+/=?^_`{|}~-]+$/u.test(word))
  return phrase ? `${display} <${address}>` : `"${escaped}" <${address}>`
}
