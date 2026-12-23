import { useMemo, useRef, useState, type ComponentPropsWithoutRef, type KeyboardEvent } from 'react'
import {
  AlarmClock,
  Check,
  ChevronDown,
  Ellipsis,
  Flag,
  Forward,
  Mail,
  MailOpen,
  Reply,
  ReplyAll,
  RotateCcw,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  Undo2,
  type LucideIcon
} from 'lucide-react'
import { useReaction } from '../hooks/useReaction'
import { useSubscription } from '../hooks/useSubscription'
import type {
  ThreadSummary,
  EmailDetail as EmailDetailData,
  EmailThread,
  MailLabel,
  MailFolder
} from '../../../shared/types'
import { errorMessage, readerDateLabel, senderNameOf } from '../lib/format'
import { SNOOZE_FOLDERS } from '../lib/folderViews'
import { ThreadReplyComposer, type ThreadReplyComposerHandle } from './ThreadReplyComposer'
import { MessageAttachments } from './MessageAttachments'
import { sanitizeEmailHtml } from '../lib/emailHtml'

const REPORT_SPAM_FOLDERS: MailFolder[] = ['inbox', 'all', 'starred', 'label']
type ReaderMenu = { kind: 'labels' | 'more' }

type EmailDetailProps = {
  thread: ThreadSummary
  folder: MailFolder
  labels: MailLabel[]
  sessionSignal: AbortSignal
  onThreadRemoved: (threadId: string) => void
  onRestore: () => void
  onComposerClosed: () => void
  onTriageAction: (action: 'settle' | 'snooze' | 'unsnooze', at?: number) => Promise<void>
  preview?: boolean
  waiting?: boolean
  onThreadReadChanged: (threadId: string, unread: boolean) => void
  onThreadStarChanged: (threadId: string, starred: boolean) => void
  onThreadLabelChanged: (threadId: string, labelId: string, applied: boolean) => void
}

function fitFrame(frame: HTMLIFrameElement): void {
  const doc = frame.contentDocument
  if (!doc) return
  frame.style.height = '0px'
  const height = Math.max(doc.body?.scrollHeight ?? 0, doc.documentElement?.scrollHeight ?? 0)
  frame.style.height = `${height}px`
}

