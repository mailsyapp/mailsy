import { HugeiconsIcon } from '@hugeicons/react'
import { StarIcon } from '@hugeicons/core-free-icons'
import type { MailFolder, ThreadSummary } from '../../../shared/types'
import { senderNameOf } from '../lib/format'

type MailListRowProps = {
  row: ThreadSummary
  folder: MailFolder
  selectable: boolean
  selected: boolean
  selectionDisabled: boolean
  actionsDisabled: boolean
  onSelectToggle: (row: ThreadSummary, extendRange: boolean) => void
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
  selectable,
  selected,
  selectionDisabled,
  actionsDisabled,
  onSelectToggle,
  onOpen,
  onReadToggle,
  onStarToggle,
  onNotSpam,
  onUnsnooze,
  onDeleteDraft
}: MailListRowProps): React.JSX.Element {
  return (
    <li
      className={
        [
          row.unreadCount > 0 ? 'unread' : '',
          selectable ? 'selectable' : '',
          selected ? 'selected' : ''
        ]
          .filter(Boolean)
          .join(' ') || undefined
      }
    >
      {selectable && (
        <input
          type="checkbox"
          className="row-select"
          aria-label={`Select ${row.subject || '(no subject)'}`}
          checked={selected}
          disabled={selectionDisabled}
          onChange={(event) =>
            onSelectToggle(row, (event.nativeEvent as MouseEvent).shiftKey === true)
          }
        />
      )}
      <button
        type="button"
        onClick={() => onOpen(row)}
        style={{ all: 'unset', display: 'block', cursor: 'pointer', width: '100%' }}
      >
        <span className="email-text">
          {row.subject}
          {row.unreadCount > 1 ? ` (${row.unreadCount})` : ''}
        </span>
        <div className="from email-text">{row.participants.map(senderNameOf).join(', ')}</div>
        <div className="snippet email-text">{row.snippet}</div>
      </button>
      {folder === 'spam' && (
        <button type="button" disabled={actionsDisabled} onClick={() => onNotSpam(row)}>
          not spam
        </button>
      )}
      {folder === 'snoozed' && (
        <button type="button" disabled={actionsDisabled} onClick={() => onUnsnooze(row)}>
          unsnooze
        </button>
      )}
      {folder === 'drafts' && (
        <button type="button" disabled={actionsDisabled} onClick={() => onDeleteDraft(row)}>
          delete draft
        </button>
      )}
      {folder !== 'drafts' && (
        <>
          <button type="button" disabled={actionsDisabled} onClick={() => onReadToggle(row)}>
            {row.unreadCount > 0 ? 'mark read' : 'mark unread'}
          </button>
          <button
            type="button"
            className={`star-toggle${row.starred ? ' starred' : ''}`}
            disabled={actionsDisabled}
            onClick={() => onStarToggle(row)}
            title={row.starred ? 'Unstar' : 'Star'}
            aria-label={row.starred ? 'Unstar' : 'Star'}
            aria-pressed={row.starred}
          >
            <HugeiconsIcon
              icon={StarIcon}
              size={18}
              strokeWidth={1.8}
              fill={row.starred ? 'currentColor' : 'none'}
            />
          </button>
        </>
      )}
    </li>
  )
}
