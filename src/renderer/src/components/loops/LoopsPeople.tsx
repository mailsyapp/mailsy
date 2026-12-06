import type { LoopCorrection, LoopItem, LoopPerson } from '../../../../shared/loops'
import { momentLabel, spanLabel } from '../../lib/loopsFormat'
import { LoopCard } from './LoopCard'

interface LoopsPeopleProps {
  people: LoopPerson[]
  selectedId: number | null
  selectedLoops: LoopItem[]
  now: number
  onSelect: (person: LoopPerson) => void
  onCorrect: (loop: LoopItem, kind: LoopCorrection) => Promise<void>
}

export function LoopsPeople({
  people,
  selectedId,
  selectedLoops,
  now,
  onSelect,
  onCorrect
}: LoopsPeopleProps): React.JSX.Element {
  const selected = people.find((person) => person.id === selectedId)
  if (people.length === 0) return <p className="loops-empty">No one has a loop yet.</p>
  return (
    <div className="loops-people">
      <table className="loops-table">
        <thead>
          <tr>
            <th scope="col">Person</th>
            <th scope="col">I owe</th>
            <th scope="col">Owed to me</th>
            <th scope="col">Closed</th>
            <th scope="col">Last contact</th>
            <th scope="col">My typical reply</th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <tr key={person.id} className={person.id === selectedId ? 'selected' : undefined}>
              <th scope="row">
                <button
                  type="button"
                  className="loops-person-button"
                  aria-pressed={person.id === selectedId}
                  onClick={() => onSelect(person)}
                >
                  {person.name || person.email}
                </button>
                {person.name && <span className="loops-person-email">{person.email}</span>}
              </th>
              <td>{person.openIOwe}</td>
              <td>{person.openOwedToMe}</td>
              <td>{person.closed}</td>
              <td>{person.lastContact === null ? 'n/a' : momentLabel(person.lastContact)}</td>
              <td>
                {person.typicalReplyMs === null
                  ? 'n/a'
                  : `${spanLabel(person.typicalReplyMs)} (${person.replySamples} ${person.replySamples === 1 ? 'reply' : 'replies'})`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected && (
        <section
          className="loops-column"
          aria-label={`Loops with ${selected.name || selected.email}`}
        >
          <h3>Loops with {selected.name || selected.email}</h3>
          {selectedLoops.map((loop) => (
            <LoopCard key={loop.id} loop={loop} now={now} onCorrect={onCorrect} />
          ))}
        </section>
      )}
    </div>
  )
}
