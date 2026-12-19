import type { ThreadSummary } from '../../../shared/types'
import type { SwipeAction } from '../hooks/useThreadSwipe'
import { readerDateLabel, senderNameOf } from '../lib/format'

export function ReaderNextCard({
  thread,
  action
}: {
  thread: ThreadSummary
  action: SwipeAction | null
}): React.JSX.Element {
  const participants = thread.participants.map(senderNameOf).join(', ')
  return (
    <div className={`reader-next-card${action ? ` ${action}` : ''}`} aria-hidden="true">
      <div className="reader-next-card-body">
        <h2>{thread.subject}</h2>
        <p className="reader-next-card-meta">
          <span>{participants}</span>
          <time>{readerDateLabel(thread.date)}</time>
        </p>
        <p className="reader-next-card-snippet">{thread.snippet}</p>
      </div>
    </div>
  )
}
