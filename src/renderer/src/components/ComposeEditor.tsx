import { useRef, useState, type RefObject } from 'react'
import { RecipientFields } from './RecipientFields'
import {
  composeRequest,
  hasRecipient,
  type ComposeBody,
  type RecipientState
} from '../../../shared/types'
import { useDraftAutosave } from './useDraftAutosave'
import { ComposerBody, type ComposerBodyHandle } from './ComposerBody'
import { BLOCKED_DROP, useComposerAttachments } from './useComposerAttachments'
import { useUndoSend } from './useUndoSend'
import { UndoSendNotice } from './UndoSendNotice'
import { blockImplicitSubmit } from '../lib/composerForm'
import { hasContentOutsideSignature } from '../lib/signature'
import { useReaction } from '../hooks/useReaction'
type ComposeEditorProps = {
  onClose: () => void
  attachmentWorkPendingRef: RefObject<boolean>
  onAttachmentWorkChange: (pending: boolean) => void
  sessionSignal: AbortSignal
}
export function ComposeEditor({
  onClose,
  attachmentWorkPendingRef,
  onAttachmentWorkChange,
  sessionSignal
}: ComposeEditorProps): React.JSX.Element {
  const [recipients, setRecipients] = useState<RecipientState>({ to: '', cc: '', bcc: '' })
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState<ComposeBody>({ html: '', text: '' })
  const [edited, setEdited] = useState(false)
  const bodyRef = useRef<ComposerBodyHandle | null>(null)
  const [sent, setSent] = useState(false)
  const attach = useComposerAttachments(undefined, bodyRef, attachmentWorkPendingRef)
  const attachmentWorkPending = attach.adding || attach.loading
  useReaction([attachmentWorkPending], () => {
    attachmentWorkPendingRef.current = attachmentWorkPending
    onAttachmentWorkChange(attachmentWorkPending)
  })
  const request = composeRequest({ recipients, subject, body, attachments: attach.attachments })
  const autosave = useDraftAutosave(request, undefined, edited || attach.edited, sessionSignal)
  const send = useUndoSend(sessionSignal)
  function handleBodyChange(value: ComposeBody, source: 'edit' | 'prefill'): void {
    if (source === 'edit' && hasContentOutsideSignature(value.html)) setEdited(true)
    setBody(value)
  }
  async function handleCancel(): Promise<void> {
    await autosave.flushPending()
    if (sessionSignal.aborted) return
    const draftId = autosave.currentDraft()?.draftId
    autosave.stop()
    onClose()
    if (draftId) void window.api.discardDraft(draftId)
  }
  function handleSend(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (sent || attach.adding || !hasRecipient(recipients)) return
    void send.start(request, autosave, () => setSent(true))
  }
  return (
    <form
      className={`composer composer-fill${attach.dropping ? ' composer-dragging' : ''}`}
      onSubmit={handleSend}
      onKeyDown={blockImplicitSubmit}
      {...(send.busy ? BLOCKED_DROP : attach.drop)}
    >
      <h2>New email</h2>

      <div className="composerFields" inert={send.busy}>
        <RecipientFields
          to={recipients.to}
          cc={recipients.cc}
          bcc={recipients.bcc}
          onChange={(patch) => {
            setEdited(true)
            setRecipients({ ...recipients, ...patch })
          }}
        />

        <label className="composerField">
          <span>Subject</span>
          <input
            value={subject}
            onChange={(event) => {
              setEdited(true)
              setSubject(event.target.value)
            }}
          />
        </label>

        <ComposerBody ref={bodyRef} attach={attach} onBodyChange={handleBodyChange} autoSignature />
      </div>

      {send.error && <p role="alert">{send.error}</p>}
      {autosave.error && <p role="alert">Draft not saved: {autosave.error}</p>}
      {autosave.status === 'saving' && <p role="status">Saving draft...</p>}
      {autosave.status === 'saved' && <p role="status">Draft saved.</p>}

      {send.phase === 'waiting' && <UndoSendNotice onUndo={send.undo} sendAt={send.sendAt} />}
      <div className="composerActions">
        <button type="button" onClick={handleCancel} disabled={send.busy}>
          {sent ? 'Close' : 'Cancel'}
        </button>
        <button
          type="submit"
          disabled={send.busy || sent || attach.adding || !hasRecipient(recipients)}
        >
          {sent ? 'Sent' : send.buttonLabel}
        </button>
      </div>
      {sent && <p role="status">Message sent.</p>}
    </form>
  )
}
