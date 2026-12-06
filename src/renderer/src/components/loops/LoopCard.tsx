import { useState } from 'react'
import type { LoopCorrection, LoopDetail, LoopItem } from '../../../../shared/loops'
import { errorMessage } from '../../lib/format'
import { deadlineLabel, deadlineState, momentLabel, spanLabel } from '../../lib/loopsFormat'

const EVENT_LABELS: Record<string, string> = {
  create: 'Created',
  update: 'Updated',
  close: 'Closed',
  reopen: 'Reopened',
  correct: 'Corrected'
}

interface LoopCardProps {
  loop: LoopItem
  now: number
  onCorrect: (loop: LoopItem, kind: LoopCorrection) => Promise<void>
}

export function LoopCard({ loop, now, onCorrect }: LoopCardProps): React.JSX.Element {
  const [detail, setDetail] = useState<LoopDetail | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = loop.status === 'open'
  const name = `L${loop.id}: ${loop.action}`

  async function toggleWhy(): Promise<void> {
    if (detail) {
      setDetail(null)
      return
    }
    try {
      setDetail(await window.api.loops.detail(loop.id))
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function correct(kind: LoopCorrection): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await onCorrect(loop, kind)
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <article className={`loop-card${open ? '' : ' resolved'}`} aria-label={name}>
      <div className="loop-card-head">
        <h4 className="loop-card-action">{loop.action}</h4>
        <span className="loop-card-id">L{loop.id}</span>
      </div>
      <p className="loop-card-meta">
        <span>{loop.counterparty}</span>
        <span>{spanLabel(now - loop.createdAt)} old</span>
        {loop.deadline && open && (
          <span className={`loop-deadline ${deadlineState(loop.deadline, now)}`}>
            {deadlineLabel(loop.deadline, now)}
          </span>
        )}
        {!open && (
          <span className="loop-badge">
            {loop.markedWrong
              ? 'Marked wrong'
              : loop.status === 'dropped'
                ? 'Dropped'
                : loop.closedHow === 'auto'
                  ? 'Closed automatically'
                  : 'Closed by you'}
          </span>
        )}
        {loop.flagged && (
          <span className="loop-badge flagged" title={loop.flagReason ?? undefined}>
            Low confidence {Math.round(loop.confidence * 100)}%
          </span>
        )}
        {loop.origin === 'manual' && <span className="loop-badge">Added by you</span>}
      </p>
      <blockquote className="loop-quote">{loop.evidenceQuote}</blockquote>
      {loop.sourceSubject && <p className="loop-card-source">From “{loop.sourceSubject}”</p>}
      {!open && loop.closingQuote && (
        <blockquote className="loop-quote closing">{loop.closingQuote}</blockquote>
      )}
      <div className="loop-card-actions" role="group" aria-label={`Actions for L${loop.id}`}>
        {open ? (
          <>
            <button type="button" disabled={busy} onClick={() => correct('closed')}>
              Done
            </button>
            <button type="button" disabled={busy} onClick={() => correct('wrong')}>
              Wrong
            </button>
            <button type="button" disabled={busy} onClick={() => correct('not-a-loop')}>
              Not a loop
            </button>
          </>
        ) : (
          <button type="button" disabled={busy} onClick={() => correct('reopen')}>
            Reopen
          </button>
        )}
        <button type="button" aria-expanded={detail !== null} onClick={toggleWhy}>
          Why?
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {detail && (
        <ol className="loop-history" aria-label={`History of L${loop.id}`}>
          {detail.history.map((event, index) => (
            <li key={index}>
              <strong>{EVENT_LABELS[event.type] ?? event.type}</strong> {momentLabel(event.at)}
              {event.subject !== null && (
                <span>
                  {' '}
                  · “{event.subject}”{event.from ? ` from ${event.from}` : ''}
                </span>
              )}
              {event.quote && <blockquote className="loop-quote">{event.quote}</blockquote>}
              {event.reason && <p className="loop-history-reason">{event.reason}</p>}
            </li>
          ))}
        </ol>
      )}
    </article>
  )
}
