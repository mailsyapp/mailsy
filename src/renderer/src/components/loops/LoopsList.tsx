import { useState } from 'react'
import type {
  LoopCorrection,
  LoopDirection,
  LoopItem,
  NewLoopRequest
} from '../../../../shared/loops'
import { errorMessage } from '../../lib/format'
import { LoopCard } from './LoopCard'

const COLUMNS: { direction: LoopDirection; title: string; empty: string }[] = [
  { direction: 'i_owe', title: 'I owe', empty: 'You owe nothing right now.' },
  { direction: 'owed_to_me', title: 'Owed to me', empty: 'Nobody owes you anything right now.' }
]

interface LoopsListProps {
  loops: LoopItem[]
  now: number
  showResolved: boolean
  onShowResolved: (show: boolean) => void
  onCorrect: (loop: LoopItem, kind: LoopCorrection) => Promise<void>
  onAdd: (input: NewLoopRequest) => Promise<void>
}

export function LoopsList({
  loops,
  now,
  showResolved,
  onShowResolved,
  onCorrect,
  onAdd
}: LoopsListProps): React.JSX.Element {
  const [adding, setAdding] = useState(false)
  const [direction, setDirection] = useState<LoopDirection>('i_owe')
  const [person, setPerson] = useState('')
  const [action, setAction] = useState('')
  const [deadline, setDeadline] = useState('')
  const [addError, setAddError] = useState<string | null>(null)

  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    setAddError(null)
    try {
      await onAdd({ direction, person, action, deadline: deadline || null })
      setPerson('')
      setAction('')
      setDeadline('')
      setAdding(false)
    } catch (e) {
      setAddError(errorMessage(e))
    }
  }

  return (
    <div className="loops-list">
      <div className="loops-toolbar">
        <label className="loops-check">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => onShowResolved(e.target.checked)}
          />
          Show closed
        </label>
        <button type="button" aria-expanded={adding} onClick={() => setAdding((was) => !was)}>
          Add a missed loop
        </button>
      </div>
      {adding && (
        <form className="loops-add" aria-label="Add a missed loop" onSubmit={submit}>
          <label>
            Who owes it
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as LoopDirection)}
            >
              <option value="i_owe">I owe</option>
              <option value="owed_to_me">Owed to me</option>
            </select>
          </label>
          <label>
            Person
            <input value={person} required onChange={(e) => setPerson(e.target.value)} />
          </label>
          <label className="loops-add-action">
            Action
            <input
              value={action}
              required
              placeholder="Send Priya the revised quote"
              onChange={(e) => setAction(e.target.value)}
            />
          </label>
          <label>
            Deadline
            <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </label>
          <button type="submit">Add loop</button>
          {addError && <p className="error">{addError}</p>}
        </form>
      )}
      <div className="loops-columns">
        {COLUMNS.map((column) => {
          const own = loops.filter((loop) => loop.direction === column.direction)
          const open = own.filter((loop) => loop.status === 'open')
          const resolved = own.filter((loop) => loop.status !== 'open')
          return (
            <section key={column.direction} className="loops-column" aria-label={column.title}>
              <h3>
                {column.title} <span className="loops-count">{open.length}</span>
              </h3>
              {open.length === 0 && <p className="loops-empty">{column.empty}</p>}
              {open.map((loop) => (
                <LoopCard key={loop.id} loop={loop} now={now} onCorrect={onCorrect} />
              ))}
              {showResolved && resolved.length > 0 && (
                <>
                  <h4 className="loops-subheading">Closed</h4>
                  {resolved.map((loop) => (
                    <LoopCard key={loop.id} loop={loop} now={now} onCorrect={onCorrect} />
                  ))}
                </>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
