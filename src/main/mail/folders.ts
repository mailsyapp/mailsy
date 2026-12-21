import { getGmailClient, getMailSession } from '../auth'
import type { GmailClient } from '../auth'
import type { ListFolderOptions, MailFolder, ThreadPage, ThreadSummary } from '../../shared/types'
import {
  DETAIL_CONCURRENCY,
  isNotFoundError,
  mapWithConcurrency,
  withQuotaRetry
} from './resilience'
import { resolveSnoozeLabelId } from './snooze'
import { readSnoozedPage } from './snoozePaging'
import { noteHistoryId } from './sync'
import { threadToSummary, toEmailSummary } from './message'
import { classifyThread } from './triageState'
import { getTriageState, reopenSettledThreads } from './triageStore'
import { fetchThreadMetadata } from './threadCache'
interface FolderListing {
  labelIds: string[]
  fragment?: string
}
const FOLDER_LISTING: Record<Exclude<MailFolder, 'drafts'>, FolderListing> = {
  label: { labelIds: [] },
  all: { labelIds: [] },
  inbox: { labelIds: ['INBOX'] },
  sent: { labelIds: ['SENT'] },
  trash: { labelIds: ['TRASH'] },
  spam: { labelIds: ['SPAM'] },
  starred: { labelIds: ['STARRED'] },
  snoozed: { labelIds: [] },
  important: { labelIds: ['IMPORTANT'] },
  social: { labelIds: ['CATEGORY_SOCIAL'] },
  promotions: { labelIds: ['CATEGORY_PROMOTIONS'] },
  updates: { labelIds: ['CATEGORY_UPDATES'] },
  forums: { labelIds: ['CATEGORY_FORUMS'] }
}
async function fetchDrafts(
  gmail: GmailClient,
  session: symbol,
  options: ListFolderOptions,
  maxResults: number,
  q: string | undefined
): Promise<ThreadPage> {
  const list = await withQuotaRetry(
    () =>
      gmail.users.drafts.list({
        userId: 'me',
        maxResults,
        ...(options.pageToken ? { pageToken: options.pageToken } : {}),
        ...(q ? { q } : {})
      }),
    session,
    { method: 'drafts.list', cost: 5, site: 'fetchDrafts:list' }
  )
  const skip = new Set(options.skipRowIds)
  const drafts = (list.data.drafts ?? []).flatMap((d) =>
    d.id && !skip.has(d.id) ? [{ id: d.id }] : []
  )
  async function fetchDraftMessage(id: string): Promise<ThreadSummary | null> {
    const full = await withQuotaRetry(
      () =>
        gmail.users.drafts.get({
          userId: 'me',
          id,
          format: 'metadata'
        }),
      session,
      { method: 'drafts.get', cost: 20, site: 'fetchDrafts:get' }
    )
    const msg = full.data.message ?? {}
    if (!msg.id || !msg.threadId) return null
    const summary = toEmailSummary(msg.id, msg, full.data.id ?? id)
    return {
      id: summary.threadId,
      subject: summary.subject,
      snippet: summary.snippet,
      participants: summary.from ? [summary.from] : [],
      date: summary.date,
      messageIds: [summary.id],
      unreadCount: summary.unread ? 1 : 0,
      starred: summary.starred,
      ...(summary.draftId ? { draftId: summary.draftId } : {})
    }
  }
  const results = await mapWithConcurrency(drafts, DETAIL_CONCURRENCY, async ({ id: draftId }) => {
    try {
      return await fetchDraftMessage(draftId)
    } catch (e) {
      if (!isNotFoundError(e)) throw e
      console.warn(`skipping unreadable draft ${draftId}:`, e)
      return null
    }
  })
  const threads = results.filter((r): r is ThreadSummary => r !== null)
  return { threads, nextPageToken: list.data.nextPageToken ?? null }
}
async function fetchSnoozed(
  gmail: GmailClient,
  session: symbol,
  options: ListFolderOptions,
  maxResults: number,
  userQuery: string | undefined
): Promise<ThreadPage> {
  const nativeQuery = [userQuery, 'in:snoozed'].filter((part) => part).join(' ')
  const mailSnoozeLabelId = await resolveSnoozeLabelId(gmail, false)
  const { ids, nextPageToken } = await readSnoozedPage(
    options.pageToken,
    async (pageToken) =>
      (
        await withQuotaRetry(
          () =>
            gmail.users.threads.list({
              userId: 'me',
              maxResults,
              pageToken,
              q: nativeQuery
            }),
          session,
          { method: 'threads.list', cost: 100, site: 'fetchSnoozed:native' }
        )
      ).data,
    mailSnoozeLabelId
      ? async (pageToken) =>
          (
            await withQuotaRetry(
              () =>
                gmail.users.threads.list({
                  userId: 'me',
                  maxResults,
                  pageToken,
                  labelIds: [mailSnoozeLabelId],
                  ...(userQuery ? { q: userQuery } : {})
                }),
              session,
              { method: 'threads.list', cost: 100, site: 'fetchSnoozed:label' }
            )
          ).data
      : null
  )
  const skip = new Set(options.skipRowIds)
  const threads = await mapWithConcurrency(
    ids.filter((id) => !skip.has(id)),
    DETAIL_CONCURRENCY,
    async (id): Promise<ThreadSummary> => {
      const thread = await fetchThreadMetadata(gmail, session, id)
      noteHistoryId(thread.historyId, session)
      return threadToSummary(thread, mailSnoozeLabelId ?? undefined)
    }
  )
  return { threads, nextPageToken }
}
export async function fetchFolder(options: ListFolderOptions = {}): Promise<ThreadPage> {
  const gmail = getGmailClient()
  const session = getMailSession()
  const maxResults = Math.min(Math.max(options.maxResults ?? 30, 1), 100)
  const userQuery = options.q?.trim() || undefined
  const folder = options.folder ?? 'inbox'
  if (options.triageGroup === 'Snoozed') {
    return fetchSnoozed(gmail, session, options, maxResults, undefined)
  }
  if (options.triageGroup) {
    return fetchTriage(gmail, session, options.triageGroup, options, maxResults)
  }
  if (folder === 'drafts') return fetchDrafts(gmail, session, options, maxResults, userQuery)
  if (folder === 'snoozed') return fetchSnoozed(gmail, session, options, maxResults, userQuery)
  const userLabelId = folder === 'label' ? options.userLabelId : undefined
  if (folder === 'label' && !userLabelId) throw new Error('A user label view needs a label id')
  const { labelIds, fragment } = userLabelId
    ? { labelIds: [userLabelId], fragment: undefined }
    : FOLDER_LISTING[folder]
  const q = fragment ? [userQuery, fragment].filter((part) => part).join(' ') : userQuery
  const list = await withQuotaRetry(
    () =>
      gmail.users.threads.list({
        userId: 'me',
        maxResults,
        ...(options.pageToken ? { pageToken: options.pageToken } : {}),
        ...(q ? { q } : {}),
        ...(labelIds.length > 0 ? { labelIds } : {})
      }),
    session,
    { method: 'threads.list', cost: 100, site: 'fetchFolder:list' }
  )
  const skip = new Set(options.skipRowIds)
  const ids = (list.data.threads ?? []).flatMap((t) => (t.id && !skip.has(t.id) ? [t.id] : []))
  const snoozeLabelId =
    folder === 'all' && ids.length ? await resolveSnoozeLabelId(gmail, false) : null
  const threads = await mapWithConcurrency(
    ids,
    DETAIL_CONCURRENCY,
    async (id): Promise<ThreadSummary> => {
      const thread = await fetchThreadMetadata(gmail, session, id)
      noteHistoryId(thread.historyId, session)
      return threadToSummary(thread, snoozeLabelId ?? undefined)
    }
  )
  return { threads, nextPageToken: list.data.nextPageToken ?? null }
}

