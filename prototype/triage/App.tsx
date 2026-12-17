import { useEffect, useMemo, useRef, useState } from 'react'
import { MailPlus, Search, SlidersHorizontal } from 'lucide-react'
import type { Demo, Section, Thread, ThreadState } from './state'
import {
  advance,
  appendIncoming,
  appendOutgoing,
  createIncomingThread,
  derive,
  markRead,
  reopenThread,
  seedDemo,
  settleThread,
  snoozeOptions,
  snoozeThread,
  threadsFor,
  wakeThread
} from './state'
import { clockDate, firstName, plural, time, until } from './format'
import { emptyBody, emptyTitle, headerPolicy, returnLabel, stateLabel } from './copy'
import { Sidebar } from './Sidebar'
import { MailCard } from './MailCard'
import type { SnoozeAnchor } from './SnoozeMenu'
import { DemoPanel } from './DemoPanel'
import { Shortcuts } from './Shortcuts'
import { Toast, type ToastData } from './Toast'
import { Kbd, StateIcon } from './ui'

interface UndoSnapshot {
  threads: Thread[]
  now: number
  section: Section
  focusedId: string | null
  query: string
}

const ADVANCE_LABELS: Record<number, string> = {
  [15 * 60 * 1000]: '15m',
  [60 * 60 * 1000]: '1h',
  [4 * 60 * 60 * 1000]: '4h',
  [24 * 60 * 60 * 1000]: '1d'
}

function keyboardSnoozeAnchor(): SnoozeAnchor {
  const trigger = document.querySelector<HTMLElement>('.snooze-trigger')
  if (trigger) {
    const rect = trigger.getBoundingClientRect()
    return { x: rect.left, y: rect.bottom, kind: 'trigger', triggerTop: rect.top }
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2, kind: 'pointer' }
}

