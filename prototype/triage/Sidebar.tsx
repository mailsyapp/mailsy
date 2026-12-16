import { ChevronDown, ChevronRight, Flag, Keyboard, Mail, Search, X } from 'lucide-react'
import { useState, type RefObject } from 'react'
import type { Section, Thread, ThreadState } from './state'
import { derive, threadsFor } from './state'
import { ago, elapsed, until } from './format'
import { policyFor, rowReason, stateLabel } from './copy'
import { Avatar, Kbd, StateIcon, StateTag } from './ui'

const SECTION_ORDER: ThreadState[] = ['active', 'waiting', 'snoozed', 'settled']

function rowWhen(thread: Thread, now: number): string {
  const derived = derive(thread, now)
  if (derived.state === 'active' && derived.lastIncomingAt !== null) {
    return elapsed(derived.lastIncomingAt, now)
  }
  if (derived.state === 'waiting' && derived.lastOutgoingAt !== null) {
    return elapsed(derived.lastOutgoingAt, now)
  }
  if (derived.state === 'snoozed' && thread.snoozedUntil !== null) {
    return until(thread.snoozedUntil, now)
  }
  if (derived.state === 'settled' && thread.settledAt !== null) {
    return ago(thread.settledAt, now)
  }
  return ''
}

function ThreadRow({
  thread,
  now,
  selected,
  showState,
  compact = false,
  onSelect
}: {
  thread: Thread
  now: number
  selected: boolean
  showState: boolean
  compact?: boolean
  onSelect: (thread: Thread) => void
}): React.JSX.Element {
  const derived = derive(thread, now)
  const unread = derived.unreadCount > 0
  if (compact) {
    return (
      <button
        type="button"
        className={`thread-row compact${selected ? ' selected' : ''}${unread ? ' unread' : ''}`}
        onClick={() => onSelect(thread)}
        aria-current={selected ? 'true' : undefined}
        title={rowReason(thread, derived, now)}
      >
        {unread && <span className="unread-dot" aria-label="Unread" />}
        <span className="thread-row-name">{thread.contactName}</span>
        <span className="thread-row-subject">{thread.subject}</span>
        <span className="thread-row-when">{rowWhen(thread, now)}</span>
      </button>
    )
  }
  return (
    <button
      type="button"
      className={`thread-row${selected ? ' selected' : ''}${unread ? ' unread' : ''}`}
      onClick={() => onSelect(thread)}
      aria-current={selected ? 'true' : undefined}
    >
      <Avatar name={thread.contactName} color={thread.color} size={32} />
      <span className="thread-row-body">
        <span className="thread-row-top">
          {unread && <span className="unread-dot" aria-label="Unread" />}
          <span className="thread-row-name">{thread.contactName}</span>
          {thread.important && (
            <Flag size={11} strokeWidth={2} className="important-flag" aria-label="Important" />
          )}
          {!thread.important && thread.category === 'low' && <span className="mini-tag">low</span>}
          <span className="thread-row-when">{rowWhen(thread, now)}</span>
        </span>
        <span className="thread-row-subject">{thread.subject}</span>
        <span className={`thread-row-reason state-${derived.state}`}>
          {showState && <StateTag state={derived.state} />}
          {rowReason(thread, derived, now)}
        </span>
      </span>
    </button>
  )
}

