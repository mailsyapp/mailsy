import { getGmailClient, getMailSession } from '../auth'
import type { GmailClient } from '../auth'
import type { ModifyLabelsRequest } from '../../shared/types'
import { withQuotaRetry } from './resilience'
import { getTriageState, recordTriageMove } from './triageStore'

function assertModifyFields(request: ModifyLabelsRequest): void {
  if (
    !request ||
    (request.kind !== 'message' && request.kind !== 'thread') ||
    (!(request.settle === true && request.kind === 'thread') &&
      (!request.addLabelIds || request.addLabelIds.length === 0) &&
      (!request.removeLabelIds || request.removeLabelIds.length === 0)) ||
    request.addLabelIds?.some((id) => typeof id !== 'string') ||
    request.removeLabelIds?.some((id) => typeof id !== 'string')
  ) {
    throw new Error('Invalid modify request')
  }
  if (typeof request.id !== 'string' || !request.id.trim()) {
    throw new Error('Message or thread ID is required')
  }
}

export async function modifyLabels(request: ModifyLabelsRequest): Promise<void> {
  assertModifyFields(request)

  const gmail: GmailClient = getGmailClient()
  const session = getMailSession()
  const triageMove =
    request.kind === 'thread'
      ? request.addLabelIds?.includes('INBOX')
        ? 'Open'
        : request.settle === true
          ? 'Settled'
          : null
      : null
  if (triageMove === 'Settled') await getTriageState(gmail, session)
  const at = Date.now()
  const requestBody = {
    ...(request.addLabelIds?.length ? { addLabelIds: request.addLabelIds } : {}),
    ...(request.removeLabelIds?.length ? { removeLabelIds: request.removeLabelIds } : {})
  }

  if (requestBody.addLabelIds || requestBody.removeLabelIds) {
    await withQuotaRetry(
      () =>
        request.kind === 'message'
          ? gmail.users.messages.modify({ userId: 'me', id: request.id, requestBody })
          : gmail.users.threads.modify({ userId: 'me', id: request.id, requestBody }),
      session,
      { method: 'labels.modify', cost: 10, site: 'modifyLabels' }
    )
  }
  if (triageMove === 'Settled') await recordTriageMove(request.id, triageMove, at, gmail, session)
  if (triageMove === 'Open') {
    await recordTriageMove(request.id, triageMove, at, gmail, session).catch((error: unknown) => {
      console.warn('could not record triage reopen:', error)
    })
  }
}
