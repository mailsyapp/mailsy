import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { formatContactSuggestion, type ContactSuggestion } from '../../../shared/contacts'
import { useContactSuggestions } from '../hooks/useContactSuggestions'
import { recipientSegmentAt, replaceRecipientSegment } from '../lib/recipientAutocomplete'

type RecipientAutocompleteInputProps = {
  id?: string
  label: string
  value: string
  onChange: (value: string) => void
  autoFocus?: boolean
}

export function RecipientAutocompleteInput({
  id,
  label,
  value,
  onChange,
  autoFocus
}: RecipientAutocompleteInputProps): React.JSX.Element {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const listboxId = `${inputId}-contact-suggestions`
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [focused, setFocused] = useState(false)
  const [caret, setCaret] = useState<number | null>(null)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [dismissedQuery, setDismissedQuery] = useState<string | null>(null)
  const position = Math.max(0, Math.min(caret ?? value.length, value.length))
  const segment = recipientSegmentAt(value, position)
  const suggestions = useContactSuggestions(segment.query, focused)
  const exactAddress = segment.query.toLowerCase()
  const visibleSuggestions = suggestions.filter(
    (suggestion) => suggestion.email.trim().toLowerCase() !== exactAddress
  )
  const open =
    focused &&
    dismissedQuery !== segment.query &&
    segment.query.trim() !== '' &&
    visibleSuggestions.length > 0
  const active =
    activeIndex !== null && activeIndex < visibleSuggestions.length
      ? visibleSuggestions[activeIndex]
      : undefined
  function choose(contact: ContactSuggestion): void {
    const replacement = replaceRecipientSegment(value, segment, formatContactSuggestion(contact))
    flushSync(() => {
      setCaret(replacement.caret)
      setActiveIndex(null)
      setDismissedQuery(null)
      onChange(replacement.value)
    })
    inputRef.current?.focus()
    inputRef.current?.setSelectionRange(replacement.caret, replacement.caret)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown' && open) {
      event.preventDefault()
      setActiveIndex((current) =>
        current === null ? 0 : (current + 1) % visibleSuggestions.length
      )
      return
    }
    if (event.key === 'ArrowUp' && open) {
      event.preventDefault()
      setActiveIndex((current) =>
        current === null
          ? visibleSuggestions.length - 1
          : (current - 1 + visibleSuggestions.length) % visibleSuggestions.length
      )
      return
    }
    if (event.key === 'Enter' && open && active) {
      event.preventDefault()
      choose(active)
      return
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setDismissedQuery(segment.query)
      setActiveIndex(null)
    }
  }

  return (
    <div className="recipientAutocomplete">
      <input
        id={inputId}
        ref={inputRef}
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && active ? `${listboxId}-${activeIndex}` : undefined}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(event) => {
          setCaret(event.target.selectionEnd ?? event.target.value.length)
          setActiveIndex(null)
          setDismissedQuery(null)
          onChange(event.target.value)
        }}
        onSelect={(event) => {
          setCaret(event.currentTarget.selectionEnd ?? event.currentTarget.value.length)
        }}
        onFocus={(event) => {
          setFocused(true)
          setCaret(event.currentTarget.selectionEnd ?? event.currentTarget.value.length)
        }}
        onBlur={() => {
          setFocused(false)
          setActiveIndex(null)
        }}
        onKeyDown={handleKeyDown}
      />
      {open && (
        <ul
          className="recipientSuggestions"
          id={listboxId}
          role="listbox"
          aria-label={`${label} contact suggestions`}
        >
          {visibleSuggestions.map((contact, index) => (
            <li
              id={`${listboxId}-${index}`}
              key={`${contact.source}:${contact.email.toLowerCase()}`}
              role="option"
              aria-selected={index === activeIndex}
              className={`recipientSuggestion${index === activeIndex ? ' active' : ''}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(contact)}
            >
              <span className="recipientSuggestion-name">{contact.name || contact.email}</span>
              {contact.name && <span className="recipientSuggestion-email">{contact.email}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
