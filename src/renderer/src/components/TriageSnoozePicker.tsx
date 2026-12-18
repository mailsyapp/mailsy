import { useRef, useState } from 'react'
import { AlarmClock, X } from 'lucide-react'
import { useOnMount } from '../hooks/useOnMount'
import { resolveSnoozePresets } from '../lib/snooze'

const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const clockTime = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

export function TriageSnoozePicker({
  subject,
  onChoose
}: {
  subject: string
  onChoose: (at: number | null) => void
}): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  const [presets] = useState(() =>
    resolveSnoozePresets().map((preset, index) => ({
      ...preset,
      shortcut: String(index + 1)
    }))
  )
  useOnMount(() => dialog.current?.showModal())
  function choose(at: number | null): void {
    dialog.current?.close()
    onChoose(at)
  }
  return (
    <dialog
      ref={dialog}
      className="triage-picker"
      aria-labelledby="triage-picker-title"
      onKeyDown={(event) => {
        if (
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.nativeEvent.isComposing
        )
          return
        const preset = presets.find(({ shortcut }) => shortcut === event.key)
        if (!preset || event.repeat) return
        event.preventDefault()
        choose(preset.at)
      }}
      onCancel={(event) => {
        event.preventDefault()
        choose(null)
      }}
    >
      <header>
        <AlarmClock size={17} aria-hidden="true" />
        <h2 id="triage-picker-title">Snooze until</h2>
        <button
          type="button"
          onClick={() => choose(null)}
          aria-label="Cancel snooze"
          data-tooltip="Cancel snooze · Esc"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <p>{subject}</p>
      {presets.map(({ key, label, at, shortcut }) => (
        <button type="button" key={key} aria-keyshortcuts={shortcut} onClick={() => choose(at)}>
          <kbd aria-hidden="true">{shortcut}</kbd>
          <span>{label}</span>
          <time dateTime={new Date(at).toISOString()}>
            {weekday.format(at)} {clockTime.format(at)}
          </time>
        </button>
      ))}
    </dialog>
  )
}
