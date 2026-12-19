import { AlarmClock, Check } from 'lucide-react'
import type { SwipeAction } from '../hooks/useThreadSwipe'

export function SwipeReveal({
  direction,
  armed
}: {
  direction: SwipeAction
  armed: boolean
}): React.JSX.Element {
  return (
    <span className={`swipe-reveal ${direction}${armed ? ' armed' : ''}`} aria-hidden="true">
      {direction === 'settle' ? (
        <>
          <Check /> Settle
        </>
      ) : (
        <>
          Snooze <AlarmClock />
        </>
      )}
    </span>
  )
}