export default function App(): React.JSX.Element {
  const [demo, setDemo] = useState<Demo>(seedDemo)
  const [section, setSection] = useState<Section>('active')
  const [query, setQuery] = useState('')
  const [focusedId, setFocusedId] = useState<string | null>('dana-finch')
  const [replyOpen, setReplyOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [snoozeAnchor, setSnoozeAnchor] = useState<SnoozeAnchor | null>(null)
  const [demoOpen, setDemoOpenState] = useState(false)
  const demoOpenRef = useRef(false)
  const [keysOpen, setKeysOpen] = useState(false)
  const [toast, setToast] = useState<ToastData | null>(null)
  const [undo, setUndo] = useState<UndoSnapshot | null>(null)
  const [newMailIndex, setNewMailIndex] = useState(0)
  const toastId = useRef(0)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {})

  function setDemoOpen(next: boolean | ((open: boolean) => boolean)): void {
    const value = typeof next === 'function' ? next(demoOpenRef.current) : next
    demoOpenRef.current = value
    setDemoOpenState(value)
  }

  const now = demo.now
  const snoozeOpen = snoozeAnchor !== null
  const searching = query.trim().length > 0
  const view: Section = searching ? 'search' : section
  const list = useMemo(
    () => threadsFor(demo.threads, view, now, query),
    [demo.threads, view, now, query]
  )
  const focused = list.find((thread) => thread.id === focusedId) ?? list[0] ?? null
  const focusedDerived = focused ? derive(focused, now) : null
  const focusedIndex = focused ? list.findIndex((thread) => thread.id === focused.id) : -1

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => {
      setToast(null)
      setUndo(null)
    }, 6000)
    return () => window.clearTimeout(timer)
  }, [toast])

  function notify(message: string, tone: ToastData['tone'] = 'default'): void {
    setUndo(null)
    setToast({ id: ++toastId.current, message, tone, undo: false })
  }

  function snapshot(): UndoSnapshot {
    return {
      threads: demo.threads,
      now: demo.now,
      section,
      focusedId: focused?.id ?? null,
      query
    }
  }

  function commit(
    nextThreads: Thread[],
    updated: Thread,
    message: string,
    options: {
      undo?: boolean
      tone?: ToastData['tone']
      mode?: 'destination' | 'next' | 'stay'
    } = {}
  ): void {
    const previous = snapshot()
    const undoable = options.undo !== false
    const mode = options.mode ?? 'destination'
    setDemo({ ...demo, threads: nextThreads })

    let nextSection: Section = section
    let nextFocusId: string | null = updated.id
    if (mode === 'destination') {
      nextSection = derive(updated, now).state
      setQuery('')
    } else if (mode === 'next') {
      const base: Section = searching ? 'search' : section
      const nextList = threadsFor(nextThreads, base, now, searching ? query : '')
      if (nextList.length === 0) {
        nextFocusId = null
      } else {
        const index = Math.min(Math.max(focusedIndex, 0), nextList.length - 1)
        nextFocusId = nextList[index].id
      }
    }

    setSection(nextSection)
    setFocusedId(nextFocusId)
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(null)
    setUndo(undoable ? previous : null)
    setToast({
      id: ++toastId.current,
      message,
      tone: options.tone ?? 'default',
      undo: undoable
    })
  }

  function replaceThread(updated: Thread): Thread[] {
    return demo.threads.map((thread) => (thread.id === updated.id ? updated : thread))
  }

  function selectSection(next: ThreadState): void {
    setQuery('')
    setSection(next)
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(null)
    const first = threadsFor(demo.threads, next, now, '')[0]
    setFocusedId(first?.id ?? null)
  }

  function selectThread(thread: Thread): void {
    if (!searching) setSection(derive(thread, now).state)
    setFocusedId(thread.id)
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(null)
  }

  function move(delta: number): void {
    if (list.length === 0) return
    const index = focused ? list.findIndex((thread) => thread.id === focused.id) : -1
    const nextIndex = index < 0 ? 0 : (index + delta + list.length) % list.length
    setFocusedId(list[nextIndex].id)
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(null)
  }

  function openReply(): void {
    if (!focusedDerived) return
    if (focusedDerived.state !== 'active' && focusedDerived.state !== 'waiting') return
    setSnoozeAnchor(null)
    setDraft('')
    setReplyOpen(true)
  }

  function toggleSnooze(anchor?: SnoozeAnchor): void {
    if (!focusedDerived) return
    if (focusedDerived.state !== 'active' && focusedDerived.state !== 'waiting') return
    setReplyOpen(false)
    setDraft('')
    if (snoozeOpen) {
      setSnoozeAnchor(null)
      return
    }
    setSnoozeAnchor(anchor ?? keyboardSnoozeAnchor())
  }

  function previewSnooze(anchor: SnoozeAnchor): void {
    if (!focusedDerived) return
    if (focusedDerived.state !== 'active' && focusedDerived.state !== 'waiting') return
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(anchor)
  }

  function sendReply(): void {
    if (!focused || !focusedDerived || !draft.trim()) return
    const first = firstName(focused.contactName)
    const wasWaiting = focusedDerived.state === 'waiting'
    const updated = appendOutgoing(focused, draft.trim(), now)
    commit(
      replaceThread(updated),
      updated,
      wasWaiting
        ? `Follow-up sent · still waiting on ${first}`
        : `Reply sent · now waiting on ${first}`,
      { tone: 'success', mode: wasWaiting ? 'stay' : 'next' }
    )
  }

  function settleCurrent(): void {
    if (!focused || !focusedDerived || focusedDerived.state === 'settled') return
    const updated = settleThread(focused, now)
    const unread = focusedDerived.unreadCount
    const messages = `${focused.messages.length} ${plural(focused.messages.length, 'message')}`
    const suffix = unread > 0 ? `, ${unread} unread` : ''
    commit(replaceThread(updated), updated, `Settled “${focused.subject}” · ${messages}${suffix}`, {
      tone: 'success',
      mode: 'next'
    })
  }

  function snoozeCurrent(at: number): void {
    if (!focused) return
    const updated = snoozeThread(focused, at)
    const returnTo = returnLabel(derive(updated, now).naturalState)
    commit(
      replaceThread(updated),
      updated,
      `Snoozed until ${until(at, now)} · returns to ${returnTo}`,
      { mode: 'next' }
    )
  }

  function wakeCurrent(): void {
    if (!focused || !focusedDerived || focusedDerived.state !== 'snoozed') return
    const updated = wakeThread(focused)
    const next = derive(updated, now).state
    commit(
      replaceThread(updated),
      updated,
      `Woke “${focused.subject}” · back in ${next === 'waiting' ? 'Waiting' : 'Active'}`,
      { tone: 'success', mode: 'next' }
    )
  }

  function reopenCurrent(): void {
    if (!focused || !focusedDerived || focusedDerived.state !== 'settled') return
    const updated = reopenThread(focused)
    const next = derive(updated, now).state
    commit(
      replaceThread(updated),
      updated,
      `Reopened · back in ${next === 'waiting' ? 'Waiting' : 'Active'}`,
      { mode: 'next' }
    )
  }

  function markCurrentRead(): void {
    if (!focused || !focusedDerived || focusedDerived.unreadCount === 0) return
    const updated = markRead(focused, now)
    commit(replaceThread(updated), updated, 'Marked read · no longer new', { mode: 'stay' })
  }

  function receiveReply(): void {
    if (!focused || !focusedDerived) return
    const before = focusedDerived.state
    const first = firstName(focused.contactName)
    const updated = appendIncoming(focused, focused.replyBody, now)
    const message =
      before === 'waiting'
        ? `New reply from ${first} · moved to Active`
        : before === 'settled'
          ? `Reactivated · new reply from ${first}`
          : before === 'snoozed'
            ? `Woke early · new reply from ${first}`
            : `New reply from ${first} · Active`
    commit(replaceThread(updated), updated, message, { tone: 'success', mode: 'destination' })
  }

  function sendFromPhone(): void {
    if (!focused || !focusedDerived) return
    const before = focusedDerived.state
    const updated = appendOutgoing(
      focused,
      "Sent from my iPhone.\n\nQuick follow-up before I forget — I'll send the full note when I'm back at my desk.",
      now,
      'other-device'
    )
    if (before === 'settled') {
      commit(replaceThread(updated), updated, 'Sent from iPhone · Settled unchanged', {
        mode: 'stay'
      })
      return
    }
    if (before === 'snoozed') {
      commit(replaceThread(updated), updated, 'Sent from iPhone · Snoozed unchanged · no wake', {
        mode: 'stay'
      })
      return
    }
    commit(
      replaceThread(updated),
      updated,
      before === 'active'
        ? 'Sent from iPhone · counted as your reply → Waiting'
        : 'Sent from iPhone · still Waiting',
      { mode: 'destination' }
    )
  }

  function newMail(): void {
    const thread = createIncomingThread(now, newMailIndex)
    setNewMailIndex((index) => index + 1)
    commit([...demo.threads, thread], thread, `New mail from ${thread.contactName} · Active`, {
      tone: 'success',
      mode: 'destination'
    })
  }

  function advanceClock(ms: number): void {
    const result = advance(demo, ms)
    const delta = ADVANCE_LABELS[ms] ?? 'time'
    setDemo(result.demo)
    setUndo(null)
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(null)

    let nextSection = section
    let nextFocusId = focused?.id ?? null
    if (!searching && section === 'snoozed') {
      if (focused) {
        const after = result.demo.threads.find((thread) => thread.id === focused.id)
        if (after) {
          const stateAfter = derive(after, result.demo.now).state
          if (stateAfter !== 'snoozed') {
            nextSection = stateAfter
            nextFocusId = after.id
          }
        }
      } else if (result.woke.length > 0) {
        const woken = result.woke[0]
        nextSection = derive(woken, result.demo.now).state
        nextFocusId = woken.id
      }
    }
    setSection(nextSection)
    setFocusedId(nextFocusId)

    if (result.woke.length === 0) {
      notify(`Clock +${delta} · no snoozes due`)
      return
    }
    if (result.woke.length === 1) {
      const woken = result.woke[0]
      const target = derive(woken, result.demo.now).state
      notify(
        `Clock +${delta} · ${woken.contactName}'s snooze ended → ${stateLabel(target)}`,
        'success'
      )
      return
    }
    notify(`Clock +${delta} · ${result.woke.length} snoozes ended`, 'success')
  }

  function undoLast(): void {
    if (!undo) return
    setDemo({ now: undo.now, threads: undo.threads })
    setSection(undo.section)
    setFocusedId(undo.focusedId)
    setQuery(undo.query)
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(null)
    setUndo(null)
    setToast({ id: ++toastId.current, message: 'Undone', tone: 'default', undo: false })
  }

  function resetDemo(): void {
    const fresh = seedDemo()
    setDemo(fresh)
    setSection('active')
    setFocusedId('dana-finch')
    setQuery('')
    setReplyOpen(false)
    setDraft('')
    setSnoozeAnchor(null)
    setDemoOpen(false)
    setKeysOpen(false)
    setNewMailIndex(0)
    setUndo(null)
    setToast({
      id: ++toastId.current,
      message: `Demo reset · ${fresh.threads.length} threads restored`,
      tone: 'default',
      undo: false
    })
  }

  function handleKeyDown(event: KeyboardEvent): void {
    const target = event.target
    const typing =
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    const mod = event.metaKey || event.ctrlKey

    if (target instanceof Element && target.closest('.snooze-menu')) return

    if (keysOpen) {
      if (event.key === 'Escape' || event.key === '?') {
        event.preventDefault()
        setKeysOpen(false)
      }
      return
    }

    if (event.key === 'Escape' && demoOpenRef.current) {
      event.preventDefault()
      setDemoOpen(false)
      return
    }

    if (event.key === 'Escape') {
      if (snoozeOpen) {
        setSnoozeAnchor(null)
        return
      }
      if (replyOpen) {
        setReplyOpen(false)
        setDraft('')
        return
      }
      if (target instanceof HTMLInputElement && query) {
        setQuery('')
        return
      }
      return
    }

    if (typing) {
      if (mod && event.key === 'Enter' && replyOpen) {
        event.preventDefault()
        sendReply()
      }
      return
    }

    if (mod) {
      if (event.key.toLowerCase() === 'z' && undo) {
        event.preventDefault()
        undoLast()
      }
      return
    }

    if (event.key === '?') {
      event.preventDefault()
      setKeysOpen(true)
      setDemoOpen(false)
      setSnoozeAnchor(null)
      return
    }
    if (event.key === 'd' || event.key === 'D') {
      event.preventDefault()
      setDemoOpen((open) => !open)
      setSnoozeAnchor(null)
      return
    }
    if (event.key === '/') {
      event.preventDefault()
      searchRef.current?.focus()
      return
    }
    if (event.key === 'j' || event.key === 'ArrowDown') {
      event.preventDefault()
      move(1)
      return
    }
    if (event.key === 'k' || event.key === 'ArrowUp') {
      event.preventDefault()
      move(-1)
      return
    }
    if (snoozeOpen) {
      const index = Number(event.key) - 1
      const options = snoozeOptions(now)
      if (index >= 0 && index < options.length) {
        event.preventDefault()
        snoozeCurrent(options[index].at)
        return
      }
    }
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault()
      openReply()
      return
    }
    if (event.key === 's' || event.key === 'S' || event.key === 'ArrowLeft') {
      event.preventDefault()
      toggleSnooze()
      return
    }
    if (event.key === 'e' || event.key === 'E' || event.key === 'ArrowRight') {
      event.preventDefault()
      settleCurrent()
      return
    }
    if (event.key === 'm' || event.key === 'M') {
      event.preventDefault()
      markCurrentRead()
      return
    }
    if (event.key === 'w' || event.key === 'W') {
      event.preventDefault()
      wakeCurrent()
      return
    }
    if (event.key === 'o' || event.key === 'O') {
      event.preventDefault()
      reopenCurrent()
      return
    }
    if (event.key === 'u' || event.key === 'U') {
      event.preventDefault()
      undoLast()
    }
  }

  useEffect(() => {
    keyHandlerRef.current = handleKeyDown
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent): void => keyHandlerRef.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const empty = focused === null

  return (
    <div className="app">
      <Sidebar
        threads={demo.threads}
        now={now}
        section={view}
        query={query}
        focusedId={focused?.id ?? null}
        searchRef={searchRef}
        onSection={selectSection}
        onSelect={selectThread}
        onQuery={setQuery}
        onKeys={() => setKeysOpen(true)}
      />

      <main className={`stage${demoOpen ? ' demo-open' : ''}`}>
        <header className="topbar">
          <div className="topbar-left">
            <div className="view-title">
              {view === 'search' ? (
                <Search size={14} strokeWidth={2} aria-hidden="true" />
              ) : (
                <StateIcon state={view} size={14} />
              )}
              <span>{view === 'search' ? 'Search' : stateLabel(view)}</span>
              {list.length > 0 && (
                <span className="queue-pos">
                  {focusedIndex + 1} / {list.length}
                </span>
              )}
            </div>
            <p className="view-policy">{headerPolicy(view)}</p>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="clock-pill"
              onClick={() => setDemoOpen(true)}
              aria-label={`Demo clock ${clockDate(now)} ${time(now)}`}
            >
              <span className="clock-pulse" aria-hidden="true" />
              <span className="clock-date">{clockDate(now)}</span>
              <strong>{time(now)}</strong>
            </button>
            <button
              type="button"
              className="top-button"
              onClick={() => setDemoOpen((open) => !open)}
              aria-expanded={demoOpen}
            >
              <SlidersHorizontal size={14} strokeWidth={1.9} aria-hidden="true" />
              Demo
            </button>
            <button
              type="button"
              className="icon-button"
              onClick={() => setKeysOpen(true)}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts"
            >
              <Kbd>?</Kbd>
            </button>
          </div>
        </header>

        <div className="canvas">
          {empty ? (
            <div className="empty-state">
              <div className="empty-icon">
                {view === 'search' ? (
                  <Search size={22} strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <StateIcon state={view} size={22} />
                )}
              </div>
              <h2>{emptyTitle(view)}</h2>
              <p>{emptyBody(view)}</p>
              <div className="empty-actions">
                {view === 'active' && (
                  <button type="button" className="btn primary" onClick={newMail}>
                    <MailPlus size={14} strokeWidth={2} aria-hidden="true" />
                    Simulate new mail
                  </button>
                )}
                {view === 'search' && (
                  <button type="button" className="btn" onClick={() => setQuery('')}>
                    Clear search
                  </button>
                )}
                {view !== 'active' && view !== 'search' && (
                  <button type="button" className="btn" onClick={() => selectSection('active')}>
                    Go to Active
                  </button>
                )}
              </div>
              <p className="empty-note">
                No manual filing. State follows what you do with the mail.
              </p>
            </div>
          ) : (
            <div className="card-stack">
              {list.length > 1 && (
                <>
                  <div className="ghost-card ghost-2" aria-hidden="true" />
                  <div className="ghost-card ghost-1" aria-hidden="true" />
                </>
              )}
              <MailCard
                key={focused.id}
                thread={focused}
                now={now}
                replyOpen={replyOpen}
                draft={draft}
                snoozeOpen={snoozeOpen}
                snoozeAnchor={snoozeAnchor}
                onReplyOpen={openReply}
                onReplyClose={() => {
                  setReplyOpen(false)
                  setDraft('')
                }}
                onDraft={setDraft}
                onSend={sendReply}
                onSnoozeOpen={toggleSnooze}
                onSnoozePreview={previewSnooze}
                onSnoozeClose={() => setSnoozeAnchor(null)}
                onSnooze={snoozeCurrent}
                onSettle={settleCurrent}
                onWake={wakeCurrent}
                onReopen={reopenCurrent}
                onMarkRead={markCurrentRead}
              />
            </div>
          )}
        </div>

        <footer className="stage-foot">
          <div className="key-hints">
            <span>
              <Kbd>J</Kbd>
              <Kbd>K</Kbd> browse
            </span>
            <span>
              <Kbd>R</Kbd> reply
            </span>
            <span>
              <Kbd>S</Kbd> snooze
            </span>
            <span>
              <Kbd>E</Kbd> done
            </span>
            <span>
              <Kbd>U</Kbd> undo
            </span>
            <span>
              <Kbd>?</Kbd> keys
            </span>
          </div>
          <span className="stage-note">
            <span className="live-dot" aria-hidden="true" />
            Throwaway prototype · in-memory · no Gmail calls
          </span>
        </footer>
      </main>

      {demoOpen && (
        <>
          <div className="demo-scrim" aria-hidden="true" onMouseDown={() => setDemoOpen(false)} />
          <DemoPanel
            now={now}
            thread={focused}
            threads={demo.threads}
            onAdvance={advanceClock}
            onReceive={receiveReply}
            onOwnOutgoing={sendFromPhone}
            onNewMail={newMail}
            onReset={resetDemo}
            onClose={() => setDemoOpen(false)}
          />
        </>
      )}

      {keysOpen && <Shortcuts onClose={() => setKeysOpen(false)} />}

      {toast && (
        <Toast
          toast={toast}
          onUndo={undoLast}
          onDismiss={() => {
            setToast(null)
            setUndo(null)
          }}
        />
      )}
    </div>
  )
}
