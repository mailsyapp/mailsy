import { HugeiconsIcon } from '@hugeicons/react'
import { StarIcon } from '@hugeicons/core-free-icons'
import { AlarmClock, Check, Mail, MailOpen, Trash2, Undo2 } from 'lucide-react'
import { useRef } from 'react'
import type { MailFolder, ThreadSummary } from '../../../shared/types'
import { listDateLabel, senderNameOf } from '../lib/format'
import { useThreadSwipe, type SwipeAction } from '../hooks/useThreadSwipe'

type MailListRowProps = {
  row: ThreadSummary
  folder: MailFolder
  selected: boolean
  onOpen: (row: ThreadSummary) => void
  onReadToggle: (row: ThreadSummary) => void
  onStarToggle: (row: ThreadSummary) => void
  onNotSpam: (row: ThreadSummary) => void
  onUnsnooze: (row: ThreadSummary) => void
  onDeleteDraft: (row: ThreadSummary) => void
  onSwipe?: (action: SwipeAction) => Promise<void>
}

export function MailListRow({
  row,
  folder,
  selected,
  onOpen,
  onReadToggle,
  onStarToggle,
  onNotSpam,
  onUnsnooze,
  onDeleteDraft,
  onSwipe
}: MailListRowProps): React.JSX.Element {
  const unread = row.unreadCount > 0
  const participants = row.participants.map(senderNameOf).join(', ')
  const mark = row.draftId
    ? 'D'
    : participants.trim()
      ? participants.trim().charAt(0).toUpperCase()
      : '·'
  const canSettle = folder !== 'all' && folder !== 'snoozed'
  const canSnooze = folder !== 'snoozed'
  const rowRef = useRef<HTMLLIElement>(null)
  const swipe = useThreadSwipe(rowRef, onSwipe, canSettle, canSnooze)
  const { offset, following, armed, direction: reveal } = swipe.view
  return (
    <li
      ref={rowRef}
      className={`mail-row${unread ? ' unread' : ''}${selected ? ' selected' : ''}${swipe.enabled ? ' swipeable' : ''}`}
    >
      {reveal && (
        <span className={`swipe-reveal ${reveal}${armed ? ' armed' : ''}`} aria-hidden="true">
          {reveal === 'settle' ? (
            <>
              <Check size={15} /> Settle
            </>
          ) : (
            <>
              Snooze <AlarmClock size={15} />
            </>
          )}
        </span>
      )}
      <div
        className={`mail-row-surface${following ? ' following' : ''}`}
        style={offset ? { transform: `translateX(${offset}px)` } : undefined}
      >
        <button
          type="button"
          className="mail-row-main"
          onClick={(event) => {
            if (swipe.canOpen(event.detail > 0)) onOpen(row)
          }}
          onPointerDown={swipe.onPointerDown}
          onPointerMove={swipe.onPointerMove}
          onPointerUp={swipe.onPointerUp}
          onPointerCancel={swipe.onPointerCancel}
          onLostPointerCapture={swipe.onPointerCancel}
          aria-current={selected ? 'true' : undefined}
          title={row.snippet || undefined}
        >
          <span className="mail-row-mark" aria-hidden="true">
            {mark}
          </span>
          <span className="mail-row-body">
            <span className="email-text mail-row-subject">{row.subject}</span>
            <span className="from email-text mail-row-from">{participants}</span>
            <span className="snippet email-text mail-row-snippet">{row.snippet}</span>
          </span>
          {unread && <span className="mail-row-unread">Unread</span>}
          <span className="mail-row-meta">
            {row.unreadCount > 1 && <span className="mail-row-count">{row.unreadCount}</span>}
            {row.starred && (
              <HugeiconsIcon
                icon={StarIcon}
                size={11}
                strokeWidth={1.8}
                fill="currentColor"
                aria-hidden="true"
              />
            )}
            <span className="mail-row-date">{listDateLabel(row.date)}</span>
          </span>
        </button>
        <div className="mail-row-actions">
          {onSwipe && canSettle && (
            <button
              type="button"
              className="mail-row-action"
              onClick={() => void onSwipe('settle')}
              aria-label="Settle"
              title="Settle"
            >
              <Check size={14} aria-hidden="true" />
            </button>
          )}
          {onSwipe && canSnooze && (
            <button
              type="button"
              className="mail-row-action"
              onClick={() => void onSwipe('snooze')}
              aria-label="Snooze conversation"
              title="Snooze"
            >
              <AlarmClock size={14} aria-hidden="true" />
            </button>
          )}
          {folder === 'spam' && (
            <button
              type="button"
              className="mail-row-action"
              onClick={() => onNotSpam(row)}
              aria-label="not spam"
              title="Not spam"
            >
              <Undo2 size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
          {folder === 'snoozed' && (
            <button
              type="button"
              className="mail-row-action"
              onClick={() => onUnsnooze(row)}
              aria-label="unsnooze"
              title="Unsnooze"
            >
              <AlarmClock size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
          {folder === 'drafts' ? (
            <button
              type="button"
              className="mail-row-action"
              onClick={() => onDeleteDraft(row)}
              aria-label="delete draft"
              title="Delete draft"
            >
              <Trash2 size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>
          ) : (
            <>
              <button
                type="button"
                className="mail-row-action"
                onClick={() => onReadToggle(row)}
                aria-label={unread ? 'mark read' : 'mark unread'}
                title={unread ? 'Mark read' : 'Mark unread'}
              >
                {unread ? (
                  <MailOpen size={15} strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Mail size={15} strokeWidth={1.8} aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                className={`mail-row-action star-toggle${row.starred ? ' starred' : ''}`}
                onClick={() => onStarToggle(row)}
                title={row.starred ? 'Unstar' : 'Star'}
                aria-label={row.starred ? 'Unstar' : 'Star'}
                aria-pressed={row.starred}
              >
                <HugeiconsIcon
                  icon={StarIcon}
                  size={16}
                  strokeWidth={1.8}
                  fill={row.starred ? 'currentColor' : 'none'}
                />
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  )
}
