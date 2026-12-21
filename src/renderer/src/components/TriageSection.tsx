import { useId, useState, type ReactNode } from 'react'
import { AlarmClock, Check, ChevronDown, Circle, Send } from 'lucide-react'
import { useReaction } from '../hooks/useReaction'

const GROUPS = {
  Open: { Icon: Circle, empty: 'No open conversations' },
  Waiting: { Icon: Send, empty: 'No conversations waiting for a reply' },
  Snoozed: { Icon: AlarmClock, empty: 'No snoozed conversations' },
  Settled: { Icon: Check, empty: 'No settled conversations' }
}

export function TriageSection({
  name,
  count,
  partial,
  children,
  more,
  loading,
  loadingMore,
  onExpand
}: {
  name: keyof typeof GROUPS
  count: number
  partial: boolean
  children: ReactNode
  more?: () => void
  loading?: boolean
  loadingMore?: boolean
  onExpand?: () => void
}): React.JSX.Element {
  const id = useId()
  const [expanded, setExpanded] = useState(() => {
    if (name !== 'Settled') return true
    try {
      return localStorage.getItem('mailsy.settled-expanded') === 'true'
    } catch {
      return false
    }
  })
  useReaction([expanded], () => {
    if (expanded) onExpand?.()
  })
  const { Icon, empty } = GROUPS[name]
  return (
    <section className="triage-section" aria-label={name}>
      <h2>
        <button
          type="button"
          className="triage-section-toggle"
          aria-label={`Toggle ${name}`}
          aria-expanded={expanded}
          aria-controls={id}
          aria-describedby={`${id}-count`}
          data-tooltip={`${expanded ? 'Collapse' : 'Expand'} ${name}`}
          onClick={() => {
            setExpanded(!expanded)
            if (name === 'Settled') {
              try {
                localStorage.setItem('mailsy.settled-expanded', String(!expanded))
              } catch {
                return
              }
            }
          }}
        >
          <ChevronDown size={12} className="triage-chevron" aria-hidden="true" />
          <Icon size={15} aria-hidden="true" />
          <span>{name}</span>
          <small id={`${id}-count`} aria-hidden="true">
            {count}
            {partial ? '+' : ''}
          </small>
        </button>
      </h2>
      <div id={id} hidden={!expanded}>
        {expanded && (
          <>
            {count > 0 ? <ul className="emails">{children}</ul> : !loading && <p>{empty}</p>}
            {loading && <p role="status">{loadingMore ? 'Loading more...' : 'Loading…'}</p>}
            {more && !loading && (
              <button type="button" className="triage-more" onClick={more}>
                {name === 'Open' ? 'Load more' : `Load more ${name.toLowerCase()}`}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
