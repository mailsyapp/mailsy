import { AlertTriangle, Check, Info, X } from 'lucide-react'
import { Kbd } from './ui'

export interface ToastData {
  id: number
  message: string
  tone: 'default' | 'success' | 'warn'
  undo: boolean
}

export function Toast({
  toast,
  onUndo,
  onDismiss
}: {
  toast: ToastData
  onUndo: () => void
  onDismiss: () => void
}): React.JSX.Element {
  const Icon = toast.tone === 'success' ? Check : toast.tone === 'warn' ? AlertTriangle : Info
  return (
    <div className={`toast tone-${toast.tone}`} role="status" aria-live="polite">
      <span className="toast-icon">
        <Icon size={15} strokeWidth={2.1} aria-hidden="true" />
      </span>
      <span className="toast-message">{toast.message}</span>
      {toast.undo && (
        <button type="button" className="toast-undo" onClick={onUndo}>
          Undo <Kbd>U</Kbd>
        </button>
      )}
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss">
        <X size={13} strokeWidth={2} aria-hidden="true" />
      </button>
      <span className="toast-timer" key={toast.id} aria-hidden="true" />
    </div>
  )
}
