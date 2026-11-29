import { useRef, useState } from 'react'
import type { MailFolder, MailLabel, ThreadSummary } from '../../../shared/types'
import { useSubscription } from '../hooks/useSubscription'
import { folderAllowsAction, type ThreadAction } from '../lib/threadActions'

export type BulkOperation =
  { kind: ThreadAction } | { kind: 'label'; label: MailLabel; applied: boolean }

type BulkActionBarProps = {
  folder: MailFolder
  labels: MailLabel[]
  selectedRows: ThreadSummary[]
  allSelected: boolean
  busy: boolean
  error: string | null
  onToggleAll: () => void
  onClear: () => void
  onRun: (operation: BulkOperation) => void
}

export function BulkActionBar({
  folder,
  labels,
  selectedRows,
  allSelected,
  busy,
  error,
  onToggleAll,
  onClear,
  onRun
}: BulkActionBarProps): React.JSX.Element {
  const [labelsMenuOpen, setLabelsMenuOpen] = useState(false)
  const count = selectedRows.length
  const labelsOpen = labelsMenuOpen && count > 0
  const labelsToggleRef = useRef<HTMLButtonElement>(null)
  const labelsListRef = useRef<HTMLDivElement>(null)
  useSubscription(labelsOpen, () => {
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setLabelsMenuOpen(false)
    }
    const closeOnOutsideClick = (event: PointerEvent): void => {
      if (!(event.target instanceof Node)) return
      if (labelsToggleRef.current?.contains(event.target)) return
      if (labelsListRef.current?.contains(event.target)) return
      setLabelsMenuOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('pointerdown', closeOnOutsideClick)
    }
  })

  function runLabel(label: MailLabel, applied: boolean): void {
    setLabelsMenuOpen(false)
    onRun({ kind: 'label', label, applied })
  }
  const anyUnread = selectedRows.some((row) => row.unreadCount > 0)
  const anyRead = selectedRows.some((row) => row.unreadCount === 0)
  const anyStarred = selectedRows.some((row) => row.starred)
  const anyUnstarred = selectedRows.some((row) => !row.starred)

  function action(kind: ThreadAction, text: string): React.JSX.Element {
    return (
      <button type="button" disabled={busy} onClick={() => onRun({ kind })}>
        {text}
      </button>
    )
  }

  return (
    <div className="bulk-bar" role="toolbar" aria-label="Bulk actions">
      <label className="bulk-select-all">
        <input
          type="checkbox"
          aria-label="Select all conversations"
          checked={allSelected}
          disabled={busy}
          ref={(input) => {
            if (input) input.indeterminate = count > 0 && !allSelected
          }}
          onChange={onToggleAll}
        />
      </label>
      {count > 0 && (
        <>
          <span role="status" className="bulk-count">
            {count} selected
          </span>
          <button type="button" disabled={busy} onClick={onClear}>
            clear selection
          </button>
          {folderAllowsAction(folder, 'archive') && action('archive', 'archive')}
          {folderAllowsAction(folder, 'delete') && action('delete', 'delete')}
          {folderAllowsAction(folder, 'reportSpam') && action('reportSpam', 'report spam')}
          {folderAllowsAction(folder, 'notSpam') && action('notSpam', 'not spam')}
          {anyUnread && action('markRead', 'mark as read')}
          {anyRead && action('markUnread', 'mark as unread')}
          {anyUnstarred && action('star', 'star')}
          {anyStarred && action('unstar', 'unstar')}
          <button
            type="button"
            disabled={busy}
            aria-expanded={labelsOpen}
            ref={labelsToggleRef}
            onClick={() => setLabelsMenuOpen(!labelsOpen)}
          >
            labels
          </button>
          {labelsOpen && (
            <div
              className="bulk-labels-list"
              role="group"
              aria-label="Label selected"
              ref={labelsListRef}
            >
              {labels.length === 0 && <p className="snippet">No user labels yet.</p>}
              {labels.map((label) => (
                <div key={label.id} className="labels-menu-item">
                  <span
                    className="labels-menu-dot"
                    style={{ background: label.color?.background ?? '#d9d9d9' }}
                  />
                  <span className="bulk-label-name">{label.name}</span>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Apply ${label.name}`}
                    onClick={() => runLabel(label, true)}
                  >
                    apply
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Remove ${label.name}`}
                    onClick={() => runLabel(label, false)}
                  >
                    remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {busy && (
        <span role="status" className="bulk-count">
          Working…
        </span>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
