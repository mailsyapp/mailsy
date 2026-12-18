import { useId, useRef } from 'react'
import { useSubscription } from '../hooks/useSubscription'
import { useTimers } from '../hooks/useTimers'

export function Tooltips(): React.JSX.Element {
  const id = useId()
  const popup = useRef<HTMLDivElement>(null)
  const timers = useTimers()
  useSubscription(true, () => {
    const node = popup.current
    if (!node) return () => {}
    const tooltip = node
    const controller = new AbortController()
    const { signal } = controller
    let anchor: HTMLElement | null = null
    let warmUntil = 0

    function hide(): void {
      timers.cancel('tooltip')
      if (tooltip.matches(':popover-open')) {
        tooltip.hidePopover()
        warmUntil = performance.now() + 300
      }
      if (anchor) {
        const descriptions = (anchor.getAttribute('aria-describedby') ?? '')
          .split(/\s+/)
          .filter((value) => value && value !== id)
        if (descriptions.length) anchor.setAttribute('aria-describedby', descriptions.join(' '))
        else anchor.removeAttribute('aria-describedby')
      }
      anchor = null
    }

    function position(): void {
      if (!anchor?.isConnected) return hide()
      const rect = anchor.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = tooltip
      const left = Math.max(
        6,
        Math.min(rect.left + (rect.width - width) / 2, innerWidth - width - 6)
      )
      const top =
        rect.bottom + height + 11 <= innerHeight
          ? rect.bottom + 5
          : Math.max(6, rect.top - height - 5)
      Object.assign(tooltip.style, { left: `${left}px`, top: `${top}px` })
    }

    function show(target: HTMLElement): void {
      if (target === anchor) {
        timers.cancel('tooltip-hide')
        return
      }
      hide()
      timers.cancel('tooltip-hide')
      anchor = target
      const open = (): void => {
        const label = target.dataset.tooltip
        if (!target.isConnected || !label) return hide()
        tooltip.textContent = label
        tooltip.showPopover()
        position()
        target.setAttribute(
          'aria-describedby',
          [target.getAttribute('aria-describedby'), id].filter(Boolean).join(' ')
        )
      }
      if (performance.now() < warmUntil) open()
      else timers.start('tooltip', 400, open)
    }

    const from = (target: EventTarget | null): HTMLElement | null =>
      target instanceof Element ? target.closest<HTMLElement>('[data-tooltip]') : null
    document.addEventListener(
      'pointerover',
      (event) => {
        if (event.pointerType === 'touch') return
        if (event.target === tooltip) timers.cancel('tooltip-hide')
        const target = from(event.target)
        if (target) show(target)
      },
      { signal }
    )
    document.addEventListener(
      'pointerout',
      (event) => {
        const leaving = event.target === tooltip || from(event.target) === anchor
        if (
          anchor &&
          leaving &&
          from(event.relatedTarget) !== anchor &&
          event.relatedTarget !== tooltip
        ) {
          timers.cancel('tooltip')
          timers.start('tooltip-hide', 120, hide)
        }
      },
      { signal }
    )
    document.addEventListener(
      'focusin',
      (event) => {
        const target = from(event.target)
        if (target?.matches(':focus-visible')) show(target)
      },
      { signal }
    )
    document.addEventListener(
      'focusout',
      (event) => {
        if (from(event.target) === anchor && anchor) hide()
      },
      { signal }
    )
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') hide()
      },
      { signal }
    )
    document.addEventListener('click', hide, { signal })
    window.addEventListener(
      'scroll',
      () => {
        if (anchor) hide()
      },
      { capture: true, signal }
    )
    window.addEventListener(
      'resize',
      () => {
        if (tooltip.matches(':popover-open')) position()
      },
      { signal }
    )
    return () => {
      controller.abort()
      timers.cancel('tooltip-hide')
      hide()
    }
  })
  return <div ref={popup} id={id} className="app-tooltip" role="tooltip" popover="manual" />
}
