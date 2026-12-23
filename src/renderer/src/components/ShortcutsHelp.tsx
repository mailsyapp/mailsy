import { useRef } from 'react'
import { X } from 'lucide-react'
import { useOnMount } from '../hooks/useOnMount'
import { SEND_SHORTCUT_LABEL } from '../lib/composerForm'

const GROUPS = [
  {
    title: 'Navigate',
    items: [
      ['j / k', 'Next / previous conversation'],
      ['Enter / o', 'Open the selected conversation'],
      ['?', 'Show keyboard shortcuts']
    ]
  },
  {
    title: 'Triage',
    items: [
      ['e', 'Settle'],
      ['s / b', 'Snooze'],
      ['z', 'Undo the last settle or snooze'],
      ['v', 'Restore from Trash']
    ]
  },
  {
    title: 'Message',
    items: [
      ['r', 'Reply'],
      ['a', 'Reply all'],
      ['f', 'Forward'],
      ['c', 'Compose'],
      [SEND_SHORTCUT_LABEL, 'Send'],
      ['#', 'Move to Trash'],
      ['Shift+U', 'Mark unread']
    ]
  },
  {
    title: 'Snooze picker',
    items: [
      ['1–3', 'Choose a preset'],
      ['Esc', 'Cancel']
    ]
  }
]

export function ShortcutsHelp({ onClose }: { onClose: () => void }): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  useOnMount(() => dialog.current?.showModal())
  function close(): void {
    dialog.current?.close()
    onClose()
  }
  return (
    <dialog
      ref={dialog}
      className="triage-picker shortcuts-help"
      aria-labelledby="shortcuts-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) close()
      }}
    >
      <header>
        <h2 id="shortcuts-title">Keyboard shortcuts</h2>
        <button
          type="button"
          onClick={close}
          aria-label="Close keyboard shortcuts"
          data-tooltip="Close · Esc"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <div className="shortcuts-groups">
        {GROUPS.map((group) => (
          <section key={group.title}>
            <h3>{group.title}</h3>
            <dl>
              {group.items.map(([keys, label]) => (
                <div key={keys}>
                  <dt>
                    <kbd>{keys}</kbd>
                  </dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </dialog>
  )
}
