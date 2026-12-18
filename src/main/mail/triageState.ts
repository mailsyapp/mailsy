import type { TriageGroup } from '../../shared/types'

export const WAITING_MS = 30 * 24 * 60 * 60 * 1000

export interface TriageState {
  startedAt: number
  initialUnread: string[]
  moves: Record<string, { at: number; group: 'Open' | 'Settled' }>
}

interface Message {
  labelIds?: string[] | null
  internalDate?: string | null
}

export function classifyThread(
  messages: Message[],
  snoozeLabel: string | null,
  startedAt: number,
  initialUnread: boolean,
  move: TriageState['moves'][string] | undefined,
  now: number
): { group: TriageGroup; waitingUntil?: number; reopened?: true } | null {
  const delivered = messages.filter(
    (message) => !message.labelIds?.some((label) => ['DRAFT', 'TRASH', 'SPAM'].includes(label))
  )
  if (!delivered.length) return null
  const hasLabel = (label: string): boolean =>
    delivered.some((message) => message.labelIds?.includes(label))
  if (hasLabel('SNOOZED') || (snoozeLabel && hasLabel(snoozeLabel))) return { group: 'Snoozed' }
  const latest = delivered.reduce((last, message) =>
    Number(message.internalDate ?? 0) >= Number(last.internalDate ?? 0) ? message : last
  )
  const at = Number(latest.internalDate ?? 0)
  const inInbox = hasLabel('INBOX')
  if (move && at <= move.at) {
    if (move.group === 'Settled') {
      return inInbox ? { group: 'Open', reopened: true } : { group: 'Settled' }
    }
    if (inInbox) return { group: 'Open' }
  }
  if (inInbox && initialUnread && at <= startedAt) return { group: 'Open' }
  if (latest.labelIds?.includes('SENT')) {
    return at + WAITING_MS > now
      ? { group: 'Waiting', waitingUntil: at + WAITING_MS }
      : { group: 'Settled' }
  }
  return { group: inInbox && at > startedAt ? 'Open' : 'Settled' }
}
