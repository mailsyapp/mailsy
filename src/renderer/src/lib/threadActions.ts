import type { MailFolder, ModifyLabelsRequest } from '../../../shared/types'

export type LabelChange = Pick<ModifyLabelsRequest, 'addLabelIds' | 'removeLabelIds'>

export const THREAD_ACTIONS = {
  archive: { removeLabelIds: ['INBOX'] },
  delete: { addLabelIds: ['TRASH'], removeLabelIds: ['INBOX'] },
  reportSpam: { addLabelIds: ['SPAM'], removeLabelIds: ['INBOX'] },
  notSpam: { addLabelIds: ['INBOX'], removeLabelIds: ['SPAM'] },
  markRead: { removeLabelIds: ['UNREAD'] },
  markUnread: { addLabelIds: ['UNREAD'] },
  star: { addLabelIds: ['STARRED'] },
  unstar: { removeLabelIds: ['STARRED'] }
} satisfies Record<string, LabelChange>

export type ThreadAction = keyof typeof THREAD_ACTIONS

export function userLabelChange(labelId: string, applied: boolean): LabelChange {
  return applied ? { addLabelIds: [labelId] } : { removeLabelIds: [labelId] }
}

const inFlightWrites = new Map<string, Promise<void>>()

function writeKey(threadId: string, change: LabelChange): string {
  const add = [...(change.addLabelIds ?? [])].sort().join(',')
  const remove = [...(change.removeLabelIds ?? [])].sort().join(',')
  return `${threadId}|${add}|${remove}`
}

export function modifyThread(threadId: string, change: LabelChange): Promise<void> {
  const key = writeKey(threadId, change)
  const pending = inFlightWrites.get(key)
  if (pending) return pending
  const request = window.api
    .modifyLabels({ kind: 'thread', id: threadId, ...change })
    .finally(() => {
      inFlightWrites.delete(key)
    })
  inFlightWrites.set(key, request)
  return request
}

const REPORT_SPAM_FOLDERS: MailFolder[] = ['inbox', 'all', 'starred', 'label']
const NO_DELETE_FOLDERS: MailFolder[] = ['trash', 'drafts', 'spam', 'snoozed']

export function folderAllowsAction(
  folder: MailFolder,
  action: 'archive' | 'delete' | 'reportSpam' | 'notSpam'
): boolean {
  if (action === 'archive') return folder === 'inbox'
  if (action === 'delete') return !NO_DELETE_FOLDERS.includes(folder)
  if (action === 'reportSpam') return REPORT_SPAM_FOLDERS.includes(folder)
  return folder === 'spam'
}

export interface BulkModifyResult {
  succeeded: string[]
  failed: { threadId: string; error: unknown }[]
}

const BULK_CONCURRENCY = 4

export async function modifyThreads(
  threadIds: string[],
  change: LabelChange
): Promise<BulkModifyResult> {
  const result: BulkModifyResult = { succeeded: [], failed: [] }
  const outcomes = new Map<string, unknown>()
  const queue = [...threadIds]
  async function drain(): Promise<void> {
    for (let threadId = queue.shift(); threadId !== undefined; threadId = queue.shift()) {
      try {
        await modifyThread(threadId, change)
      } catch (error) {
        outcomes.set(threadId, error)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(BULK_CONCURRENCY, queue.length) }, drain))
  for (const threadId of threadIds) {
    if (outcomes.has(threadId)) result.failed.push({ threadId, error: outcomes.get(threadId) })
    else result.succeeded.push(threadId)
  }
  return result
}
