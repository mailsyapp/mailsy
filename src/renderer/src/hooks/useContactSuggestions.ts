import { useRef, useState } from 'react'
import type { ContactSuggestion } from '../../../shared/contacts'
import { useSettledValue } from './useSettledValue'

interface ContactSuggestionResult {
  query: string
  suggestions: ContactSuggestion[]
}

export function useContactSuggestions(query: string, enabled: boolean): ContactSuggestion[] {
  const [result, setResult] = useState<ContactSuggestionResult>({ query: '', suggestions: [] })
  const requestSequence = useRef(0)
  useSettledValue(query, 150, (settledQuery) => {
    const request = ++requestSequence.current
    const search = settledQuery.trim()
    if (!enabled || !search) {
      setResult({ query: settledQuery, suggestions: [] })
      return
    }
    window.api
      .searchContacts(search)
      .then((suggestions) => {
        if (requestSequence.current === request) setResult({ query: settledQuery, suggestions })
      })
      .catch(() => {
        if (requestSequence.current === request) setResult({ query: settledQuery, suggestions: [] })
      })
  })
  if (!enabled || !query.trim() || result.query !== query) return []
  return result.suggestions
}
