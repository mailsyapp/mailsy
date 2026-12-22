import { useMemo, useRef, useState } from 'react'
import { errorMessage } from './lib/format'
import { Inbox, LogOut, RefreshCw, Search, SquarePen, X } from 'lucide-react'
import type {
  ThreadSummary,
  EmailDetail as EmailDetailData,
  ThreadPage,
  MailFolder,
  ListFolderOptions,
  MailLabel,
  TriageGroup
} from '../../shared/types'
import { EmailDetail } from './components/EmailDetail'
import { applyMailDelta, listRowKey, mergeIncoming, viewLabelOf } from './lib/syncApply'
import { cacheNow, isListCacheFresh } from './lib/listCache'
import { hasGmailOperator, previewMatches, rerankByFuse } from './lib/search'
import { FOLDER_CONFIG, SNOOZE_FOLDERS } from './lib/folderViews'
import { leftSends } from './lib/pendingSend'
import type { MailSyncDelta, SyncResult } from '../../shared/sync'
import { DraftEditor } from './components/DraftEditor'
import { ComposeEditor } from './components/ComposeEditor'
import { FolderMenu, type TriageDestination } from './components/FolderMenu'
import { MailListRow } from './components/MailListRow'
import { TriageSection } from './components/TriageSection'
import { TriageSnoozePicker } from './components/TriageSnoozePicker'
import { ShortcutsHelp } from './components/ShortcutsHelp'
import { Tooltips } from './components/Tooltips'
import { OAuthCredentialsSetup } from './components/OAuthCredentialsSetup'
import { LeftSendNotices } from './components/UndoSendNotice'
import { useIntersection } from './hooks/useIntersection'
import { useInterval } from './hooks/useInterval'
import { useLatest } from './hooks/useLatest'
import { useOnMount } from './hooks/useOnMount'
import { useReaction } from './hooks/useReaction'
import { useSettledValue } from './hooks/useSettledValue'
import { useSubscription } from './hooks/useSubscription'
import { useTimers } from './hooks/useTimers'
import { useTriageLists } from './hooks/useTriageLists'
const LIST_PAGE_SIZE = 30
const SEARCH_PAGE_SIZE = 10
const SEARCH_DEBOUNCE_MS = 800
const DRAFT_PRUNE_DELAY_MS = 2000
const SNOOZE_TICK_MS = 30000
function formatFetchError(e: unknown): string {
  const message = errorMessage(e)
  if (/quota|rate.?limit|429|userRateLimitExceeded/i.test(message)) {
    return 'Gmail rate limit hit — wait about a minute, then press Enter to retry your search.'
  }
  return message
}
type QuietFold = 'sync' | 'reset' | 'recheck'
type FirstPageMode = 'load' | 'wake' | QuietFold
type ThreadAction = 'settle' | 'snooze' | 'unsnooze' | 'trash' | 'restore'
type SnoozeChoice = { subject: string; resolve: (at: number | null) => void }
type ReaderGroup = 'Open' | 'Waiting' | 'Settled'
type LastTriageAction = {
  action: 'settle' | 'snooze'
  row: ThreadSummary
  group: ReaderGroup
}
function App(): React.JSX.Element {
  const [threads, setThreads] = useState<ThreadSummary[]>([])
  const [opened, setOpened] = useState<{
    row: ThreadSummary
    query: string
    preview?: boolean
  } | null>(null)
  const firstReaderSelection = useRef(false)
  const firstReaderPage = useRef<string | null>(null)
  const [readerQueue, setReaderQueue] = useState<{ group: ReaderGroup } | null>(null)
  const queuedPage = useRef<string | null>(null)
  const [nextPageToken, setNextPageToken] = useState<string | null | undefined>(undefined)
  const [loadingMore, setLoadingMore] = useState(false)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draftDetail, setDraftDetail] = useState<EmailDetailData | null>(null)
  const [draftDetailLoading, setDraftDetailLoading] = useState(false)
  const [selectedIsDraft, setSelectedIsDraft] = useState(false)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [committedQuery, setCommittedQuery] = useState('')
  const [activeFolder, setActiveFolder] = useState<MailFolder>('inbox')
  const [activeLabel, setActiveLabel] = useState<MailLabel | null>(null)
  const [labels, setLabels] = useState<MailLabel[]>([])
  const [composing, setComposing] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [focusListRequest, setFocusListRequest] = useState<{
    key: string | null
    nonce: number
  } | null>(null)
  const [draftDiscard, setDraftDiscard] = useState<{
    rowKey: string
    error: string | null
  } | null>(null)
  const selectionRef = useRef<string | null>(null)
  const [sessionAbort, setSessionAbort] = useState(() => new AbortController())
  const reopenDraftRef = useRef<string | null>(null)
  const selectedDraftRef = useRef<{
    key: string
    id: string
    threadId: string
  } | null>(null)
  const selectedSnoozedByMailsyRef = useRef(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const sidebarRef = useRef<HTMLDivElement | null>(null)
  const searchRef = useRef<HTMLInputElement | null>(null)
  const requestIdRef = useRef(0)
  const lastFetchedRef = useRef<{
    folder: MailFolder
    labelId: string | null
    q: string
  } | null>(null)
  const [searchPageCache, setSearchPageCache] = useState(
    () => new Map<string, Map<string, ThreadPage>>()
  )
  const firstPageCache = useRef(new Map<string, { page: ThreadPage; at: number }>())
  const dirtyViews = useRef(new Set<string>())
  const [unfilteredByFolder, setUnfilteredByFolder] = useState(
    new Map<MailFolder, ThreadSummary[]>()
  )
  const draftPruneTimers = useTimers()
  const pageRequestRef = useRef<number | null>(null)
  const searchingRef = useRef(false)
  const pendingSyncRef = useRef<QuietFold | null>(null)
  const firstPageLoaderRef = useRef<((mode: FirstPageMode) => void) | null>(null)
  const signedInRef = useLatest(signedIn)
  const nextPageTokenRef = useRef<string | null | undefined>(undefined)
  const loadedPagesRef = useRef(0)
  const invalidCursorRef = useRef<symbol | null>(null)
  const listedThreadsRef = useLatest(threads)
  const refreshRequestRef = useRef<symbol | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [snoozePicker, setSnoozePicker] = useState<SnoozeChoice | null>(null)
  const pendingSnoozeChoice = useRef<SnoozeChoice | null>(null)
  const actingOn = useRef(new Set<string>())
  const [triageExpanded, setTriageExpanded] = useState<Record<TriageGroup, boolean>>({
    Open: true,
    Waiting: false,
    Snoozed: false,
    Settled: false
  })
  const lastTriageAction = useRef<LastTriageAction | null>(null)
  function replaceListRequest(): number {
    if (pageRequestRef.current !== null) {
      pageRequestRef.current = null
      setLoadingMore(false)
    }
    return ++requestIdRef.current
  }
  function setPageToken(token: string | null | undefined, loadedPages = 0): void {
    nextPageTokenRef.current = token
    loadedPagesRef.current = loadedPages
    invalidCursorRef.current = null
    setNextPageToken(token)
  }
  function invalidatePageCursor(): void {
    invalidCursorRef.current = Symbol()
  }
  function setActiveSearching(active: boolean): void {
    searchingRef.current = active
    setSearching(active)
  }
  function setQuietSearching(active: boolean): void {
    searchingRef.current = active
  }
  const viewKey = activeLabel ? `label:${activeLabel.id}` : activeFolder
  function storeFirstPage(page: ThreadPage, query: string): void {
    lastFetchedRef.current = { folder: activeFolder, labelId: activeLabel?.id ?? null, q: query }
    if (!query) {
      firstPageCache.current.set(viewKey, { page, at: cacheNow() })
      dirtyViews.current.delete(viewKey)
      if (!activeLabel)
        setUnfilteredByFolder((prev) => new Map(prev).set(activeFolder, page.threads))
      return
    }
    setSearchPageCache((prev) => {
      const viewCache = new Map(prev.get(viewKey)).set(query, page)
      if (viewCache.size > 20) viewCache.delete(viewCache.keys().next().value!)
      return new Map(prev).set(viewKey, viewCache)
    })
  }
  const hasMore = nextPageToken !== null
  const isSearchActive = committedQuery.length > 0
  const triage = useTriageLists(signedIn === true && activeFolder === 'inbox' && !isSearchActive)
  const refreshTriage = useLatest(triage.refresh)
  const hasPendingInput = searchInput.trim() !== committedQuery
  const showTriage =
    signedIn === true && activeFolder === 'inbox' && !isSearchActive && !hasPendingInput
  const selectedKey = opened ? listRowKey(opened.row) : null
  function openCompose(): void {
    if (composing) return
    invalidateDraftCache()
    closeEmail()
    setComposing(true)
  }
  function invalidateDraftCache(): void {
    firstPageCache.current.delete('drafts')
    dirtyViews.current.delete('drafts')
  }
  function closeEmail(): void {
    selectionRef.current = null
    selectedDraftRef.current = null
    setOpened(null)
    selectedSnoozedByMailsyRef.current = false
    setDraftDetail(null)
    setDraftDetailLoading(false)
    setComposing(false)
    setSelectedIsDraft(false)
    setDraftDiscard(null)
    setReaderQueue(null)
    queuedPage.current = null
  }
  function returnFocusToList(key: string | null = null): void {
    setFocusListRequest((prev) => ({ key, nonce: (prev?.nonce ?? 0) + 1 }))
  }
  useReaction([focusListRequest], () => {
    if (!focusListRequest) return
    const id = focusListRequest.key?.replace(/^(thread|draft):/, '') ?? null
    const rows = [
      ...(sidebarRef.current?.querySelectorAll<HTMLButtonElement>('.mail-row-main') ?? [])
    ]
    const match = id
      ? rows.find(
          (button) => button.closest<HTMLElement>('[data-thread-id]')?.dataset.threadId === id
        )
      : undefined
    const target = match ?? rows[0]
    if (target) target.focus({ preventScroll: true })
    else sidebarRef.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
  })
  const displayedThreads = useMemo(() => {
    const pending = searchInput.trim()
    const fallbackPool = unfilteredByFolder.get(activeFolder) ?? []
    const canFallbackLocally = FOLDER_CONFIG[activeFolder].fallbackToLocal
    if (
      hasPendingInput &&
      pending.length >= 2 &&
      !hasGmailOperator(pending) &&
      (threads.length > 0 || (canFallbackLocally && fallbackPool.length > 0))
    ) {
      const seen = new Map<string, ThreadSummary>()
      for (const e of canFallbackLocally ? [...threads, ...fallbackPool] : threads) {
        const key = listRowKey(e)
        if (!seen.has(key)) seen.set(key, e)
      }
      const preview = previewMatches([...seen.values()], pending)
      if (preview.length > 0) return preview
    }
    if (!isSearchActive) return threads
    if (threads.length > 0) return rerankByFuse(threads, committedQuery)
    if (canFallbackLocally && fallbackPool.length > 0 && !hasGmailOperator(committedQuery)) {
      const fallback = previewMatches(fallbackPool, committedQuery)
      if (fallback.length > 0) return fallback
    }
    return threads
  }, [
    threads,
    committedQuery,
    isSearchActive,
    unfilteredByFolder,
    searchInput,
    hasPendingInput,
    activeFolder
  ])
  const cachedSearchPage = isSearchActive
    ? searchPageCache.get(viewKey)?.get(committedQuery)
    : undefined
  const selectionRows =
    opened?.query !== committedQuery && cachedSearchPage
      ? cachedSearchPage.threads
      : showTriage
        ? [
            ...triage.groups.Snoozed.rows,
            ...displayedThreads,
            ...triage.groups.Waiting.rows,
            ...triage.groups.Settled.rows
          ]
        : displayedThreads
  const selectedThread =
    selectionRows.find((e) => listRowKey(e) === selectedKey) ??
    (isSearchActive && opened?.query === committedQuery && (!selectedIsDraft || opened.row.draftId)
      ? opened.row
      : null)
  function handleSelect(row: ThreadSummary, preview = false): void {
    closeEmail()
    const rowKey = listRowKey(row)
    selectionRef.current = rowKey
    setOpened({ row, query: committedQuery, preview })
    selectedSnoozedByMailsyRef.current = row.snoozedByMailsy === true
    setError(null)
    const draftsFolder = activeFolder === 'drafts'
    const draftHere = draftsFolder || (activeFolder === 'all' && row.hasDraft === true)
    setSelectedIsDraft(draftHere)
    if (!draftHere) return
    invalidateDraftCache()
    const draft = row.draftId ? { key: rowKey, id: row.draftId, threadId: row.id } : null
    selectedDraftRef.current = draft
    const stillSelected = (): boolean =>
      selectionRef.current === rowKey && selectedDraftRef.current === draft
    setDraftDetailLoading(true)
    window.api
      .getMessage(row.messageIds[row.messageIds.length - 1], row.draftId)
      .then((detail) => {
        if (stillSelected()) setDraftDetail(detail)
      })
      .catch((e: unknown) => {
        if (stillSelected()) recordError(e)
      })
      .finally(() => {
        if (stillSelected()) setDraftDetailLoading(false)
      })
  }
  const [showCredentialsSetup, setShowCredentialsSetup] = useState(false)
  async function completeSignIn(): Promise<void> {
    await window.api.signIn()
    lastFetchedRef.current = null
    setShowCredentialsSetup(false)
    setSignedIn(true)
  }
  function handleSignIn(): void {
    setError(null)
    completeSignIn().catch((e: unknown) => {
      const message = e instanceof Error ? e.message : String(e)
      if (/OAuth credentials are missing/i.test(message)) setShowCredentialsSetup(true)
      else recordError(e)
    })
  }
  function handleSignOut(): void {
    window.api
      .signOut()
      .then(() => {
        setError(null)
        exitToSignedOut()
      })
      .catch((e: unknown) => recordError(e))
  }
  function handleClearSearch(): void {
    setSearchInput('')
    if (committedQuery !== '') setCommittedQuery('')
  }
  function exitToSignedOut(): void {
    closeSnoozePicker(null)
    sessionAbort.abort()
    actingOn.current = new Set()
    setSessionAbort(new AbortController())
    replaceListRequest()
    pendingSyncRef.current = null
    refreshRequestRef.current = null
    setSyncing(false)
    setSignedIn(false)
    firstReaderSelection.current = false
    firstReaderPage.current = null
    setCommittedQuery('')
    setSearchInput('')
    closeEmail()
    lastTriageAction.current = null
    setThreads([])
    setActiveFolder('inbox')
    setActiveLabel(null)
    setLabels([])
    setSearchPageCache(new Map())
    firstPageCache.current.clear()
    dirtyViews.current.clear()
    triage.reset()
    draftPruneTimers.cancelAll()
    setUnfilteredByFolder(new Map<MailFolder, ThreadSummary[]>())
    setPageToken(null)
    setActiveSearching(false)
    lastFetchedRef.current = null
  }
  function recordError(e: unknown): void {
    setError(formatFetchError(e))
    if (isDeadGrantError(e)) {
      exitToSignedOut()
    }
  }
  function isDeadGrantError(e: unknown): boolean {
    return e instanceof Error && /session has expired|not signed in yet/i.test(e.message)
  }
  function handleSearchSubmit(): void {
    setCommittedQuery(searchInput.trim())
  }
  function handleDraftSent(rowKey: string): void {
    if (draftPruneTimers.isPending(rowKey)) return
    invalidatePageCursor()
    draftPruneTimers.start(rowKey, DRAFT_PRUNE_DELAY_MS, () => {
      removeListRow(rowKey)
      returnFocusToList()
    })
  }
  function handleDraftDiscard(row: ThreadSummary): void {
    const confirmed = window.confirm(
      `Delete draft “${row.subject || '(no subject)'}”? This permanently discards it; not even Trash keeps a copy.`
    )
    if (!confirmed) return
    if (!row.draftId) return
    const sessionSignal = sessionAbort.signal
    const rowKey = listRowKey(row)
    setDraftDiscard({ rowKey, error: null })
    window.api
      .discardDraft(row.draftId)
      .then(() => {
        if (sessionSignal.aborted) return
        setDraftDiscard(null)
        invalidatePageCursor()
        leftSends.forgetDraft(row.draftId)
        removeListRow(rowKey)
        returnFocusToList()
      })
      .catch((e: unknown) => {
        if (sessionSignal.aborted) return
        setDraftDiscard({ rowKey, error: errorMessage(e) })
        recordError(e)
      })
  }
  function removeListRow(rowKey: string): void {
    setThreads((prev) => prev.filter((e) => listRowKey(e) !== rowKey))
    const cached = firstPageCache.current.get(viewKey)
    if (cached) {
      const threads = cached.page.threads.filter((row) => listRowKey(row) !== rowKey)
      if (threads.length !== cached.page.threads.length)
        firstPageCache.current.set(viewKey, {
          ...cached,
          page: { ...cached.page, threads }
        })
    }
    if (selectionRef.current === rowKey) closeEmail()
  }
  function handleThreadRemoved(
    threadId: string,
    action?: ThreadAction,
    source?: ThreadSummary
  ): void {
    const row = source ?? selectionRows.find((row) => row.id === threadId)
    invalidatePageCursor()
    if (activeFolder !== 'inbox') {
      firstPageCache.current.delete('inbox')
      dirtyViews.current.delete('inbox')
    }
    if (action === 'restore') {
      firstPageCache.current.delete('all')
      dirtyViews.current.delete('all')
    }
    removeListRow(listRowKey({ id: threadId }))
    if (action === 'unsnooze') {
      firstPageCache.current.delete('inbox')
      dirtyViews.current.delete('inbox')
      triage.move(threadId)
      if (activeFolder === 'inbox' && !isSearchActive && row) {
        const restored = { ...row, inInbox: true, snoozedByMailsy: false }
        setThreads((prev) => [restored, ...prev.filter((entry) => entry.id !== threadId)])
      }
      return
    }
    if (activeFolder !== 'inbox' || isSearchActive || !row) return
    if (action === 'settle') {
      triage.move(threadId, 'Settled', { ...row, inInbox: false, snoozedByMailsy: false })
    } else if (action === 'snooze') {
      triage.move(threadId, 'Snoozed', { ...row, inInbox: false, snoozedByMailsy: true })
    } else {
      triage.move(threadId)
    }
  }

  const snoozed = triage.groups.Snoozed.rows
  const snoozedIds = new Set(snoozed.map((row) => row.id))
  const open = displayedThreads.filter((row) => !snoozedIds.has(row.id))
  const waiting = triage.groups.Waiting.rows.filter((row) => !snoozedIds.has(row.id))
  const unsettledIds = new Set([...snoozed, ...open, ...waiting].map((row) => row.id))
  const settled = triage.groups.Settled.rows.filter((row) => !unsettledIds.has(row.id))
  const triageCounts: Record<TriageDestination, number> = {
    Waiting: waiting.length,
    Snoozed: snoozed.length,
    Settled:
      triage.groups.Settled.total !== undefined
        ? Math.max(triage.groups.Settled.total, settled.length)
        : settled.length
  }
  const readerGroups = { Open: open, Waiting: waiting, Settled: settled }
  const readerGroup =
    showTriage && selectedThread && !snoozedIds.has(selectedThread.id)
      ? (['Open', 'Waiting', 'Settled'] as const).find((name) =>
          readerGroups[name].some((row) => row.id === selectedThread.id)
        )
      : undefined
  const firstOpen = open[0]
  const visibleRows = showTriage
    ? [
        ...(triageExpanded.Open ? open : []),
        ...(triageExpanded.Waiting ? waiting : []),
        ...(triageExpanded.Snoozed ? snoozed : []),
        ...(triageExpanded.Settled ? settled : [])
      ]
    : displayedThreads
  const selectedFolder: MailFolder =
    showTriage && selectedThread
      ? snoozedIds.has(selectedThread.id)
        ? 'snoozed'
        : selectedThread.inInbox
          ? 'inbox'
          : 'all'
      : activeFolder
  const selectedWaiting =
    showTriage && Boolean(selectedThread && waiting.some((row) => row.id === selectedThread.id))
  const canSettleSelected =
    Boolean(selectedThread) && (selectedFolder === 'inbox' || selectedWaiting)
  const canSnoozeSelected = Boolean(selectedThread) && SNOOZE_FOLDERS.includes(selectedFolder)
  const queuedGroup = readerQueue?.group
  const queuedNext = queuedGroup ? readerGroups[queuedGroup][0] : undefined
  const queuedToken =
    queuedGroup === 'Open' ? nextPageToken : queuedGroup && triage.groups[queuedGroup].nextPageToken
  const queuedLoading =
    queuedGroup === 'Open'
      ? searching || loadingMore
      : queuedGroup && triage.groups[queuedGroup].loading
  const threadActionContext = useLatest({
    viewKey,
    committedQuery,
    showTriage,
    handleThreadRemoved,
    handleSelect,
    opened,
    readerGroup,
    readerGroups
  })

  function closeSnoozePicker(at: number | null): void {
    const choice = pendingSnoozeChoice.current
    if (!choice) return
    pendingSnoozeChoice.current = null
    setSnoozePicker(null)
    choice.resolve(at)
  }

  function toggleTriageSection(name: TriageGroup): void {
    const expanding = !triageExpanded[name]
    setTriageExpanded((prev) => ({ ...prev, [name]: !prev[name] }))
    if (name === 'Settled' && expanding) triage.load('Settled')
  }
  function openTriageDestination(name: TriageDestination): void {
    if (activeFolder !== 'inbox' || activeLabel) handleFolderSelect('inbox')
    else if (isSearchActive || hasPendingInput) handleClearSearch()
    if (!triageExpanded[name]) {
      setTriageExpanded((prev) => ({ ...prev, [name]: true }))
      if (name === 'Settled') triage.load('Settled')
    }
  }

  async function runThreadAction(
    row: ThreadSummary,
    action: ThreadAction,
    restoreAt?: number,
    advanceReader = false
  ): Promise<boolean> {
    const needsPicker = action === 'snooze' && restoreAt === undefined
    if (actingOn.current.has(row.id) || (needsPicker && pendingSnoozeChoice.current)) return false
    const session = sessionAbort.signal
    if (session.aborted) return false
    const pending = actingOn.current
    pending.add(row.id)
    const choice = needsPicker
      ? new Promise<number | null>((resolve) => {
          pendingSnoozeChoice.current = { subject: row.subject, resolve }
        })
      : null
    try {
      if (action === 'snooze') {
        if (choice) setSnoozePicker(pendingSnoozeChoice.current)
        const at = choice ? await choice : restoreAt
        if (at == null || session.aborted) return false
        await window.api.snoozeThread(row.id, at)
      } else if (action === 'unsnooze') {
        if (row.snoozedByMailsy) await window.api.restoreThread(row.id)
        else await window.api.modifyLabels({ kind: 'thread', id: row.id, addLabelIds: ['INBOX'] })
      } else if (action === 'trash') {
        await window.api.modifyLabels({
          kind: 'thread',
          id: row.id,
          addLabelIds: ['TRASH'],
          removeLabelIds: ['INBOX']
        })
      } else if (action === 'restore') {
        await window.api.modifyLabels({
          kind: 'thread',
          id: row.id,
          addLabelIds: ['INBOX'],
          removeLabelIds: ['TRASH']
        })
      } else {
        await window.api.modifyLabels({
          kind: 'thread',
          id: row.id,
          ...(row.inInbox !== false ? { removeLabelIds: ['INBOX'] } : {}),
          settle: true
        })
      }
      if (session.aborted) return false
      setError(null)
      setSearchPageCache(new Map())
      setUnfilteredByFolder(new Map())
      firstPageCache.current.clear()
      dirtyViews.current.clear()
      const current = threadActionContext.current
      if (action === 'settle' || action === 'snooze') {
        const group =
          (['Open', 'Waiting', 'Settled'] as const).find((name) =>
            current.readerGroups[name].some((entry) => entry.id === row.id)
          ) ?? 'Open'
        lastTriageAction.current = { action, row: { ...row }, group }
      }
      if (
        current.showTriage ||
        (current.viewKey === viewKey && current.committedQuery === committedQuery)
      ) {
        const focused = document.activeElement
        const advance =
          advanceReader &&
          action !== 'unsnooze' &&
          current.showTriage &&
          current.opened === opened &&
          selectionRef.current === listRowKey(row)
            ? current.readerGroup
            : undefined
        const rows = advance ? current.readerGroups[advance] : []
        const index = rows.findIndex((entry) => entry.id === row.id)
        const next = index < 0 ? undefined : (rows[index + 1] ?? rows[index - 1])
        const focusedRow = focused?.closest<HTMLElement>('[data-thread-id]')
        const focusedThread =
          focusedRow?.dataset.threadId === row.id ||
          (selectionRef.current === listRowKey(row) && focused?.closest('.email-content'))
        if (focusedThread && !next) {
          const section = focusedRow
            ?.closest('.triage-section')
            ?.querySelector<HTMLButtonElement>('.triage-section-toggle')
          const search = sidebarRef.current
            ?.closest('.email-sidebar')
            ?.querySelector<HTMLInputElement>('[type="search"]')
          ;(section ?? search)?.focus({ preventScroll: true })
        }
        current.handleThreadRemoved(row.id, action, row)
        if (advance && action !== 'unsnooze') {
          if (next) current.handleSelect(next, true)
          else setReaderQueue({ group: advance })
        }
      }
      return true
    } finally {
      pending.delete(row.id)
    }
  }

  async function handleThreadAction(
    row: ThreadSummary,
    action: ThreadAction,
    restoreAt?: number,
    advanceReader = false
  ): Promise<void> {
    const session = sessionAbort.signal
    try {
      const moved = await runThreadAction(row, action, restoreAt, advanceReader)
      if (moved && action === 'restore') returnFocusToList()
    } catch (error) {
      if (!session.aborted) recordError(error)
    }
  }

  async function undoLastTriage(): Promise<void> {
    const last = lastTriageAction.current
    if (!last) return
    lastTriageAction.current = null
    const session = sessionAbort.signal
    try {
      if (last.action === 'snooze') {
        await window.api.restoreThread(last.row.id)
        if (session.aborted) return
        const restored = { ...last.row, inInbox: true, snoozedByMailsy: false }
        triage.move(last.row.id)
        firstPageCache.current.delete('inbox')
        dirtyViews.current.delete('inbox')
        if (activeFolder === 'inbox' && !isSearchActive) {
          setThreads((prev) => [restored, ...prev.filter((entry) => entry.id !== last.row.id)])
          handleSelect(restored)
        }
        return
      }
      if (last.row.inInbox !== false) {
        await window.api.modifyLabels({ kind: 'thread', id: last.row.id, addLabelIds: ['INBOX'] })
        if (session.aborted) return
      }
      const restored = {
        ...last.row,
        inInbox: last.row.inInbox !== false,
        snoozedByMailsy: false
      }
      if (last.group === 'Waiting') {
        triage.move(last.row.id, 'Waiting', restored)
      } else if (last.group === 'Settled') {
        triage.move(last.row.id, 'Settled', restored)
      } else {
        triage.move(last.row.id)
        if (activeFolder === 'inbox' && !isSearchActive)
          setThreads((prev) => [restored, ...prev.filter((entry) => entry.id !== last.row.id)])
      }
      firstPageCache.current.delete('inbox')
      dirtyViews.current.delete('inbox')
      if (activeFolder === 'inbox' && !isSearchActive) handleSelect(restored)
    } catch (error) {
      if (!session.aborted) recordError(error)
    }
  }

  function focusDraftEditor(): void {
    document.querySelector<HTMLElement>('.email-content .body-editor')?.focus()
  }

  function clickReaderTool(label: string): boolean {
    const button = document.querySelector<HTMLButtonElement>(
      `.email-content .reader-tools button[aria-label="${label}"]`
    )
    if (!button || button.disabled) return false
    button.click()
    return true
  }

  function trashSelected(): void {
    const row = selectedThread
    if (!row) return
    if (selectedIsDraft) {
      handleDraftDiscard(row)
      return
    }
    if (['trash', 'drafts', 'spam', 'snoozed'].includes(selectedFolder)) return
    void handleThreadAction(row, 'trash')
  }
  function restoreSelected(): void {
    const row = selectedThread
    if (!row || selectedFolder !== 'trash') return
    void handleThreadAction(row, 'restore')
  }

  function updateThreadLists(
    update: (rows: ThreadSummary[], query: string, view: string) => ThreadSummary[],
    invalidateQuery?: string
  ): void {
    setThreads((prev) => update(prev, committedQuery, viewKey))
    triage.update((rows) => update(rows, '', 'inbox'))
    firstPageCache.current = new Map(
      [...firstPageCache.current].map(([key, entry]) => [
        key,
        {
          ...entry,
          page: { ...entry.page, threads: update(entry.page.threads, '', key) }
        }
      ])
    )
    setSearchPageCache((prev) => {
      const next = new Map<string, Map<string, ThreadPage>>()
      for (const [view, pages] of prev) {
        const updated = new Map<string, ThreadPage>()
        for (const [query, page] of pages) {
          if (query.trim().toLowerCase() !== invalidateQuery)
            updated.set(query, { ...page, threads: update(page.threads, query, view) })
        }
        next.set(view, updated)
      }
      return next
    })
  }

  function handleThreadReadChanged(threadId: string, unread: boolean): void {
    function updateRead(row: ThreadSummary): ThreadSummary {
      if (row.id !== threadId) return row
      const next = unread ? row.messageIds.length : 0
      return row.unreadCount === next ? row : { ...row, unreadCount: next }
    }
    updateThreadLists((rows) => rows.map(updateRead))
    setOpened((prev) => {
      if (!prev) return prev
      const row = updateRead(prev.row)
      return row === prev.row ? prev : { ...prev, row }
    })
  }
  async function markSelectedUnread(): Promise<void> {
    const row = selectedThread
    if (!row || selectedIsDraft || row.unreadCount > 0) return
    try {
      await window.api.modifyLabels({ kind: 'thread', id: row.id, addLabelIds: ['UNREAD'] })
      handleThreadReadChanged(row.id, true)
    } catch (error) {
      recordError(error)
    }
  }

  const triageKeys = useLatest((event: KeyboardEvent) => {
    const markUnreadKey =
      event.shiftKey &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      event.key.toLowerCase() === 'u'
    const deleteKey = event.key === '#'
    const helpKey = event.key === '?'
    const restoreKey = event.key === 'v'
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (event.shiftKey && !markUnreadKey && !deleteKey && !helpKey) ||
      event.isComposing ||
      event.repeat
    )
      return
    if (composing || snoozePicker || shortcutsOpen) return
    const target = event.target
    if (
      target instanceof Element &&
      target.closest(
        'input, textarea, select, [contenteditable], dialog, .folder-menu[data-open="true"], .reader-popover'
      )
    )
      return
    if (
      event.key === 'Enter' &&
      target instanceof Element &&
      target.closest('button, a, summary, label, [role="button"], [role="link"]')
    )
      return
    if (helpKey) {
      event.preventDefault()
      event.stopPropagation()
      setShortcutsOpen(true)
      return
    }
    if (event.key === 'j' || event.key === 'k') {
      if (visibleRows.length === 0) return
      event.preventDefault()
      event.stopPropagation()
      const current = selectedThread
        ? visibleRows.findIndex((row) => listRowKey(row) === listRowKey(selectedThread))
        : -1
      const index =
        current === -1
          ? event.key === 'j'
            ? 0
            : visibleRows.length - 1
          : event.key === 'j'
            ? Math.min(visibleRows.length - 1, current + 1)
            : Math.max(0, current - 1)
      if (index !== current) handleSelect(visibleRows[index])
      return
    }
    if (event.key === 'Enter' || event.key === 'o') {
      const row = selectedThread ?? visibleRows[0]
      if (!row) return
      event.preventDefault()
      event.stopPropagation()
      handleSelect(row)
      return
    }
    if (event.key === 'e') {
      if (!selectedThread || !canSettleSelected) return
      event.preventDefault()
      event.stopPropagation()
      void handleThreadAction(selectedThread, 'settle', undefined, true)
      return
    }
    if (event.key === 's' || event.key === 'b') {
      if (!selectedThread || !canSnoozeSelected) return
      event.preventDefault()
      event.stopPropagation()
      void handleThreadAction(selectedThread, 'snooze', undefined, true)
      return
    }
    if (event.key === 'z') {
      if (!lastTriageAction.current) return
      event.preventDefault()
      event.stopPropagation()
      void undoLastTriage()
      return
    }
    if (markUnreadKey) {
      if (!selectedThread || selectedIsDraft || selectedThread.unreadCount > 0) return
      event.preventDefault()
      event.stopPropagation()
      void markSelectedUnread()
      return
    }
    if (deleteKey) {
      if (!selectedThread) return
      event.preventDefault()
      event.stopPropagation()
      trashSelected()
      return
    }
    if (restoreKey) {
      if (!selectedThread || selectedFolder !== 'trash') return
      event.preventDefault()
      event.stopPropagation()
      restoreSelected()
      return
    }
    if (event.key === 'r' || event.key === 'a' || event.key === 'f') {
      if (!selectedThread) return
      event.preventDefault()
      event.stopPropagation()
      if (selectedIsDraft) {
        if (event.key === 'r') focusDraftEditor()
        return
      }
      clickReaderTool(event.key === 'r' ? 'reply' : event.key === 'a' ? 'reply all' : 'forward')
      return
    }
    if (event.key === 'c') {
      event.preventDefault()
      event.stopPropagation()
      openCompose()
    }
  })
  useSubscription(signedIn === true, () => {
    function onKey(event: KeyboardEvent): void {
      triageKeys.current(event)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  function handleRowReadToggle(row: ThreadSummary): void {
    const unread = row.unreadCount > 0
    window.api
      .modifyLabels({
        kind: 'thread',
        id: row.id,
        ...(unread ? { removeLabelIds: ['UNREAD'] } : { addLabelIds: ['UNREAD'] })
      })
      .then(() => handleThreadReadChanged(row.id, !unread))
      .catch((e: unknown) => recordError(e))
  }
  function handleRowNotSpam(row: ThreadSummary): void {
    window.api
      .modifyLabels({
        kind: 'thread',
        id: row.id,
        addLabelIds: ['INBOX'],
        removeLabelIds: ['SPAM']
      })
      .then(() => handleThreadRemoved(row.id))
      .catch((e: unknown) => recordError(e))
  }
  function handleRowUnsnooze(row: ThreadSummary): void {
    void handleThreadAction(row, 'unsnooze')
  }
  function handleThreadStarChanged(threadId: string, starred: boolean): void {
    if (starred) {
      firstPageCache.current.delete('starred')
      dirtyViews.current.delete('starred')
    }
    if (
      !starred &&
      (activeFolder === 'starred' || committedQuery.trim().toLowerCase() === 'is:starred')
    )
      invalidatePageCursor()
    function updateStar(row: ThreadSummary): ThreadSummary {
      return row.id === threadId && row.starred !== starred ? { ...row, starred } : row
    }
    updateThreadLists(
      (rows, query, view) =>
        !starred && (view === 'starred' || query.trim().toLowerCase() === 'is:starred')
          ? rows.filter((e) => e.id !== threadId)
          : rows.map((e) => (e.id === threadId && e.starred !== starred ? { ...e, starred } : e)),
      'is:starred'
    )
    setOpened((prev) => {
      if (!prev) return prev
      const row = updateStar(prev.row)
      return row === prev.row ? prev : { ...prev, row }
    })
    if (
      !starred &&
      (viewKey === 'starred' || committedQuery.trim().toLowerCase() === 'is:starred') &&
      selectionRef.current === listRowKey({ id: threadId })
    )
      closeEmail()
  }
  function handleRowStarToggle(row: ThreadSummary): void {
    window.api
      .modifyLabels({
        kind: 'thread',
        id: row.id,
        ...(row.starred ? { removeLabelIds: ['STARRED'] } : { addLabelIds: ['STARRED'] })
      })
      .then(() => handleThreadStarChanged(row.id, !row.starred))
      .catch((e: unknown) => recordError(e))
  }
  function refreshLabels(): void {
    window.api
      .listLabels()
      .then((labelList) => setLabels(labelList.filter((label) => label.type === 'user')))
      .catch((e: unknown) => recordError(e))
  }
  useReaction([signedIn], () => {
    if (signedIn !== true) return
    refreshLabels()
  })
  function handleLabelSelect(label: MailLabel): void {
    if (activeLabel?.id === label.id) return
    if (activeFolder === 'drafts') invalidateDraftCache()
    replaceListRequest()
    pendingSyncRef.current = null
    setActiveLabel(label)
    setActiveFolder('label')
    setSearchInput('')
    setCommittedQuery('')
    closeEmail()
    setError(null)
    setThreads([])
    setPageToken(undefined)
    setActiveSearching(false)
    lastFetchedRef.current = null
  }
  function handleCreateLabel(name: string): void {
    window.api
      .createUserLabel(name)
      .then(() => {
        setError(null)
        refreshLabels()
      })
      .catch((e: unknown) => recordError(e))
  }
  function handleDeleteLabel(label: MailLabel): void {
    const confirmed = window.confirm(
      `Delete label “${label.name}”? Mail keeps every other label; the label is removed from every thread.`
    )
    if (!confirmed) return
    window.api
      .deleteUserLabel(label.id)
      .then(() => {
        setError(null)
        setSearchPageCache((prev) => {
          const next = new Map(prev)
          next.delete(`label:${label.id}`)
          return next
        })
        firstPageCache.current.delete(`label:${label.id}`)
        dirtyViews.current.delete(`label:${label.id}`)
        refreshLabels()
        if (activeLabel?.id === label.id) handleFolderSelect('inbox')
      })
      .catch((e: unknown) => recordError(e))
  }
  function handleThreadLabelChanged(threadId: string, labelId: string, applied: boolean): void {
    refreshLabels()
    const key = `label:${labelId}`
    firstPageCache.current.delete(key)
    dirtyViews.current.delete(key)
    if (activeLabel && !applied && activeLabel.id === labelId) {
      invalidatePageCursor()
      setThreads((prev) => prev.filter((row) => row.id !== threadId))
    }
  }
  function handleFolderSelect(folder: MailFolder): void {
    if (folder === activeFolder && activeLabel === null) return
    if (activeFolder === 'drafts') invalidateDraftCache()
    replaceListRequest()
    pendingSyncRef.current = null
    setActiveFolder(folder)
    setActiveLabel(null)
    setSearchInput('')
    setCommittedQuery('')
    closeEmail()
    setError(null)
    setThreads([])
    setPageToken(undefined)
    setActiveSearching(false)
    lastFetchedRef.current = null
  }
  function flushPendingSync(): void {
    const pending = pendingSyncRef.current
    if (!pending || searchingRef.current || pageRequestRef.current !== null) return
    pendingSyncRef.current = null
    if (signedInRef.current === true) firstPageLoaderRef.current?.(pending)
  }
  function loadMore(): void {
    const continuation = nextPageTokenRef.current
    if (pageRequestRef.current !== null || searchingRef.current || continuation === null) return
    const requestId = ++requestIdRef.current
    pageRequestRef.current = requestId
    setLoadingMore(true)
    const loadPages = async (): Promise<void> => {
      readPages: while (requestIdRef.current === requestId) {
        const invalidCursor = invalidCursorRef.current
        const skipRowIds = invalidCursor
          ? listedThreadsRef.current.map((row) => row.draftId ?? row.id)
          : undefined
        const previousDepth = loadedPagesRef.current
        let depth = invalidCursor ? 0 : previousDepth
        let pageToken: string | null | undefined = invalidCursor ? undefined : continuation
        const incoming = new Map<string, ThreadSummary>()
        do {
          let page: ThreadPage
          try {
            page = await window.api.listFolder({
              maxResults: committedQuery ? SEARCH_PAGE_SIZE : LIST_PAGE_SIZE,
              pageToken,
              ...(skipRowIds ? { skipRowIds } : {}),
              folder: activeFolder,
              ...(activeFolder === 'inbox' && !committedQuery ? { triageGroup: 'Open' } : {}),
              ...(activeLabel ? { userLabelId: activeLabel.id } : {}),
              ...(committedQuery ? { q: committedQuery } : {})
            })
          } catch (e) {
            if (requestIdRef.current !== requestId) return
            if (!isDeadGrantError(e) && invalidCursorRef.current !== invalidCursor) {
              continue readPages
            }
            throw e
          }
          if (requestIdRef.current !== requestId) return
          if (invalidCursorRef.current !== invalidCursor) continue readPages
          for (const row of page.threads) incoming.set(listRowKey(row), row)
          pageToken = page.nextPageToken
          depth++
        } while (pageToken !== null && depth <= previousDepth)
        const rows = [...incoming.values()]
        setThreads((prev) => {
          const seen = new Set(prev.map(listRowKey))
          return [...prev, ...rows.filter((row) => !seen.has(listRowKey(row)))]
        })
        setPageToken(pageToken, depth)
        return
      }
    }
    void loadPages()
      .catch((e: unknown) => {
        if (requestIdRef.current === requestId) recordError(e)
      })
      .finally(() => {
        if (pageRequestRef.current !== requestId) return
        pageRequestRef.current = null
        setLoadingMore(false)
        flushPendingSync()
      })
  }
  useReaction(
    [showTriage, searching, loadingMore, nextPageToken, firstOpen?.id, composing, selectedKey],
    () => {
      if (firstReaderSelection.current || !showTriage || searching || nextPageToken === undefined)
        return
      if (composing || selectionRef.current || firstOpen || nextPageToken === null) {
        firstReaderSelection.current = true
        if (!composing && !selectionRef.current && firstOpen) handleSelect(firstOpen, true)
      } else if (
        !loadingMore &&
        pageRequestRef.current === null &&
        firstReaderPage.current !== nextPageToken
      ) {
        firstReaderPage.current = nextPageToken
        loadMore()
      }
    }
  )
  useReaction([showTriage, readerQueue, queuedNext?.id, queuedToken, queuedLoading], () => {
    if (!showTriage || !readerQueue || !queuedGroup) return
    if (queuedNext) {
      handleSelect(queuedNext, true)
    } else if (!queuedLoading && queuedToken && queuedPage.current !== queuedToken) {
      queuedPage.current = queuedToken
      if (queuedGroup === 'Open') loadMore()
      else triage.load(queuedGroup, queuedToken)
    }
  })
  function loadFirstPage(trigger: FirstPageMode): void {
    if (
      trigger === 'wake' &&
      activeFolder !== 'inbox' &&
      activeFolder !== 'snoozed' &&
      !committedQuery
    ) {
      return
    }
    const mode = trigger === 'wake' ? (activeFolder === 'snoozed' ? 'manual' : 'recheck') : trigger
    const quiet = mode === 'sync' || mode === 'reset' || mode === 'recheck'
    function deferQuietFold(fold: QuietFold): void {
      const pending = pendingSyncRef.current
      if (pending === null || fold === 'recheck' || pending === 'sync')
        pendingSyncRef.current = fold
    }
    if (quiet && (searchingRef.current || pageRequestRef.current !== null)) {
      deferQuietFold(mode)
      return
    }
    const requestId = replaceListRequest()
    if (quiet) {
      setQuietSearching(true)
    } else {
      setActiveSearching(true)
    }
    if (!quiet) setError(null)
    if (mode === 'load') closeEmail()
    const invalidCursor = invalidCursorRef.current
    const options: ListFolderOptions = {
      maxResults: committedQuery ? SEARCH_PAGE_SIZE : LIST_PAGE_SIZE,
      folder: activeFolder,
      ...(activeFolder === 'inbox' && !committedQuery ? { triageGroup: 'Open' } : {}),
      ...(activeLabel ? { userLabelId: activeLabel.id } : {}),
      ...(committedQuery ? { q: committedQuery } : {})
    }
    const reconcileSearch = committedQuery !== '' && (mode === 'recheck' || mode === 'reset')
    const recheckDepth =
      mode === 'recheck' ||
      reconcileSearch ||
      (mode === 'reset' && nextPageTokenRef.current === null)
        ? loadedPagesRef.current
        : 1
    function ownsResult(): boolean {
      if (requestIdRef.current !== requestId) return false
      if (quiet && invalidCursor !== invalidCursorRef.current) {
        deferQuietFold(mode)
        return false
      }
      return true
    }
    async function foldPages(): Promise<void> {
      const page: ThreadPage = await window.api.listFolder(options)
      if (!ownsResult()) return
      let token = page.nextPageToken
      let depth = 1
      const tail = new Map<string, ThreadSummary>()
      if (token !== null && recheckDepth > 1) {
        const skipRowIds = reconcileSearch
          ? undefined
          : [...listedThreadsRef.current, ...page.threads].map((row) => row.draftId ?? row.id)
        while (token !== null && depth < recheckDepth) {
          const next = await window.api.listFolder({ ...options, pageToken: token, skipRowIds })
          if (!ownsResult()) return
          for (const row of next.threads) tail.set(listRowKey(row), row)
          token = next.nextPageToken
          depth++
        }
      }
      const selected = selectionRef.current
      const selectedRow = listedThreadsRef.current.find((row) => listRowKey(row) === selected)
      let dropSelected = false
      let lookupError: unknown
      if (
        activeFolder === 'snoozed' &&
        selectedRow &&
        !page.threads.some((row) => listRowKey(row) === selected) &&
        !tail.has(selected!)
      ) {
        const locallySnoozed = selectedSnoozedByMailsyRef.current
        try {
          const thread = await window.api.getThread(selectedRow.id)
          dropSelected =
            locallySnoozed &&
            thread.snoozeUntil !== undefined &&
            (thread.snoozeUntil === null || thread.snoozeUntil <= Date.now())
        } catch (e) {
          dropSelected =
            (e as { code?: unknown })?.code === 404 || /404|not\s*found/i.test(errorMessage(e))
          if (!dropSelected) lookupError = e
        }
      }
      if (!ownsResult()) return
      if (dropSelected && selectionRef.current === selected) closeEmail()
      if (reconcileSearch) {
        const incoming = new Map(page.threads.map((row) => [listRowKey(row), row]))
        for (const [key, row] of tail) incoming.set(key, row)
        const rows = [...incoming.values()]
        setThreads((prev) => mergeIncoming(prev, rows, false, null))
        const draft = selectedDraftRef.current
        if (draft && !incoming.has(draft.key) && !draftPruneTimers.isPending(draft.key)) {
          const stillSelected = (): boolean =>
            requestIdRef.current === requestId &&
            selectedDraftRef.current === draft &&
            !draftPruneTimers.isPending(draft.key)
          void window.api
            .draftExists(draft.id)
            .then((exists) => {
              if (!exists && stillSelected()) closeEmail()
            })
            .catch((e: unknown) => {
              if (stillSelected() && isDeadGrantError(e)) exitToSignedOut()
            })
        }
      } else {
        setThreads((prev) => {
          if (mode === 'load') return page.threads
          const remaining = dropSelected ? prev.filter((row) => listRowKey(row) !== selected) : prev
          const merged = mergeIncoming(remaining, page.threads, quiet, selectionRef.current)
          if (tail.size === 0) return merged
          const seen = new Set(merged.map(listRowKey))
          return [...merged, ...[...tail].filter(([key]) => !seen.has(key)).map(([, row]) => row)]
        })
      }
      if (!quiet || loadedPagesRef.current <= 1 || recheckDepth > 1) setPageToken(token, depth)
      storeFirstPage(page, committedQuery)
      if (lookupError && (!quiet || isDeadGrantError(lookupError))) recordError(lookupError)
    }
    void foldPages()
      .catch((e: unknown) => {
        if (requestIdRef.current !== requestId) return
        if (quiet) {
          if (isDeadGrantError(e)) exitToSignedOut()
          return
        }
        recordError(e)
      })
      .finally(() => {
        if (requestIdRef.current === requestId) {
          setActiveSearching(false)
          flushPendingSync()
        }
      })
  }
  useReaction([threads, activeFolder], () => {
    const draftId = reopenDraftRef.current
    if (draftId === null || activeFolder !== 'drafts') return
    const row = threads.find((thread) => thread.draftId === draftId)
    if (!row) return
    reopenDraftRef.current = null
    handleSelect(row)
  })
  function openLeftDraft(draftId: string): void {
    reopenDraftRef.current = draftId
    if (activeFolder !== 'drafts' || activeLabel !== null) {
      handleFolderSelect('drafts')
      return
    }
    if (committedQuery !== '') {
      handleClearSearch()
      return
    }
    const row = threads.find((thread) => thread.draftId === draftId)
    if (!row) {
      handleRefresh()
      return
    }
    reopenDraftRef.current = null
    handleSelect(row)
  }
  const syncResultHandlerRef = useLatest(handleSyncResult)
  useReaction([loadFirstPage], () => {
    firstPageLoaderRef.current = loadFirstPage
  })
  function markCachedViewsDirty(result: MailSyncDelta): void {
    if (result.threads.length === 0 && result.deletedThreadIds.length === 0) return
    const changedIds = new Set([...result.threads.map((row) => row.id), ...result.deletedThreadIds])
    for (const [key, entry] of firstPageCache.current) {
      if (key === viewKey && !committedQuery) continue
      if (result.deletedThreadIds.length > 0) {
        dirtyViews.current.add(key)
        continue
      }
      const label = key.startsWith('label:')
        ? key.slice('label:'.length)
        : viewLabelOf(key as MailFolder, null)
      if (label === null) {
        dirtyViews.current.add(key)
        continue
      }
      if (
        entry.page.threads.some((row) => changedIds.has(row.id)) ||
        result.threads.some((row) => row.labelIds.includes(label))
      ) {
        dirtyViews.current.add(key)
      }
    }
  }
  function updateCachedFirstPage(result: MailSyncDelta, labelId: string): void {
    const entry = firstPageCache.current.get(viewKey)
    if (!entry) return
    const rows = applyMailDelta(entry.page.threads, result, {
      labelId,
      isSearchActive: false,
      sortByDate: activeFolder === 'inbox'
    })
    if (rows)
      firstPageCache.current.set(viewKey, {
        page: { ...entry.page, threads: rows },
        at: cacheNow()
      })
  }
  function handleSyncResult(result: SyncResult): void {
    if (signedInRef.current !== true) return
    if (result.kind === 'reset') {
      triage.refresh()
      for (const key of firstPageCache.current.keys()) dirtyViews.current.add(key)
      loadFirstPage('reset')
      return
    }
    if (result.threads.length > 0 || result.deletedThreadIds.length > 0) {
      triage.apply(result)
      markCachedViewsDirty(result)
    }
    const viewLabel = viewLabelOf(activeFolder, activeLabel?.id ?? null)
    if (committedQuery) {
      if (!selectedIsDraft) {
        setOpened((prev) => {
          if (!prev || prev.query !== committedQuery) return prev
          const row = result.threads.find((thread) => thread.id === prev.row.id)
          return row ? { ...prev, row: { ...prev.row, ...row } } : prev
        })
      }
      const listedIds = new Set(threads.map((row) => row.id))
      const draft = selectedDraftRef.current
      if (
        (draft && result.deletedThreadIds.includes(draft.threadId)) ||
        result.deletedThreadIds.some((id) => listedIds.has(id)) ||
        result.threads.some(
          (row) => viewLabel === null || row.labelIds.includes(viewLabel) || listedIds.has(row.id)
        )
      ) {
        loadFirstPage('recheck')
      }
      return
    }
    if (viewLabel === null) {
      if (result.threads.length > 0 || result.deletedThreadIds.length > 0) loadFirstPage('sync')
      return
    }
    const delta =
      activeFolder === 'inbox'
        ? {
            ...result,
            threads: result.threads.map((row) =>
              row.triageGroup === 'Open'
                ? { ...row, labelIds: [...new Set([...row.labelIds, 'INBOX'])] }
                : { ...row, labelIds: row.labelIds.filter((label) => label !== 'INBOX') }
            )
          }
        : result
    const leavingIds = new Set([
      ...result.deletedThreadIds,
      ...delta.threads.filter((row) => !row.labelIds.includes(viewLabel)).map((row) => row.id)
    ])
    const entering =
      activeFolder === 'inbox' &&
      result.threads.some(
        (row) => row.triageGroup === 'Open' && !threads.some((listed) => listed.id === row.id)
      )
    if (
      (leavingIds.size > 0 &&
        (pageRequestRef.current !== null ||
          searchingRef.current ||
          threads.some((row) => leavingIds.has(row.id)))) ||
      entering
    ) {
      invalidatePageCursor()
    }
    setThreads(
      (prev) =>
        applyMailDelta(prev, delta, {
          labelId: viewLabel,
          isSearchActive: false,
          sortByDate: activeFolder === 'inbox'
        }) ?? prev
    )
    updateCachedFirstPage(delta, viewLabel)
  }
  useSubscription(signedIn === true, () =>
    window.api.onSyncResult((result) => syncResultHandlerRef.current(result))
  )
  useReaction([triage.failure], () => {
    if (triage.failure) recordError(triage.failure.error)
  })
  function handleRefresh(): void {
    if (refreshRequestRef.current !== null) return
    const request = Symbol()
    refreshRequestRef.current = request
    setSyncing(true)
    window.api
      .syncMail('button')
      .then((result) => {
        if (refreshRequestRef.current !== request) return
        if (
          result.kind === 'delta' &&
          result.threads.length === 0 &&
          result.deletedThreadIds.length === 0
        )
          loadFirstPage(committedQuery ? 'recheck' : 'sync')
        syncResultHandlerRef.current(result)
      })
      .catch((e: unknown) => {
        if (refreshRequestRef.current === request) recordError(e)
      })
      .finally(() => {
        if (refreshRequestRef.current !== request) return
        refreshRequestRef.current = null
        setSyncing(false)
      })
  }
  useInterval(
    signedIn === true,
    SNOOZE_TICK_MS,
    () => {
      const session = sessionAbort.signal
      window.api
        .snoozeTick()
        .then((restored) => {
          if (!session.aborted && restored > 0) {
            firstPageLoaderRef.current?.('wake')
            refreshTriage.current()
          }
        })
        .catch(() => {})
    },
    { immediate: true }
  )
  useIntersection({
    target: sentinelRef,
    root: sidebarRef,
    rootMargin: isSearchActive ? '0px' : '400px',
    armKey:
      typeof nextPageToken === 'string' ? `${viewKey}\n${committedQuery}\n${nextPageToken}` : null,
    onIntersect: loadMore
  })
  useSettledValue(searchInput.trim(), SEARCH_DEBOUNCE_MS, (settled) => {
    if (settled.length !== 1) setCommittedQuery(settled)
  })
  useReaction([committedQuery, signedIn, activeFolder, activeLabel], () => {
    if (signedIn !== true) return
    const cachedFirstPage = !isSearchActive ? firstPageCache.current.get(viewKey) : undefined
    const fetchedCurrent =
      lastFetchedRef.current !== null &&
      lastFetchedRef.current.folder === activeFolder &&
      lastFetchedRef.current.labelId === (activeLabel?.id ?? null) &&
      lastFetchedRef.current.q === committedQuery
    const cacheFresh =
      cachedFirstPage !== undefined &&
      isListCacheFresh(cachedFirstPage.at) &&
      !dirtyViews.current.has(viewKey)
    if (fetchedCurrent && threads.length > 0 && (cachedFirstPage === undefined || cacheFresh)) {
      return
    }
    const cached = cachedSearchPage
    if (cached) {
      if (selectionRef.current !== null) {
        const row = cached.threads.find((thread) => listRowKey(thread) === selectionRef.current)
        if (row) setOpened({ row, query: committedQuery })
        else closeEmail()
      }
      setThreads(cached.threads)
      replaceListRequest()
      setPageToken(cached.nextPageToken, 1)
      setActiveSearching(false)
      flushPendingSync()
      lastFetchedRef.current = {
        folder: activeFolder,
        labelId: activeLabel?.id ?? null,
        q: committedQuery
      }
      return
    }
    if (cachedFirstPage) {
      if (selectionRef.current !== null) {
        const row = cachedFirstPage.page.threads.find(
          (thread) => listRowKey(thread) === selectionRef.current
        )
        if (row) setOpened({ row, query: committedQuery })
        else closeEmail()
      }
      setThreads(cachedFirstPage.page.threads)
      replaceListRequest()
      setPageToken(cachedFirstPage.page.nextPageToken, 1)
      setActiveSearching(false)
      lastFetchedRef.current = {
        folder: activeFolder,
        labelId: activeLabel?.id ?? null,
        q: committedQuery
      }
      if (dirtyViews.current.has(viewKey) || !isListCacheFresh(cachedFirstPage.at)) {
        loadFirstPage('sync')
      } else {
        flushPendingSync()
      }
      return
    }
    loadFirstPage('load')
  })
  useOnMount((isMounted) => {
    window.api
      .isSignedIn()
      .then((isAuthenticated) => {
        if (!isMounted()) return
        setSignedIn(isAuthenticated)
      })
      .catch((e: unknown) => {
        if (isMounted()) recordError(e)
      })
  })
  function renderMailRow(
    row: ThreadSummary,
    folder: MailFolder,
    withActions = false,
    waiting = false
  ): React.JSX.Element {
    return (
      <MailListRow
        key={listRowKey(row)}
        row={row}
        folder={folder}
        selected={selectedKey === listRowKey(row)}
        onOpen={handleSelect}
        onReadToggle={handleRowReadToggle}
        onStarToggle={handleRowStarToggle}
        onNotSpam={handleRowNotSpam}
        onUnsnooze={handleRowUnsnooze}
        onRestore={(entry) => void handleThreadAction(entry, 'restore')}
        onDeleteDraft={handleDraftDiscard}
        onTriageAction={withActions ? (action) => void handleThreadAction(row, action) : undefined}
        waiting={waiting}
      />
    )
  }
  const caughtUp =
    showTriage &&
    (readerQueue
      ? !queuedNext && queuedToken === null && !queuedLoading
      : !searching && open.length === 0 && nextPageToken === null)
  if (showCredentialsSetup) {
    return (
      <div className="app">
        <OAuthCredentialsSetup
          onSubmit={async (credentials) => {
            await window.api.saveOAuthCredentials(credentials)
            await completeSignIn()
          }}
          onCancel={() => setShowCredentialsSetup(false)}
        />
      </div>
    )
  }
  return (
    <div className="app">
      <Tooltips />
      <div className="actions">
        {signedIn === false && <button onClick={handleSignIn}>Sign in with Google</button>}
        {signedIn === true && <LeftSendNotices onOpenDraft={openLeftDraft} />}
        {searching && threads.length === 0 && !isSearchActive && (
          <span role="status">Loading…</span>
        )}
        {searching && isSearchActive && <span role="status">Searching…</span>}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {snoozePicker && (
        <TriageSnoozePicker subject={snoozePicker.subject} onChoose={closeSnoozePicker} />
      )}
      {shortcutsOpen && <ShortcutsHelp onClose={() => setShortcutsOpen(false)} />}

      <main className="mail-layout">
        <aside
          className="email-sidebar"
          aria-label={activeLabel ? activeLabel.name : FOLDER_CONFIG[activeFolder].label}
        >
          <header className="sidebar-header">
            <form
              className="search-bar"
              role="search"
              onClick={(event) => {
                if (!(event.target instanceof HTMLButtonElement)) searchRef.current?.focus()
              }}
              onSubmit={(e) => {
                e.preventDefault()
                handleSearchSubmit()
              }}
            >
              <Search className="search-bar-icon" size={15} strokeWidth={1.8} aria-hidden="true" />
              <input
                ref={searchRef}
                type="search"
                placeholder="Search emails…"
                aria-label="Search emails"
                data-tooltip="Search emails"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') handleClearSearch()
                }}
              />
              {searchInput && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  data-tooltip="Clear search"
                >
                  <X size={14} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </form>
            {signedIn === true && (
              <div className="sidebar-header-actions">
                <button
                  type="button"
                  className={
                    syncing
                      ? 'sidebar-icon-button refresh-button syncing'
                      : 'sidebar-icon-button refresh-button'
                  }
                  aria-busy={syncing}
                  onClick={() => handleRefresh()}
                  aria-label="Refresh mail"
                  data-tooltip="Refresh mail"
                >
                  <RefreshCw size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sidebar-icon-button"
                  onClick={openCompose}
                  aria-label="Compose"
                  data-tooltip="Compose"
                >
                  <SquarePen size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
            )}
          </header>
          <div className="sidebar-scroll" ref={sidebarRef}>
            {activeLabel && (
              <div className="user-label-heading">
                <h2>{activeLabel.name}</h2>
                <button
                  type="button"
                  aria-label={`Delete ${activeLabel.name}`}
                  onClick={() => handleDeleteLabel(activeLabel)}
                >
                  delete label
                </button>
              </div>
            )}
            {!activeLabel && activeFolder !== 'inbox' && (
              <div className="user-label-heading">
                <h2>{FOLDER_CONFIG[activeFolder].label}</h2>
              </div>
            )}
            {isSearchActive && !searching && !hasPendingInput && (
              <p className="snippet" role="status">
                {displayedThreads.length > 0
                  ? `${displayedThreads.length} result${displayedThreads.length === 1 ? '' : 's'} for “${committedQuery}”`
                  : `No results for “${committedQuery}”`}
              </p>
            )}
            {showTriage ? (
              <div className="triage-sections">
                <TriageSection
                  name="Open"
                  count={open.length}
                  partial={typeof nextPageToken === 'string'}
                  expanded={triageExpanded.Open}
                  onToggle={() => toggleTriageSection('Open')}
                  loading={loadingMore || (searching && open.length === 0)}
                  loadingMore={loadingMore}
                  more={typeof nextPageToken === 'string' ? loadMore : undefined}
                >
                  {open.map((row) => renderMailRow(row, 'inbox', true))}
                </TriageSection>
                <div ref={sentinelRef} aria-hidden="true" />
                <div className="triage-sections-bottom">
                  {(['Waiting', 'Snoozed', 'Settled'] as const).map((name) => {
                    const { loading, nextPageToken, total } = triage.groups[name]
                    const rows = { Waiting: waiting, Snoozed: snoozed, Settled: settled }[name]
                    const counted =
                      name === 'Settled' && total !== undefined
                        ? Math.max(total, rows.length)
                        : rows.length
                    return (
                      <TriageSection
                        key={name}
                        name={name}
                        count={counted}
                        partial={
                          name === 'Settled' && total !== undefined ? false : nextPageToken !== null
                        }
                        expanded={triageExpanded[name]}
                        onToggle={() => toggleTriageSection(name)}
                        loading={loading}
                        more={nextPageToken ? () => triage.load(name, nextPageToken) : undefined}
                      >
                        {rows.map((row) =>
                          renderMailRow(
                            row,
                            name === 'Snoozed' ? 'snoozed' : row.inInbox ? 'inbox' : 'all',
                            true,
                            name === 'Waiting'
                          )
                        )}
                      </TriageSection>
                    )
                  })}
                </div>
              </div>
            ) : (
              <ul className="emails">
                {displayedThreads.map((row) => renderMailRow(row, activeFolder))}
              </ul>
            )}
            {!showTriage &&
              (hasMore ? (
                <>
                  <div ref={sentinelRef} aria-hidden="true" />
                  {loadingMore ? (
                    <p role="status">Loading more...</p>
                  ) : (
                    !searching && (
                      <button type="button" onClick={loadMore}>
                        Load more
                      </button>
                    )
                  )}
                </>
              ) : (
                !searching &&
                (isSearchActive ? displayedThreads.length > 0 : displayedThreads.length === 0) && (
                  <p className="snippet">
                    {isSearchActive ? 'End of results' : FOLDER_CONFIG[activeFolder].empty}
                  </p>
                )
              ))}
          </div>
          {signedIn === true && (
            <footer className="sidebar-footer">
              <FolderMenu
                activeFolder={activeFolder}
                activeLabelId={activeLabel?.id ?? null}
                labels={labels}
                triageCounts={triageCounts}
                onSelect={handleFolderSelect}
                onSelectLabel={handleLabelSelect}
                onSelectTriage={openTriageDestination}
                onCreateLabel={handleCreateLabel}
                onDeleteLabel={handleDeleteLabel}
              />
              <button
                type="button"
                className="sidebar-footer-button"
                onClick={handleSignOut}
                data-tooltip="Sign out"
              >
                <LogOut size={15} aria-hidden="true" />
                Sign out
              </button>
            </footer>
          )}
        </aside>

        <section className="email-content" aria-label="Email content">
          {composing ? (
            <ComposeEditor
              onClose={() => {
                closeEmail()
                returnFocusToList()
              }}
              sessionSignal={sessionAbort.signal}
            />
          ) : selectedThread ? (
            selectedIsDraft ? (
              <DraftEditor
                key={selectedKey}
                row={selectedThread}
                detail={draftDetail}
                detailLoading={draftDetailLoading}
                sessionSignal={sessionAbort.signal}
                onSent={() => {
                  leftSends.forgetDraft(selectedThread.draftId)
                  handleDraftSent(listRowKey(selectedThread))
                }}
                onDraftDiscard={() => handleDraftDiscard(selectedThread)}
                discardError={
                  draftDiscard && draftDiscard.rowKey === selectedKey ? draftDiscard.error : null
                }
              />
            ) : (
              <EmailDetail
                key={selectedThread.id}
                thread={selectedThread}
                folder={selectedFolder}
                waiting={selectedWaiting}
                preview={opened?.preview}
                labels={labels}
                sessionSignal={sessionAbort.signal}
                onThreadRemoved={handleThreadRemoved}
                onRestore={() => void handleThreadAction(selectedThread, 'restore')}
                onComposerClosed={() => returnFocusToList(selectionRef.current)}
                onTriageAction={(action, at) =>
                  handleThreadAction(selectedThread, action, at, true)
                }
                onThreadReadChanged={handleThreadReadChanged}
                onThreadStarChanged={handleThreadStarChanged}
                onThreadLabelChanged={handleThreadLabelChanged}
              />
            )
          ) : (
            <div className="reader-empty">
              <Inbox size={22} strokeWidth={1.5} aria-hidden="true" />
              <h2>{caughtUp ? 'All caught up' : 'No conversation selected'}</h2>
              <p>
                {caughtUp
                  ? `No more conversations in ${queuedGroup ?? 'Open'}.`
                  : 'Choose a conversation to read it here.'}
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
export default App
