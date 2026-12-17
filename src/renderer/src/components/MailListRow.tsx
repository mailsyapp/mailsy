import { HugeiconsIcon } from '@hugeicons/react'
import { StarIcon } from '@hugeicons/core-free-icons'
import { AlarmClock, Mail, MailOpen, Trash2, Undo2 } from 'lucide-react'
import type { MailFolder, ThreadSummary } from '../../../shared/types'
import { listDateLabel, senderNameOf } from '../lib/format'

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
  onDeleteDraft
}: MailListRowProps): React.JSX.Element {
  const unread = row.unreadCount > 0
  const participants = row.participants.map(senderNameOf).join(', ')
  const mark = row.draftId
    ? 'D'
    : participants.trim()
      ? participants.trim().charAt(0).toUpperCase()
      : '·'
  return (
    <li className={`mail-row${unread ? ' unread' : ''}${selected ? ' selected' : ''}`}>
      <button
        type="button"
        className="mail-row-main"
        onClick={() => onOpen(row)}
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
    </li>
  )
}
