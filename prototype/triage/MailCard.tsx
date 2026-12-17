import { useEffect, useRef, useState } from 'react'
import { AlarmClock, Archive, Check, ChevronDown, CornerUpLeft, Flag, Send, X } from 'lucide-react'
import type { Thread } from './state'
import { derive, snoozeOptions } from './state'
import { firstName, messageWhen, plural } from './format'
import { cardReason, returnLabel, settleNote, whyText } from './copy'
import { Avatar, Kbd, StateIcon } from './ui'
import { SnoozeMenu, type SnoozeAnchor } from './SnoozeMenu'

const SWIPE_THRESHOLD = 84
const SNOOZE_PREVIEW_THRESHOLD = 40

export function MailCard({
  thread,
  now,
  replyOpen,
  draft,
  snoozeOpen,
  snoozeAnchor,
  onReplyOpen,
  onReplyClose,
  onDraft,
  onSend,
  onSnoozeOpen,
  onSnoozePreview,
  onSnoozeClose,
  onSnooze,
  onSettle,
  onWake,
  onReopen,
  onMarkRead
}: {
  thread: Thread
  now: number
  replyOpen: boolean
  draft: string
  snoozeOpen: boolean
  snoozeAnchor: SnoozeAnchor | null
  onReplyOpen: () => void
  onReplyClose: () => void
  onDraft: (value: string) => void
  onSend: () => void
  onSnoozeOpen: (anchor: SnoozeAnchor) => void
  onSnoozePreview: (anchor: SnoozeAnchor) => void
  onSnoozeClose: () => void
  onSnooze: (until: number) => void
  onSettle: () => void
  onWake: () => void
  onReopen: () => void
  onMarkRead: () => void
}): React.JSX.Element {
  const derived = derive(thread, now)
  const first = firstName(thread.contactName)
  const displayMessage = derived.lastIncoming ?? derived.lastMessage
  const earlier = thread.messages.filter((message) => message.id !== displayMessage?.id).reverse()
  const unread = derived.unreadCount > 0
  const returnTo = returnLabel(derived.naturalState)
  const options = snoozeOptions(now)
  const showReply = derived.state === 'active' || derived.state === 'waiting'
  const showSnooze = derived.state === 'active' || derived.state === 'waiting'
  const showDone = derived.state !== 'settled'
  const [threadOpen, setThreadOpen] = useState(false)
  const [drag, setDrag] = useState(0)
  const [previewPointer, setPreviewPointer] = useState<{ x: number; y: number } | null>(null)
  const [snoozeIntent, setSnoozeIntent] = useState(false)
  const dragRef = useRef<{
    startX: number
    startY: number
    lastX: number
    lastY: number
    active: boolean
    value: number
  } | null>(null)
  const previewRef = useRef<{ anchorY: number; lastX: number; lastY: number } | null>(null)
  const snoozeIntentRef = useRef(false)
  const finishDragRef = useRef<(event?: { clientX: number; clientY: number }) => void>(() => {})
  const cancelDragRef = useRef<() => void>(() => {})
  const handlePointerCancelRef = useRef<() => void>(() => {})
  const closeSnoozeRef = useRef(onSnoozeClose)

  useEffect(() => {
    if (!snoozeOpen) return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('.snooze-menu, .snooze-trigger')) return
      onSnoozeClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [snoozeOpen, onSnoozeClose])

  useEffect(() => {
    finishDragRef.current = finishDrag
    cancelDragRef.current = cancelDrag
    handlePointerCancelRef.current = handlePointerCancel
  })

  useEffect(() => {
    closeSnoozeRef.current = onSnoozeClose
  })

  useEffect(() => {
    if (!snoozeIntent) return
    // Pointer capture can be lost when the portaled menu takes focus. Listen on
    // the document so releasing over the menu still finishes the gesture.
    const onPointerUp = (event: PointerEvent): void => {
      finishDragRef.current(event)
    }
    const onPointerCancel = (): void => {
      handlePointerCancelRef.current()
    }
    const onWindowBlur = (): void => {
      cancelDragRef.current()
    }
    document.addEventListener('pointerup', onPointerUp)
    document.addEventListener('pointercancel', onPointerCancel)
    window.addEventListener('blur', onWindowBlur)
    return () => {
      document.removeEventListener('pointerup', onPointerUp)
      document.removeEventListener('pointercancel', onPointerCancel)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [snoozeIntent])

  useEffect(() => {
    return () => {
      if (!previewRef.current && !snoozeIntentRef.current) return
      previewRef.current = null
      snoozeIntentRef.current = false
      closeSnoozeRef.current()
    }
  }, [])

  function handlePointerDown(event: React.PointerEvent<HTMLElement>): void {
    if (event.button !== 0) return
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.closest('button, a, textarea, input, summary, label')) return
    snoozeIntentRef.current = false
    setSnoozeIntent(false)
    previewRef.current = null
    setPreviewPointer(null)
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      active: false,
      value: 0
    }
  }

  function handlePointerMove(event: React.PointerEvent<HTMLElement>): void {
    const state = dragRef.current
    if (!state) return
    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (!state.active) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return
      state.active = true
      event.currentTarget.setPointerCapture(event.pointerId)
      window.getSelection()?.removeAllRanges()
    }
    const movingLeft = dx < state.value
    state.value = dx
    state.lastX = event.clientX
    state.lastY = event.clientY
    // Moving into the portaled menu must not read as swiping back to cancel.
    // Hold the card and menu still while the pointer is over the menu.
    if (previewRef.current && menuChoiceAt(event.clientX, event.clientY)) {
      previewRef.current.lastX = event.clientX
      previewRef.current.lastY = event.clientY
      setPreviewPointer({ x: event.clientX, y: event.clientY })
      return
    }
    setDrag(dx)
    if (dx < -SNOOZE_PREVIEW_THRESHOLD) {
      if (!snoozeIntentRef.current) {
        snoozeIntentRef.current = true
        setSnoozeIntent(true)
      }
      if (!previewRef.current) {
        previewRef.current = {
          anchorY: event.clientY,
          lastX: event.clientX,
          lastY: event.clientY
        }
        onSnoozePreview({ x: event.clientX, y: event.clientY, kind: 'pointer' })
      } else {
        if (movingLeft) previewRef.current.anchorY = event.clientY
        previewRef.current.lastX = event.clientX
        previewRef.current.lastY = event.clientY
        onSnoozePreview({
          x: event.clientX,
          y: previewRef.current.anchorY,
          kind: 'pointer'
        })
      }
      setPreviewPointer({ x: event.clientX, y: event.clientY })
    } else if (previewRef.current) {
      previewRef.current = null
      setPreviewPointer(null)
      onSnoozeClose()
    }
  }

  function menuChoiceAt(x: number, y: number): { target: HTMLButtonElement | null } | null {
    const menu = document.querySelector<HTMLElement>('.snooze-menu')
    if (!menu) return null
    const rect = menu.getBoundingClientRect()
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null
    const optionButtons = Array.from(menu.querySelectorAll<HTMLButtonElement>('.snooze-option'))
    const under = optionButtons.find((option) => {
      const optionRect = option.getBoundingClientRect()
      return (
        x >= optionRect.left &&
        x <= optionRect.right &&
        y >= optionRect.top &&
        y <= optionRect.bottom
      )
    })
    const focused = document.activeElement
    const highlighted =
      focused instanceof HTMLElement ? focused.closest<HTMLButtonElement>('.snooze-option') : null
    const pointerOver = menu.querySelector<HTMLButtonElement>('.snooze-option.pointer-over')
    return { target: under ?? pointerOver ?? highlighted ?? optionButtons[0] ?? null }
  }

  function finishDrag(event?: { clientX: number; clientY: number }): void {
    const state = dragRef.current
    const preview = previewRef.current
    const intent = snoozeIntentRef.current
    if (!state && !preview && !intent) return

    const x = event?.clientX ?? state?.lastX ?? preview?.lastX ?? 0
    const y = event?.clientY ?? state?.lastY ?? preview?.lastY ?? 0
    const choice = intent || preview ? menuChoiceAt(x, y) : null

    dragRef.current = null
    previewRef.current = null
    snoozeIntentRef.current = false
    setSnoozeIntent(false)
    setPreviewPointer(null)

    if (choice) {
      choice.target?.click()
      onSnoozeClose()
      setDrag(0)
      return
    }
    if (state?.active && state.value > SWIPE_THRESHOLD && !intent) {
      onSettle()
      setDrag(0)
      return
    }
    if (intent || preview) {
      onSnoozeClose()
      window.requestAnimationFrame(() => setDrag(0))
      return
    }
    setDrag(0)
  }

  function cancelDrag(): void {
    const state = dragRef.current
    const hadSnooze = snoozeIntentRef.current || previewRef.current !== null
    if (!state && !hadSnooze) return
    dragRef.current = null
    previewRef.current = null
    snoozeIntentRef.current = false
    setSnoozeIntent(false)
    setPreviewPointer(null)
    if (hadSnooze) {
      onSnoozeClose()
      window.requestAnimationFrame(() => setDrag(0))
      return
    }
    setDrag(0)
  }

  function handlePointerCancel(): void {
    const state = dragRef.current
    const x = state?.lastX ?? previewRef.current?.lastX ?? 0
    const y = state?.lastY ?? previewRef.current?.lastY ?? 0
    if ((snoozeIntentRef.current || previewRef.current) && menuChoiceAt(x, y)) {
      finishDrag({ clientX: x, clientY: y })
      return
    }
    cancelDrag()
  }

  const transform = drag
    ? `translateX(${drag}px) rotate(${drag * 0.012}deg)`
    : 'translateX(0) rotate(0deg)'

  return (
    <div className={`swipe-shell${drag ? ' dragging' : ''}`}>
      <div
        className="swipe-action swipe-left"
        style={{ opacity: drag > 0 && !snoozeIntent ? Math.min(drag / 110, 1) : 0 }}
        aria-hidden="true"
      >
        <Check size={20} strokeWidth={2.4} />
        <span>Done</span>
      </div>
      <div
        className="swipe-action swipe-right"
        style={{ opacity: drag < 0 ? Math.min(-drag / 110, 1) : 0 }}
        aria-hidden="true"
      >
        <AlarmClock size={20} strokeWidth={2} />
        <span>Snooze…</span>
      </div>

      <article
        className="mail-card"
        style={{ transform }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={handlePointerCancel}
        aria-label={`Conversation with ${thread.contactName}: ${thread.subject}`}
      >
        <div className="card-head">
          <span className={`why-pill state-${derived.state}`}>
            <StateIcon state={derived.state} size={13} />
            {cardReason(thread, derived, now)}
          </span>
          <div className="card-head-right">
            <span className="thread-meta">
              {thread.messages.length} {plural(thread.messages.length, 'message')}
              {unread && (
                <>
                  <span className="meta-sep">·</span>
                  <strong>{derived.unreadCount} unread</strong>
                </>
              )}
            </span>
            {unread && (
              <button type="button" className="mark-read" onClick={onMarkRead}>
                Mark read <Kbd>M</Kbd>
              </button>
            )}
          </div>
        </div>

        <h1 className="subject">{thread.subject}</h1>

        {displayMessage && (
          <>
            <div className="sender">
              <Avatar name={thread.contactName} color={thread.color} size={38} />
              <div className="sender-copy">
                <span className="sender-name">
                  {thread.contactName}
                  {thread.important && (
                    <Flag
                      size={12}
                      strokeWidth={2.2}
                      className="important-flag"
                      aria-label="Important"
                    />
                  )}
                </span>
                <span className="sender-email">{thread.contactEmail}</span>
              </div>
              <div className="sender-when">
                <span>to me</span>
                <span>{messageWhen(displayMessage.at, now)}</span>
              </div>
            </div>

            <div className={`message-body${unread ? ' is-new' : ''}`}>
              {displayMessage.body.split('\n\n').map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
          </>
        )}

        {(derived.state === 'waiting' ||
          (derived.state === 'snoozed' && derived.naturalState === 'waiting')) &&
          derived.lastOutgoing && (
            <div className="your-reply">
              <div className="your-reply-head">
                <CornerUpLeft size={13} strokeWidth={2} aria-hidden="true" />
                <span>
                  {derived.lastOutgoing.source === 'other-device' ? 'Your message' : 'Your reply'} ·{' '}
                  {messageWhen(derived.lastOutgoing.at, now)} · waiting on {first}
                </span>
                {derived.lastOutgoing.source === 'other-device' && (
                  <span className="source-tag">from iPhone</span>
                )}
              </div>
              <p>{derived.lastOutgoing.body}</p>
            </div>
          )}

        {earlier.length > 0 && (
          <div className="earlier">
            <button
              type="button"
              className="earlier-toggle"
              onClick={() => setThreadOpen((open) => !open)}
              aria-expanded={threadOpen}
            >
              <ChevronDown
                size={13}
                strokeWidth={2}
                className={threadOpen ? 'rotated' : ''}
                aria-hidden="true"
              />
              {threadOpen ? 'Hide' : 'Show'} {earlier.length} earlier{' '}
              {plural(earlier.length, 'message')}
              <span className="earlier-when">
                · oldest {messageWhen(earlier[earlier.length - 1].at, now)}
              </span>
            </button>
            {threadOpen && (
              <div className="earlier-list">
                {[...earlier].reverse().map((message) => {
                  const fromMe = message.from === 'me'
                  return (
                    <div className="earlier-message" key={message.id}>
                      <Avatar
                        name={fromMe ? 'Alex Rivera' : thread.contactName}
                        color={fromMe ? '#2F4A3A' : thread.color}
                        size={24}
                      />
                      <div className="earlier-message-copy">
                        <div className="earlier-message-head">
                          <strong>{fromMe ? 'You' : thread.contactName}</strong>
                          {message.source === 'other-device' && (
                            <span className="source-tag">from iPhone</span>
                          )}
                          <span>{messageWhen(message.at, now)}</span>
                        </div>
                        <p>{message.body}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {replyOpen && (
          <div className="composer">
            <div className="composer-head">
              <span>
                {derived.state === 'waiting' ? `Follow up with ${first}` : `Reply to ${first}`}
              </span>
              <button
                type="button"
                className="composer-close"
                onClick={onReplyClose}
                aria-label="Close reply"
              >
                <X size={13} strokeWidth={2} aria-hidden="true" />
                <span>Esc</span>
              </button>
            </div>
            <textarea
              autoFocus
              value={draft}
              onChange={(event) => onDraft(event.target.value)}
              placeholder={`Reply to ${first}…`}
              rows={4}
              aria-label={`Reply to ${first}`}
            />
            <div className="composer-foot">
              <span className="composer-hint">
                <Kbd>⌘</Kbd>
                <Kbd>↵</Kbd> to send
              </span>
              <div className="composer-actions">
                <button type="button" className="btn ghost" onClick={onReplyClose}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn primary small"
                  onClick={onSend}
                  disabled={!draft.trim()}
                >
                  <Send size={13} strokeWidth={2} aria-hidden="true" />
                  {derived.state === 'waiting' ? 'Send follow-up' : 'Send reply'}
                </button>
              </div>
            </div>
          </div>
        )}

        {showDone && (
          <div className={`settle-note${unread ? ' warn' : ''}`}>
            {unread ? (
              <Archive size={13} strokeWidth={1.9} aria-hidden="true" />
            ) : (
              <Check size={13} strokeWidth={2} aria-hidden="true" />
            )}
            <span>{settleNote(thread, derived)}</span>
          </div>
        )}

        <div className="card-actions-wrap">
          <div className="card-actions">
            {showReply && !replyOpen && (
              <button type="button" className="btn primary" onClick={onReplyOpen}>
                {derived.state === 'waiting' ? 'Follow up' : 'Reply'}
                <Kbd>R</Kbd>
              </button>
            )}
            {derived.state === 'snoozed' && (
              <button type="button" className="btn primary" onClick={onWake}>
                Wake now
                <Kbd>W</Kbd>
              </button>
            )}
            {derived.state === 'settled' && (
              <button type="button" className="btn primary" onClick={onReopen}>
                Reopen
                <Kbd>O</Kbd>
              </button>
            )}
            {showSnooze && (
              <button
                type="button"
                className="btn snooze-trigger"
                onClick={(event) => {
                  if (snoozeOpen) {
                    onSnoozeClose()
                    return
                  }
                  const rect = event.currentTarget.getBoundingClientRect()
                  onSnoozeOpen({
                    x: rect.left,
                    y: rect.bottom,
                    kind: 'trigger',
                    triggerTop: rect.top
                  })
                }}
                aria-expanded={snoozeOpen}
              >
                <AlarmClock size={14} strokeWidth={1.9} aria-hidden="true" />
                Snooze…
                <Kbd>S</Kbd>
              </button>
            )}
            {showDone && (
              <button type="button" className="btn done" onClick={onSettle}>
                <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                Done
                <Kbd>E</Kbd>
              </button>
            )}
          </div>
        </div>

        <div className="card-rule">
          <span>{whyText(thread, derived, now)}</span>
        </div>
      </article>
      {snoozeOpen && snoozeAnchor && (
        <SnoozeMenu
          anchor={snoozeAnchor}
          pointer={previewPointer}
          options={options}
          returnTo={returnTo}
          naturalState={derived.naturalState}
          onSnooze={onSnooze}
          onClose={onSnoozeClose}
        />
      )}
    </div>
  )
}
