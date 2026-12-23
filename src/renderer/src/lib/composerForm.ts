export const SEND_SHORTCUT_KEYS = 'Control+Enter Meta+Enter'
export const SEND_SHORTCUT_LABEL =
  typeof navigator !== 'undefined' && /mac/i.test(navigator.platform) ? '⌘↵' : 'Ctrl+↵'

export function blockImplicitSubmit(event: React.KeyboardEvent<HTMLFormElement>): void {
  if (
    event.key === 'Enter' &&
    event.target instanceof HTMLInputElement &&
    !event.nativeEvent.isComposing
  ) {
    event.preventDefault()
  }
}

export function handleComposerSendShortcut(event: React.KeyboardEvent<HTMLFormElement>): void {
  if (
    event.key !== 'Enter' ||
    (!event.metaKey && !event.ctrlKey) ||
    event.altKey ||
    event.shiftKey ||
    event.nativeEvent.isComposing
  )
    return
  event.preventDefault()
  event.stopPropagation()
  event.currentTarget.requestSubmit()
}