function ReaderTool({
  icon: Icon,
  label,
  tip,
  shortcut,
  className,
  ...props
}: ComponentPropsWithoutRef<'button'> & {
  icon: LucideIcon
  label: string
  tip: string
  shortcut: string
}): React.JSX.Element {
  return (
    <button
      {...props}
      type="button"
      className={`reader-tool${className ? ` ${className}` : ''}`}
      aria-label={label}
      data-tooltip={tip}
      aria-keyshortcuts={shortcut}
    >
      <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
}

function ThreadMessage({
  message,
  expanded,
  latest,
  onToggle
}: {
  message: EmailDetailData
  expanded: boolean
  latest: boolean
  onToggle: () => void
}): React.JSX.Element {
  const sanitizedHtml = useMemo(() => sanitizeEmailHtml(message.bodyHtml ?? ''), [message.bodyHtml])
  const sender = senderNameOf(message.from) || 'Unknown sender'
  const address = message.from.match(/<([^>]+)>$/)?.[1]
  const initials = sender
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase()
  const recipients = [
    ['To', message.to],
    ['Cc', message.cc],
    ['Bcc', message.bcc],
    ['Reply-To', message.replyTo]
  ].filter(([, value]) => value)

  const emailDocument = `<!doctype html>
<html>
  <head>
    <style>
      html, body {
        margin: 0;
        overflow-y: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,"Helvetica Neue", Arial, sans-serif;
        color: #242722;
        font-size: 14px;
        line-height: 1.6;
      }
      html { overflow-x: auto; }
      /* Sender markup often carries huge intrinsic or authored sizes; like
         Gmail, cap images to the pane width and keep their aspect ratio,
         but never upscale small ones. !important beats sender styling,
         and tables are capped too: a layout table wants its authored
         width, which sizes the cell the img cap resolves against —
         without it a 3000px table still rendered the image at 3000px. */
      img {
        max-width: 100% !important;
        height: auto !important;
      }
      table {
        max-width: 100% !important;
      }
    </style>
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src https: http: data:; style-src 'unsafe-inline'; font-src https: data:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none';"
    >
  </head>
  <body>${sanitizedHtml}</body>
</html>`

  return (
    <article className={`reader-message${latest ? ' latest' : ''}`}>
      <button
        type="button"
        className="reader-message-toggle"
        onClick={onToggle}
        aria-expanded={expanded}
      >
        <span className="reader-avatar" aria-hidden="true">
          {initials}
        </span>
        <strong>{sender}</strong>
        <span className="reader-message-summary">
          {expanded ? (address !== sender ? address : '') : message.snippet}
        </span>
        <time title={message.date}>{readerDateLabel(message.date)}</time>
        <ChevronDown size={14} className="reader-message-chevron" aria-hidden="true" />
      </button>

      {expanded && (
        <div className="reader-message-content">
          {recipients.length > 0 && (
            <div className="reader-recipients">
              {recipients.map(([label, value]) => (
                <span key={label}>
                  {label}: {value}
                </span>
              ))}
            </div>
          )}
          {message.bodyHtml ? (
            <iframe
              title={`Email content ${message.id}`}
              sandbox="allow-same-origin"
              referrerPolicy="no-referrer"
              srcDoc={emailDocument}
              onLoad={(event) => {
                const frame = event.currentTarget
                fitFrame(frame)
                frame.contentDocument?.querySelectorAll('img').forEach((img) => {
                  if (!img.complete)
                    img.addEventListener('load', () => fitFrame(frame), { once: true })
                })
              }}
            />
          ) : message.bodyText ? (
            <pre>{message.bodyText}</pre>
          ) : (
            <div className="snippet">{message.snippet}</div>
          )}

          <MessageAttachments key={message.id} message={message} />
        </div>
      )}
    </article>
  )
}

export function EmailDetail({
  thread,
  folder,
  labels,
  sessionSignal,
  onThreadRemoved,
  onRestore,
  onComposerClosed,
  onTriageAction,
  preview,
  waiting,
  onThreadReadChanged,
  onThreadStarChanged,
  onThreadLabelChanged
}: EmailDetailProps): React.JSX.Element {
  const [threadData, setThreadData] = useState<EmailThread | null>(null)
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState<string | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  const replyApi = useRef<ThreadReplyComposerHandle | null>(null)

  const [archiving, setArchiving] = useState(false)
  const [archiveError, setArchiveError] = useState<string | null>(null)

  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [changingSpam, setChangingSpam] = useState(false)
  const [spamError, setSpamError] = useState<string | null>(null)

  const [changingSnooze, setChangingSnooze] = useState(false)
  const [snoozeError, setSnoozeError] = useState<string | null>(null)

  const [togglingRead, setTogglingRead] = useState(false)
  const [readError, setReadError] = useState<string | null>(null)

  const [togglingStar, setTogglingStar] = useState(false)
  const [starError, setStarError] = useState<string | null>(null)

  const [menu, setMenu] = useState<ReaderMenu | null>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const [togglingLabel, setTogglingLabel] = useState<string | null>(null)
  const [labelError, setLabelError] = useState<string | null>(null)

  const autoReadRef = useRef<string | null>(null)
  const canSettle = folder === 'inbox' || Boolean(waiting)
  useSubscription(menu !== null, () => {
    function closeOutside(event: PointerEvent): void {
      if (event.target instanceof Node && !toolbar.current?.contains(event.target)) setMenu(null)
    }
    document.addEventListener('pointerdown', closeOutside, true)
    return () => document.removeEventListener('pointerdown', closeOutside, true)
  })

  useReaction([thread.id, thread.unreadCount, preview], () => {
    if (preview || !thread.id || autoReadRef.current === thread.id) return
    autoReadRef.current = thread.id
    if (thread.unreadCount === 0) return
    window.api
      .modifyLabels({ kind: 'thread', id: thread.id, removeLabelIds: ['UNREAD'] })
      .then(() => onThreadReadChanged(thread.id, false))
      .catch(() => undefined)
  })

  async function handleToggleRead(): Promise<void> {
    if (togglingRead) return
    setTogglingRead(true)
    setReadError(null)
    const unread = thread.unreadCount > 0
    try {
      await window.api.modifyLabels({
        kind: 'thread',
        id: thread.id,
        ...(unread ? { removeLabelIds: ['UNREAD'] } : { addLabelIds: ['UNREAD'] })
      })
      onThreadReadChanged(thread.id, !unread)
    } catch (error) {
      setReadError(errorMessage(error))
    } finally {
      setTogglingRead(false)
    }
  }

  async function handleToggleStar(): Promise<void> {
    if (togglingStar) return
    setTogglingStar(true)
    setStarError(null)
    try {
      await window.api.modifyLabels({
        kind: 'thread',
        id: thread.id,
        ...(thread.starred ? { removeLabelIds: ['STARRED'] } : { addLabelIds: ['STARRED'] })
      })
      onThreadStarChanged(thread.id, !thread.starred)
    } catch (error) {
      setStarError(errorMessage(error))
    } finally {
      setTogglingStar(false)
    }
  }

  async function handleLabelToggle(label: MailLabel): Promise<void> {
    if (togglingLabel) return
    setTogglingLabel(label.id)
    setLabelError(null)
    const applied = (threadData?.labelIds ?? []).includes(label.id)
    try {
      await window.api.modifyLabels({
        kind: 'thread',
        id: thread.id,
        ...(applied ? { removeLabelIds: [label.id] } : { addLabelIds: [label.id] })
      })
      setThreadData((prev) =>
        prev
          ? {
              ...prev,
              labelIds: applied
                ? prev.labelIds.filter((id) => id !== label.id)
                : [...prev.labelIds, label.id]
            }
          : prev
      )
      onThreadLabelChanged(thread.id, label.id, !applied)
    } catch (error) {
      setLabelError(errorMessage(error))
    } finally {
      setTogglingLabel(null)
    }
  }

  async function loadThread(threadId: string, silent = false): Promise<void> {
    if (!silent) setThreadLoading(true)
    setThreadError(null)
    try {
      const result = await window.api.getThread(threadId)
      setThreadData(result)
      const latestId = result.messages[result.messages.length - 1]?.id
      setExpandedIds(new Set(latestId ? [latestId] : []))
    } catch (error) {
      setThreadError(errorMessage(error))
    } finally {
      if (!silent) setThreadLoading(false)
    }
  }

  useReaction([thread.id], () => {
    if (thread.id) void loadThread(thread.id)
  })

  const messages: EmailDetailData[] = threadData?.messages ?? []

  async function handleArchive(): Promise<void> {
    if (archiving) return
    setArchiving(true)
    setArchiveError(null)
    try {
      await onTriageAction('settle')
    } catch (error) {
      setArchiveError(errorMessage(error))
    } finally {
      setArchiving(false)
    }
  }

  async function handleDelete(): Promise<void> {
    if (deleting) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await window.api.modifyLabels({
        kind: 'thread',
        id: thread.id,
        addLabelIds: ['TRASH'],
        removeLabelIds: ['INBOX']
      })
      onThreadRemoved(thread.id)
    } catch (error) {
      setDeleteError(errorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  async function handleSetSpam(isSpam: boolean): Promise<void> {
    if (changingSpam) return
    setChangingSpam(true)
    setSpamError(null)
    try {
      await window.api.modifyLabels({
        kind: 'thread',
        id: thread.id,
        addLabelIds: [isSpam ? 'SPAM' : 'INBOX'],
        removeLabelIds: [isSpam ? 'INBOX' : 'SPAM']
      })
      onThreadRemoved(thread.id)
    } catch (error) {
      setSpamError(errorMessage(error))
    } finally {
      setChangingSpam(false)
    }
  }

  async function handleUnsnooze(): Promise<void> {
    if (changingSnooze) return
    setChangingSnooze(true)
    setSnoozeError(null)
    try {
      await onTriageAction('unsnooze')
    } catch (error) {
      setSnoozeError(errorMessage(error))
    } finally {
      setChangingSnooze(false)
    }
  }

  async function handleSnooze(): Promise<void> {
    if (changingSnooze) return
    setChangingSnooze(true)
    setSnoozeError(null)
    setMenu(null)
    try {
      await onTriageAction('snooze')
    } catch (error) {
      setSnoozeError(errorMessage(error))
    } finally {
      setChangingSnooze(false)
    }
  }

  function toggleMessage(id: string): void {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleMenu(kind: ReaderMenu['kind']): void {
    setMenu((current) => (current?.kind === kind ? null : { kind }))
  }

  function handleShortcut(event: KeyboardEvent<HTMLElement>): void {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.nativeEvent.isComposing ||
      event.repeat
    )
      return
    if (event.key === 'Escape' && menu) {
      event.preventDefault()
      toolbar.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus()
      setMenu(null)
      return
    }
    if (
      !(event.target instanceof HTMLElement) ||
      event.target.closest('input, textarea, select, [contenteditable]')
    )
      return
    const key = `${event.shiftKey ? 'Shift+' : ''}${event.key.toUpperCase()}`
    const action = toolbar.current?.querySelector<HTMLButtonElement>(
      `[aria-keyshortcuts="${CSS.escape(key)}"]`
    )
    if (action && !action.disabled) {
      event.preventDefault()
      action.click()
    }
  }

  const canDelete = !(['trash', 'drafts', 'spam', 'snoozed'] as const).some(
    (name) => name === folder
  )
  const canRestore = folder === 'trash'
  const canReport = REPORT_SPAM_FOLDERS.includes(folder)
  const unread = thread.unreadCount > 0

  return (
    <div className="reader-stage">
      <div className="reader-card">
        <header className="reader-card-header" tabIndex={0} onKeyDown={handleShortcut}>
          <h2>{thread.subject}</h2>
          <div className="reader-tools-wrap" ref={toolbar}>
            <div className="reader-tools-row">
              {SNOOZE_FOLDERS.includes(folder) && (
                <button
                  type="button"
                  className="reader-snooze-button"
                  aria-label="snooze"
                  aria-keyshortcuts="S"
                  data-tooltip="Snooze · S"
                  disabled={changingSnooze}
                  onClick={handleSnooze}
                >
                  <AlarmClock size={15} aria-hidden="true" />
                  Snooze
                </button>
              )}
              <div className="reader-tools" role="group" aria-label="Conversation actions">
                <div className="reader-tool-group">
                  <ReaderTool
                    icon={Reply}
                    label="reply"
                    tip="Reply · R"
                    shortcut="R"
                    disabled={!messages.length}
                    onClick={() => replyApi.current?.reply()}
                  />
                  <ReaderTool
                    icon={ReplyAll}
                    label="reply all"
                    tip="Reply all · Shift+R"
                    shortcut="Shift+R"
                    disabled={!messages.length}
                    onClick={() => replyApi.current?.replyAll()}
                  />
                  <ReaderTool
                    icon={Forward}
                    label="forward"
                    tip="Forward · F"
                    shortcut="F"
                    disabled={!messages.length}
                    onClick={() => replyApi.current?.forward()}
                  />
                </div>
                <div className="reader-tool-group">
                  <ReaderTool
                    icon={unread ? MailOpen : Mail}
                    label={unread ? 'mark as read' : 'mark as unread'}
                    tip={unread ? 'Mark read · U' : 'Mark unread · U'}
                    shortcut="U"
                    disabled={togglingRead}
                    onClick={handleToggleRead}
                  />
                  <ReaderTool
                    icon={Star}
                    label="Star conversation"
                    tip={thread.starred ? 'Unstar · A' : 'Star · A'}
                    shortcut="A"
                    aria-pressed={thread.starred}
                    disabled={togglingStar}
                    onClick={handleToggleStar}
                    className="reader-star"
                  />
                  {canSettle && (
                    <ReaderTool
                      icon={Check}
                      label="settle"
                      tip="Settle · E"
                      shortcut="E"
                      disabled={archiving}
                      onClick={handleArchive}
                      className="reader-settle"
                    />
                  )}
                  {folder === 'snoozed' && (
                    <ReaderTool
                      icon={RotateCcw}
                      label="unsnooze"
                      tip="Unsnooze · S"
                      shortcut="S"
                      disabled={changingSnooze}
                      onClick={handleUnsnooze}
                    />
                  )}
                  {canRestore && (
                    <ReaderTool
                      icon={Undo2}
                      label="restore"
                      tip="Restore to Inbox · V"
                      shortcut="V"
                      onClick={onRestore}
                      className="reader-restore"
                    />
                  )}
                </div>
                <div className="reader-tool-group">
                  <ReaderTool
                    icon={Tag}
                    label="Labels"
                    tip="Labels · L"
                    shortcut="L"
                    disabled={threadLoading || Boolean(threadError)}
                    aria-expanded={menu?.kind === 'labels'}
                    onClick={() => toggleMenu('labels')}
                  />
                  {(canDelete || canReport || folder === 'spam') && (
                    <ReaderTool
                      icon={Ellipsis}
                      label="More actions"
                      tip="More actions · M"
                      shortcut="M"
                      aria-expanded={menu?.kind === 'more'}
                      onClick={() => toggleMenu('more')}
                    />
                  )}
                </div>
              </div>
            </div>
            {menu?.kind === 'labels' && (
              <div className="reader-popover" role="group" aria-label="Apply labels">
                {!threadData ? (
                  <p role="status">Loading labels…</p>
                ) : labels.length === 0 ? (
                  <p>No user labels yet.</p>
                ) : (
                  labels.map((label) => (
                    <label key={label.id} className="labels-menu-item">
                      <input
                        type="checkbox"
                        checked={threadData.labelIds.includes(label.id)}
                        disabled={togglingLabel === label.id}
                        onChange={() => handleLabelToggle(label)}
                      />
                      <span
                        className="labels-menu-dot"
                        style={{ background: label.color?.background ?? '#d9d9d9' }}
                      />
                      {label.name}
                    </label>
                  ))
                )}
              </div>
            )}
            {menu?.kind === 'more' && (
              <div className="reader-popover" role="group" aria-label="More conversation actions">
                {canDelete && (
                  <button type="button" disabled={deleting} onClick={handleDelete}>
                    <Trash2 size={15} aria-hidden="true" /> delete
                  </button>
                )}
                {canReport && (
                  <button type="button" disabled={changingSpam} onClick={() => handleSetSpam(true)}>
                    <Flag size={15} aria-hidden="true" /> report spam
                  </button>
                )}
                {folder === 'spam' && (
                  <button
                    type="button"
                    disabled={changingSpam}
                    onClick={() => handleSetSpam(false)}
                  >
                    <ShieldCheck size={15} aria-hidden="true" /> not spam
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {threadLoading ? (
          <p className="reader-status" role="status">
            Loading email...
          </p>
        ) : threadError ? (
          <p role="alert">{threadError}</p>
        ) : messages.length > 0 ? (
          <div className="reader-messages">
            {messages.length > 1 && (
              <p className="reader-thread-count">{messages.length} messages in conversation</p>
            )}
            {messages.map((message, index) => (
              <ThreadMessage
                key={message.id}
                message={message}
                expanded={expandedIds.has(message.id)}
                latest={index === messages.length - 1}
                onToggle={() => toggleMessage(message.id)}
              />
            ))}
          </div>
        ) : (
          <div className="snippet">{thread.snippet}</div>
        )}

        {labelError && <p role="alert">{labelError}</p>}
        {archiveError && <p role="alert">{archiveError}</p>}
        {deleteError && <p role="alert">{deleteError}</p>}
        {spamError && <p role="alert">{spamError}</p>}
        {snoozeError && <p role="alert">{snoozeError}</p>}
        {readError && <p role="alert">{readError}</p>}
        {starError && <p role="alert">{starError}</p>}
        <ThreadReplyComposer
          ref={replyApi}
          thread={thread}
          messages={messages}
          userEmail={threadData?.userEmail ?? ''}
          sessionSignal={sessionSignal}
          onSent={(threadId) => {
            if (threadId) void loadThread(threadId, true)
          }}
          onClosed={onComposerClosed}
        />
      </div>
    </div>
  )
}