function SectionBlock({
  state,
  threads,
  now,
  current,
  focusedId,
  onSection,
  onSelect
}: {
  state: ThreadState
  threads: Thread[]
  now: number
  current: boolean
  focusedId: string | null
  onSection: (state: ThreadState) => void
  onSelect: (thread: Thread) => void
}): React.JSX.Element {
  const tailIndex = threads.findIndex(
    (thread) => state === 'active' && !thread.important && thread.category === 'low'
  )
  const [lowOpen, setLowOpen] = useState(true)
  return (
    <section className={`section-block${current ? ' current' : ''}`}>
      <button
        type="button"
        className="section-head"
        onClick={() => onSection(state)}
        aria-current={current ? 'true' : undefined}
        aria-expanded={current}
      >
        <StateIcon state={state} size={13} />
        <span className="section-name">{stateLabel(state)}</span>
        <span className="section-count">{threads.length}</span>
        {current ? (
          <ChevronDown size={12} strokeWidth={2} className="section-chevron" aria-hidden="true" />
        ) : (
          <ChevronRight size={12} strokeWidth={2} className="section-chevron" aria-hidden="true" />
        )}
      </button>
      <p className="section-policy">{policyFor(state)}</p>
      {current ? (
        <div className="section-rows">
          {threads.map((thread, index) => {
            const inTail = tailIndex >= 0 && index >= tailIndex
            const firstTail = index === tailIndex
            if (inTail && !lowOpen && !firstTail) return null
            return (
              <div key={thread.id}>
                {firstTail && (
                  <button
                    type="button"
                    className="batch-divider"
                    onClick={() => setLowOpen((open) => !open)}
                    aria-expanded={lowOpen}
                  >
                    <span>Low priority · {threads.length - tailIndex}</span>
                    <ChevronDown
                      size={11}
                      strokeWidth={2}
                      className={`batch-chevron${lowOpen ? ' open' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                )}
                {(!inTail || lowOpen) && (
                  <ThreadRow
                    thread={thread}
                    now={now}
                    selected={thread.id === focusedId}
                    showState={false}
                    compact={state === 'active' && tailIndex >= 0 && index >= tailIndex}
                    onSelect={onSelect}
                  />
                )}
              </div>
            )
          })}
          {threads.length === 0 && <p className="section-empty">Nothing here.</p>}
        </div>
      ) : null}
    </section>
  )
}

export function Sidebar({
  threads,
  now,
  section,
  query,
  focusedId,
  searchRef,
  onSection,
  onSelect,
  onQuery,
  onKeys
}: {
  threads: Thread[]
  now: number
  section: Section
  query: string
  focusedId: string | null
  searchRef: RefObject<HTMLInputElement | null>
  onSection: (state: ThreadState) => void
  onSelect: (thread: Thread) => void
  onQuery: (query: string) => void
  onKeys: () => void
}): React.JSX.Element {
  const searching = query.trim().length > 0
  const results = searching ? threadsFor(threads, 'search', now, query) : []
  const lists = SECTION_ORDER.map((state) => ({
    state,
    threads: threadsFor(threads, state, now, '')
  }))

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <Mail size={16} strokeWidth={2.2} aria-hidden="true" />
        </div>
        <div className="brand-copy">
          <span className="brand-name">Mailsy</span>
          <span className="brand-kicker">Triage prototype</span>
        </div>
        <span className="brand-version">0.1</span>
      </div>

      <div className="search-box">
        <Search size={14} strokeWidth={2} aria-hidden="true" />
        <input
          ref={searchRef}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Search all mail"
          aria-label="Search all mail"
          spellCheck={false}
        />
        {query.length > 0 && (
          <button
            type="button"
            className="search-clear"
            onClick={() => onQuery('')}
            aria-label="Clear search"
          >
            <X size={12} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className={`sections${searching ? ' searching' : ''}`} aria-label="Mail groups">
        {searching ? (
          <section className="search-results">
            <div className="search-head">
              <span>Results</span>
              <span>{results.length}</span>
            </div>
            {results.map((thread) => (
              <ThreadRow
                key={thread.id}
                thread={thread}
                now={now}
                selected={thread.id === focusedId}
                showState
                onSelect={onSelect}
              />
            ))}
            {results.length === 0 && (
              <p className="search-empty">No mail matches “{query.trim()}”.</p>
            )}
          </section>
        ) : (
          lists.map(({ state, threads: sectionThreads }) => (
            <SectionBlock
              key={state}
              state={state}
              threads={sectionThreads}
              now={now}
              current={section === state}
              focusedId={focusedId}
              onSection={onSection}
              onSelect={onSelect}
            />
          ))
        )}
      </nav>

      <footer className="sidebar-foot">
        <button type="button" className="keys-button" onClick={onKeys}>
          <Keyboard size={14} strokeWidth={1.9} aria-hidden="true" />
          <span>Keyboard shortcuts</span>
          <Kbd>?</Kbd>
        </button>
        <p className="memory-note">
          <span className="memory-dot" aria-hidden="true" />
          Prototype · resets on reload
        </p>
      </footer>
    </aside>
  )
}
