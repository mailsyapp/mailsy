import { useRef } from 'react'
import { AlarmClock, X } from 'lucide-react'
import { useOnMount } from '../hooks/useOnMount'
import { SNOOZE_PRESETS } from '../lib/snooze'

export function TriageSnoozePicker({
  subject,
  onChoose
}: {
  subject: string
  onChoose: (at: number | null) => void
}): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  useOnMount(() => dialog.current?.showModal())
  return (
    <dialog
      ref={dialog}
      className="triage-picker"
      aria-labelledby="triage-picker-title"
      onCancel={(event) => {
        event.preventDefault()
        onChoose(null)
      }}
    >
      <header>
        <AlarmClock size={17} aria-hidden="true" />
        <h2 id="triage-picker-title">Snooze until</h2>
        <button type="button" onClick={() => onChoose(null)} aria-label="Cancel snooze">
          <X size={16} aria-hidden="true" />
        </button>
      </header>
      <p>{subject}</p>
      {SNOOZE_PRESETS.map((preset) => (
        <button type="button" key={preset.key} onClick={() => onChoose(preset.at())}>
          {preset.label}
        </button>
      ))}
    </dialog>
  )
}
