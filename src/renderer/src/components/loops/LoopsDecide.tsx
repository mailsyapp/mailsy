import type { LoopDecision, LoopSuggestion } from '../../../../shared/loops'
import { momentLabel } from '../../lib/loopsFormat'

const DECISIONS: LoopDecision[] = ['reply', 'wait', 'schedule', 'file', 'drop']

const DECISION_LABELS: Record<LoopDecision, string> = {
  reply: 'Reply',
  wait: 'Wait',
  schedule: 'Schedule',
  file: 'File',
  drop: 'Drop'
}

interface LoopsDecideProps {
  suggestions: LoopSuggestion[]
  showFiled: boolean
  onShowFiled: (show: boolean) => void
  onDecide: (suggestion: LoopSuggestion, choice: LoopDecision) => void
}

export function LoopsDecide({
  suggestions,
  showFiled,
  onShowFiled,
  onDecide
}: LoopsDecideProps): React.JSX.Element {
  return (
    <div className="loops-decide">
      <div className="loops-toolbar">
        <label className="loops-check">
          <input
            type="checkbox"
            checked={showFiled}
            onChange={(e) => onShowFiled(e.target.checked)}
          />
          Review auto-filed mail
        </label>
      </div>
      {suggestions.length === 0 && (
        <p className="loops-empty">
          {showFiled ? 'No auto-filed mail today.' : 'Nothing left to decide today.'}
        </p>
      )}
      {suggestions.map((suggestion) => (
        <article
          key={suggestion.id}
          className="decide-card"
          aria-label={`Decision for ${suggestion.subject || '(no subject)'}`}
        >
          <div className="decide-card-head">
            <strong>{suggestion.fromName || suggestion.fromEmail}</strong>
            <span>{momentLabel(suggestion.date)}</span>
          </div>
          <h4>{suggestion.subject || '(no subject)'}</h4>
          <p className="decide-suggestion">
            <span className={`decide-pill ${suggestion.decision}`}>
              {DECISION_LABELS[suggestion.decision]}
            </span>
            {suggestion.bucket && <span className="loop-badge">{suggestion.bucket}</span>}
            {suggestion.reason}
          </p>
          {suggestion.evidenceQuote && (
            <blockquote className="loop-quote">
              {suggestion.evidenceQuote}
              {!suggestion.evidenceVerified && (
                <span className="loop-badge flagged">Quote not found in the message</span>
              )}
            </blockquote>
          )}
          {suggestion.loops.map((loop) => (
            <p key={`${loop.id}-${loop.type}`} className="loop-card-source">
              {loop.type} L{loop.id}: {loop.action}
            </p>
          ))}
          <div
            className="loop-card-actions"
            role="group"
            aria-label={`Your decision for ${suggestion.subject}`}
          >
            {DECISIONS.map((choice) => (
              <button
                key={choice}
                type="button"
                className={choice === suggestion.decision ? 'suggested' : undefined}
                onClick={() => onDecide(suggestion, choice)}
              >
                {choice === suggestion.decision
                  ? `Accept: ${DECISION_LABELS[choice]}`
                  : DECISION_LABELS[choice]}
              </button>
            ))}
          </div>
        </article>
      ))}
    </div>
  )
}
