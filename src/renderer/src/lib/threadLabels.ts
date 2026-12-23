import type { ModifyLabelsRequest } from '../../../shared/types'

export function threadLabels(id: string, add: string[] = [], remove: string[] = []): Promise<void> {
  const request: ModifyLabelsRequest = {
    kind: 'thread',
    id,
    ...(add.length ? { addLabelIds: add } : {}),
    ...(remove.length ? { removeLabelIds: remove } : {})
  }
  return window.api.modifyLabels(request)
}
