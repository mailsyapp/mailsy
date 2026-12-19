import { HugeiconsIcon } from '@hugeicons/react'
import { StarIcon } from '@hugeicons/core-free-icons'
import { AlarmClock, Check, Mail, MailOpen, Trash2, Undo2 } from 'lucide-react'
import { useRef, type CSSProperties } from 'react'
import type { MailFolder, ThreadSummary } from '../../../shared/types'
import { listDateLabel, senderNameOf } from '../lib/format'
import { SWIPE_SHORTCUTS, useThreadSwipe, type SwipeAction } from '../hooks/useThreadSwipe'
import { SwipeReveal } from './SwipeReveal'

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
  onSwipe?: (action: SwipeAction, afterMs?: number) => Promise<void>
  waiting?: boolean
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
  onSwipe,
  waiting
}: MailListRowProps): React.JSX.Element {
  const unread = row.unreadCount > 0
  const participants = row.participants.map(senderNameOf).join(', ')
  const canSettle = waiting || (folder !== 'all' && folder !== 'snoozed')
  const canSnooze = folder !== 'snoozed'
  const rowRef = useRef<HTMLLIElement>(null)
  const swipe = useThreadSwipe(rowRef, onSwipe, canSettle, canSnooze)
  const { offset, following, armed, direction: reveal } = swipe.view
  return (
    <li
      ref={rowRef}
      data-thread-id={row.id}
      className={`mail-row${unread ? ' unread' : ''}${selected ? ' selected' : ''}${swipe.enabled ? ' swipeable' : ''}`}
    >
      {reveal && <SwipeReveal direction={reveal} armed={armed} />}
      <div
        className={`mail-row-surface${following ? ' following' : ''}`}
        style={offset ? ({ '--swipe-offset': `${offset}px` } as CSSProperties) : undefined}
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
          onKeyDown={swipe.onKeyDown}
          aria-keyshortcuts={
            onSwipe &&
            [canSettle && SWIPE_SHORTCUTS.settle, canSnooze && SWIPE_SHORTCUTS.snooze]
              .filter(Boolean)
              .join(' ')
          }
          aria-current={selected ? 'true' : undefined}
          title={row.snippet || undefined}
        >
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
              data-tooltip="Settle · Swipe right or Shift+→ on the conversation"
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
              data-tooltip="Snooze · Swipe left or Shift+← on the conversation"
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
              data-tooltip="Not spam"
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
              data-tooltip="Unsnooze"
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
              data-tooltip="Delete draft"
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
                data-tooltip={unread ? 'Mark read' : 'Mark unread'}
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
                data-tooltip={row.starred ? 'Unstar' : 'Star'}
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
