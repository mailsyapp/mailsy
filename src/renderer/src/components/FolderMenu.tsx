import { useRef, useState } from 'react'
import {
  AlarmClock,
  Check,
  ChevronDown,
  Flag,
  FolderOpen,
  Inbox,
  Info,
  Mail,
  Megaphone,
  MessagesSquare,
  OctagonAlert,
  Plus,
  Send,
  SquarePen,
  Star,
  Trash2,
  Users,
  X,
  type LucideIcon
} from 'lucide-react'
import type { MailFolder, MailLabel } from '../../../shared/types'
import { useSubscription } from '../hooks/useSubscription'

export type TriageDestination = 'Waiting' | 'Snoozed' | 'Settled'

const TRIAGE: Array<{ id: TriageDestination; label: string; icon: LucideIcon }> = [
  { id: 'Waiting', label: 'Waiting', icon: Send },
  { id: 'Snoozed', label: 'Snoozed', icon: AlarmClock },
  { id: 'Settled', label: 'Settled', icon: Check }
]

const FOLDERS: Array<{ id: MailFolder; label: string; icon: LucideIcon }> = [
  { id: 'inbox', label: 'Inbox', icon: Inbox },
  { id: 'starred', label: 'Starred', icon: Star },
  { id: 'snoozed', label: 'Snoozed', icon: AlarmClock },
  { id: 'important', label: 'Important', icon: Flag },
  { id: 'social', label: 'Social', icon: Users },
  { id: 'promotions', label: 'Promotions', icon: Megaphone },
  { id: 'updates', label: 'Updates', icon: Info },
  { id: 'forums', label: 'Forums', icon: MessagesSquare },
  { id: 'drafts', label: 'Drafts', icon: SquarePen },
  { id: 'sent', label: 'Sent', icon: Send },
  { id: 'spam', label: 'Spam', icon: OctagonAlert },
  { id: 'trash', label: 'Trash', icon: Trash2 },
  { id: 'all', label: 'All Mail', icon: Mail }
]

interface FolderMenuProps {
  activeFolder: MailFolder
  activeLabelId: string | null
  labels: MailLabel[]
  triageCounts: Record<TriageDestination, number>
  onSelect: (folder: MailFolder) => void
  onSelectLabel: (label: MailLabel) => void
  onSelectTriage: (destination: TriageDestination) => void
  onCreateLabel: (name: string) => void
  onDeleteLabel: (label: MailLabel) => void
}

export function FolderMenu({
  activeFolder,
  activeLabelId,
  labels,
  triageCounts,
  onSelect,
  onSelectLabel,
  onSelectTriage,
  onCreateLabel,
  onDeleteLabel
}: FolderMenuProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [draftName, setDraftName] = useState<string | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const container = useRef<HTMLDivElement>(null)

  useSubscription(open, () => {
    function dismiss(event: PointerEvent): void {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false)
        setDraftName(null)
      }
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  })

  function close(): void {
    setOpen(false)
    setDraftName(null)
    trigger.current?.focus()
  }

  return (
    <div
      className="folder-menu"
      data-open={open}
      ref={container}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false)
          setDraftName(null)
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation()
          close()
        }
      }}
    >
      <button
        type="button"
        className="folder-menu-toggle sidebar-footer-button"
        ref={trigger}
        aria-expanded={open}
        aria-controls="mail-folders"
        data-tooltip="Mail folders and labels"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <FolderOpen size={15} aria-hidden="true" />
        Folders
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      <nav id="mail-folders" className="folder-menu-panel" aria-label="Mail folders" hidden={!open}>
        {FOLDERS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className="folder-menu-item"
            aria-current={id === activeFolder && activeLabelId === null ? 'page' : undefined}
            onClick={() => {
              onSelect(id)
              close()
            }}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
        ))}
        <div className="folder-menu-labels">
          <p>Labels</p>
          {labels.map((label) => (
            <div key={label.id} className="folder-menu-label">
              <button
                type="button"
                className="folder-menu-item"
                aria-label={label.name}
                aria-current={label.id === activeLabelId ? 'page' : undefined}
                onClick={() => {
                  onSelectLabel(label)
                  close()
                }}
              >
                <span
                  className="folder-menu-label-dot"
                  style={{ backgroundColor: label.color?.background }}
                  aria-hidden="true"
                />
                <span>{label.name}</span>
                {label.threadsTotal > 0 && <small aria-hidden="true">{label.threadsTotal}</small>}
              </button>
              <button
                type="button"
                className="sidebar-icon-button"
                aria-label={`Delete ${label.name}`}
                data-tooltip={`Delete ${label.name}`}
                onClick={() => onDeleteLabel(label)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          ))}
          {draftName === null ? (
            <button type="button" className="folder-menu-item" onClick={() => setDraftName('')}>
              <Plus size={15} aria-hidden="true" />
              New label
            </button>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const name = draftName.trim()
                if (!name) return
                onCreateLabel(name)
                close()
              }}
            >
              <input
                autoFocus
                aria-label="Label name"
                placeholder="New label"
                value={draftName}
                onChange={(event) => setDraftName(event.target.value)}
              />
            </form>
          )}
        </div>
        <div className="folder-menu-triage">
          <p>Triage</p>
          {TRIAGE.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="folder-menu-item"
              aria-label={`${label} triage`}
              onClick={() => {
                onSelectTriage(id)
                close()
              }}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{label}</span>
              <small aria-hidden="true">{triageCounts[id]}</small>
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
