import { X } from 'lucide-react'
import { Kbd } from './ui'

const GROUPS: Array<{
  id: string
  title: string
  rows: Array<{ keys: React.ReactNode; label: string }>
}> = [
  {
    id: 'navigate',
    title: 'Navigate',
    rows: [
      {
        keys: (
          <>
            <Kbd>J</Kbd>
            <Kbd>K</Kbd>
          </>
        ),
        label: 'Next / previous card'
      },
      {
        keys: (
          <>
            <Kbd>↓</Kbd>
            <Kbd>↑</Kbd>
          </>
        ),
        label: 'Same, with arrow keys'
      },
      { keys: <Kbd>/</Kbd>, label: 'Search all mail' },
      { keys: <Kbd>D</Kbd>, label: 'Open demo controls' }
    ]
  },
  {
    id: 'act',
    title: 'Act on the card',
    rows: [
      { keys: <Kbd>R</Kbd>, label: 'Reply or follow up' },
      {
        keys: (
          <>
            <Kbd>S</Kbd>
            <Kbd>←</Kbd>
          </>
        ),
        label: 'Snooze with a chosen time'
      },
      {
        keys: (
          <>
            <Kbd>E</Kbd>
            <Kbd>→</Kbd>
          </>
        ),
        label: 'Done — settle the whole thread'
      },
      { keys: <Kbd>M</Kbd>, label: 'Mark the latest mail read' },
      { keys: <Kbd>W</Kbd>, label: 'Wake a snoozed thread now' },
      { keys: <Kbd>O</Kbd>, label: 'Reopen a settled thread' },
      {
        keys: (
          <>
            <Kbd>⌘</Kbd>
            <Kbd>↵</Kbd>
          </>
        ),
        label: 'Send the open reply'
      }
    ]
  },
  {
    id: 'recover',
    title: 'Recover',
    rows: [
      {
        keys: (
          <>
            <Kbd>U</Kbd>
            <Kbd>⌘Z</Kbd>
          </>
        ),
        label: 'Undo any action, including reactivation or early wake'
      },
      { keys: <Kbd>Esc</Kbd>, label: 'Close a menu, reply, or demo panel' },
      { keys: <Kbd>?</Kbd>, label: 'Show this panel' }
    ]
  }
]

function ShortcutGroup({ group }: { group: (typeof GROUPS)[number] }): React.JSX.Element {
  return (
    <section className={`shortcut-group shortcut-group-${group.id}`}>
      <h3>{group.title}</h3>
      {group.rows.map((row) => (
        <div className="shortcut-row" key={row.label}>
          <span className="shortcut-keys">{row.keys}</span>
          <span>{row.label}</span>
        </div>
      ))}
    </section>
  )
}

export function Shortcuts({ onClose }: { onClose: () => void }): React.JSX.Element {
  return (
    <div className="modal-scrim" onMouseDown={onClose}>
      <div
        className="shortcuts-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard shortcuts"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="shortcuts-head">
          <div>
            <span className="panel-kicker">Keyboard</span>
            <h2>One key per action</h2>
          </div>
          <button
            type="button"
            className="panel-close"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
          >
            <X size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </header>
        <p className="shortcuts-note">
          Keys act on the card in view and stay live while the demo panel is open. They pause while
          you are typing a reply or a search.
        </p>
        <div className="shortcuts-grid">
          {GROUPS.map((group) => (
            <ShortcutGroup key={group.id} group={group} />
          ))}
        </div>
        <footer className="shortcuts-foot">
          <span>Undo lasts 6 seconds. State is in memory only.</span>
          <button type="button" className="btn small" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </div>
  )
}