async function fetchTriage(
  gmail: GmailClient,
  session: symbol,
  group: 'Open' | 'Waiting' | 'Settled',
  options: ListFolderOptions,
  maxResults: number
): Promise<ThreadPage> {
  const q = group === 'Waiting' ? 'in:sent newer_than:30d -in:snoozed' : '-in:snoozed'
  const labelIds = group === 'Open' ? ['INBOX'] : undefined
  if (group === 'Settled' && options.countOnly) {
    const { data } = await withQuotaRetry(
      () => gmail.users.threads.list({ userId: 'me', q, maxResults: 1 }),
      session,
      { method: 'threads.list', cost: 100, site: 'fetchTriage:Settled:count' }
    )
    return { threads: [], nextPageToken: null, total: data.resultSizeEstimate ?? undefined }
  }
  const [state, snoozeLabel] = await Promise.all([
    getTriageState(gmail, session),
    resolveSnoozeLabelId(gmail, false)
  ])
  const skip = new Set(options.skipRowIds)
  const initialUnread = new Set(state.initialUnread)
  const reopened = new Set<string>()
  const now = Date.now()
  const threads: ThreadSummary[] = []
  let pageToken = options.pageToken ?? undefined
  let total: number | undefined
  for (let pages = 0; pages < 3 && threads.length === 0; pages++) {
    const { data } = await withQuotaRetry(
      () => gmail.users.threads.list({ userId: 'me', labelIds, q, maxResults, pageToken }),
      session,
      { method: 'threads.list', cost: 100, site: `fetchTriage:${group}` }
    )
    if (pages === 0 && group === 'Settled') total = data.resultSizeEstimate ?? undefined
    const ids = (data.threads ?? []).flatMap(({ id }) => (id && !skip.has(id) ? [id] : []))
    const rows = await mapWithConcurrency(ids, DETAIL_CONCURRENCY, async (id) => {
      try {
        const thread = await fetchThreadMetadata(gmail, session, id)
        noteHistoryId(thread.historyId, session)
        const triage = classifyThread(
          thread.messages ?? [],
          snoozeLabel,
          state.startedAt,
          initialUnread.has(id),
          state.moves[id],
          now
        )
        if (triage?.reopened) reopened.add(id)
        if (triage?.group !== group) return null
        const row = threadToSummary(thread, snoozeLabel ?? undefined)
        if (triage.waitingUntil !== undefined) row.waitingUntil = triage.waitingUntil
        return row
      } catch (error) {
        if (!isNotFoundError(error)) throw error
        return null
      }
    })
    for (const row of rows) {
      if (row) threads.push(row)
    }
    pageToken = data.nextPageToken ?? undefined
    if (!pageToken) break
  }
  await reopenSettledThreads(reopened, state, session)
  return { threads, nextPageToken: pageToken ?? null, ...(total !== undefined ? { total } : {}) }
}
