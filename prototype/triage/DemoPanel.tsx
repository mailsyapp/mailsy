import { useEffect, useRef } from 'react'
import { ArrowRight, CornerDownLeft, MailPlus, RotateCcw, Smartphone, X } from 'lucide-react'
import type { Thread } from './state'
import { derive } from './state'
import { clockDate, dateTime, firstName, time } from './format'
import { returnLabel } from './copy'
import { Avatar, StateTag } from './ui'

const ADVANCES = [
  { label: '+15m', ms: 15 * 60 * 1000 },
  { label: '+1h', ms: 60 * 60 * 1000 },
  { label: '+4h', ms: 4 * 60 * 60 * 1000 },
  { label: '+1d', ms: 24 * 60 * 60 * 1000 }
]

export function DemoPanel({
  now,
  thread,
  threads,
  onAdvance,
  onReceive,
  onOwnOutgoing,
  onNewMail,
  onReset,
  onClose
}: {
  now: number
  thread: Thread | null
  threads: Thread[]
  onAdvance: (ms: number) => void
  onReceive: () => void
  onOwnOutgoing: () => void
  onNewMail: () => void
  onReset: () => void
  onClose: () => void
}): React.JSX.Element {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const derived = thread ? derive(thread, now) : null
  const nextWake = threads
    .filter((item) => item.snoozedUntil !== null && item.snoozedUntil > now)
    .sort((a, b) => (a.snoozedUntil ?? 0) - (b.snoozedUntil ?? 0))[0]

  const receiveEffect = derived
    ? derived.state === 'waiting'
      ? 'Moves to Active.'
      : derived.state === 'snoozed'
        ? 'Wakes early to Active.'
        : derived.state === 'settled'
          ? 'Reactivates to Active.'
          : 'Adds another unread message. Stays Active.'
    : ''

  const ownEffect = derived
    ? derived.state === 'active'
      ? 'Counts as your reply → Waiting.'
      : derived.state === 'waiting'
        ? 'Stays Waiting. No wake.'
        : derived.state === 'snoozed'
          ? `Stays Snoozed; returns to ${returnLabel(derived.naturalState)} later.`
          : 'Stays Settled. No re-inbox.'
    : ''

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  return (
    <div
      className="demo-panel"
      role="dialog"
      aria-label="Demo controls"
      tabIndex={-1}
      ref={panelRef}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="sheet-handle" aria-hidden="true" />
      <header className="panel-head">
        <div>
          <span className="panel-kicker">Demo controls</span>
          <h2>Drive the loop</h2>
        </div>
        <button type="button" className="panel-close" onClick={onClose} aria-label="Close demo">
          <X size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      </header>

      <div className="panel-clock">
        <span className="panel-clock-date">{clockDate(now)}</span>
        <strong>{time(now)}</strong>
        <span className="panel-clock-note">simulated clock</span>
      </div>

      <div className="advance-row" role="group" aria-label="Advance demo clock">
        {ADVANCES.map((advance) => (
          <button
            key={advance.label}
            type="button"
            className="advance-button"
            onClick={() => onAdvance(advance.ms)}
          >
            {advance.label}
          </button>
        ))}
      </div>

      <section className="panel-section">
        <span className="panel-label">Current thread</span>
        {thread && derived ? (
          <div className="panel-thread">
            <Avatar name={thread.contactName} color={thread.color} size={30} />
            <div className="panel-thread-copy">
              <strong>{thread.contactName}</strong>
              <span>{thread.subject}</span>
            </div>
            <StateTag state={derived.state} />
          </div>
        ) : (
          <p className="panel-empty">No thread selected.</p>
        )}

        <button type="button" className="panel-action" onClick={onReceive} disabled={!thread}>
          <CornerDownLeft size={15} strokeWidth={1.9} aria-hidden="true" />
          <span className="panel-action-copy">
            <strong>Receive a reply{thread ? ` from ${firstName(thread.contactName)}` : ''}</strong>
            <span>{receiveEffect}</span>
          </span>
        </button>

        <button type="button" className="panel-action" onClick={onOwnOutgoing} disabled={!thread}>
          <Smartphone size={15} strokeWidth={1.9} aria-hidden="true" />
          <span className="panel-action-copy">
            <strong>Send from another device</strong>
            <span>{ownEffect}</span>
          </span>
        </button>
      </section>

      <section className="panel-section">
        <button type="button" className="panel-action" onClick={onNewMail}>
          <MailPlus size={15} strokeWidth={1.9} aria-hidden="true" />
          <span className="panel-action-copy">
            <strong>Simulate new mail</strong>
            <span>Adds an unread thread to Active.</span>
          </span>
        </button>
      </section>

      <div className="panel-next">
        <span className="panel-label">Next snooze wake</span>
        {nextWake && nextWake.snoozedUntil !== null ? (
          <span className="panel-next-value">
            {nextWake.contactName} · {dateTime(nextWake.snoozedUntil)}
            <ArrowRight size={12} strokeWidth={2} aria-hidden="true" />
            {returnLabel(derive(nextWake, now).naturalState)}
          </span>
        ) : (
          <span className="panel-next-value muted">No snoozes scheduled.</span>
        )}
      </div>

      <footer className="panel-foot">
        <button type="button" className="reset-button" onClick={onReset}>
          <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
          Reset demo
        </button>
        <span>Esc closes · card keys stay live</span>
      </footer>
    </div>
  )
}
