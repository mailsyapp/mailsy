export const SIGNATURE_BLOCK_CLASS = 'mailsy-signature'

export const SIGNATURE_BLOCK_SELECTOR = `.${SIGNATURE_BLOCK_CLASS}`

export function loadSignature(): string {
  try {
    return window.localStorage.getItem('mailsy.signature') ?? ''
  } catch {
    return ''
  }
}

export function saveSignature(text: string): void {
  try {
    window.localStorage.setItem('mailsy.signature', text)
  } catch {
    return
  }
}

export function hasContentOutsideSignature(html: string): boolean {
  const template = document.createElement('template')
  template.innerHTML = html
  for (const block of template.content.querySelectorAll(SIGNATURE_BLOCK_SELECTOR)) block.remove()
  if ((template.content.textContent ?? '').trim() !== '') return true
  return (
    template.content.querySelector('img, video, audio, iframe, object, embed, input, table, hr') !==
    null
  )
}
