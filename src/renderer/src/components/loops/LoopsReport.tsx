import type { LoopsReport as Report } from '../../../../shared/loops'
import { dayLabel, percentLabel, spanLabel } from '../../lib/loopsFormat'

const PRECISION_TARGET = 0.85
const DAY_CHOICES = [1, 7, 30]

interface LoopsReportProps {
  report: Report
  onDays: (days: number) => void
}

export function LoopsReport({ report, onDays }: LoopsReportProps): React.JSX.Element {
  const closes = report.closedAuto + report.closedManual
  const bad = report.markedWrong + report.markedNotALoop
  const precisionVerdict =
    report.precision === null
      ? 'No extracted loops yet'
      : report.precision >= PRECISION_TARGET
        ? 'At or above the 85% target'
        : 'Below the 85% target'
  const tiles: { label: string; value: string; note: string }[] = [
    {
      label: 'Loop precision',
      value: percentLabel(report.precision),
      note: `${precisionVerdict}. ${report.extractedLoops - bad} of ${report.extractedLoops} extracted loops not marked wrong.`
    },
    {
      label: 'Missed loops',
      value: String(report.missedAddedByHand),
      note: 'Loops you added by hand.'
    },
    {
      label: 'Closed automatically',
      value: closes === 0 ? 'n/a' : percentLabel(report.closedAuto / closes),
      note: `${report.closedAuto} automatic, ${report.closedManual} by hand, ${report.autoClosesReopened} automatic closes reopened.`
    },
    {
      label: 'Suggestions accepted',
      value: percentLabel(report.acceptance),
      note: `${report.suggestionsAccepted} of ${report.suggestionsDecided} decided. ${report.autoFiled} messages auto-filed.`
    },
    {
      label: 'Email to decision',
      value:
        report.medianEmailToDecisionMs === null ? 'n/a' : spanLabel(report.medianEmailToDecisionMs),
      note: 'Median time from arrival to your decision.'
    },
    {
      label: 'Low-confidence loops',
      value: String(report.flaggedLoops),
      note: `${report.messagesProcessed} messages read, ${report.rejectedOperations} operations rejected by the evidence checks.`
    }
  ]
  return (
    <div className="loops-report">
      <div className="loops-toolbar">
        <label>
          Period{' '}
          <select value={report.days} onChange={(e) => onDays(Number(e.target.value))}>
            {DAY_CHOICES.map((days) => (
              <option key={days} value={days}>
                {days === 1 ? 'Last day' : `Last ${days} days`}
              </option>
            ))}
          </select>
        </label>
      </div>
      <dl className="report-tiles">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className={`report-tile${tile.label === 'Loop precision' && report.precision !== null && report.precision < PRECISION_TARGET ? ' below' : ''}`}
          >
            <dt>{tile.label}</dt>
            <dd>
              <span className="report-value">{tile.value}</span>
              <span className="report-note">{tile.note}</span>
            </dd>
          </div>
        ))}
      </dl>
      <table className="loops-table" aria-label="Daily numbers">
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Loops</th>
            <th scope="col">Marked wrong</th>
            <th scope="col">Decided</th>
            <th scope="col">Accepted</th>
          </tr>
        </thead>
        <tbody>
          {report.daily.map((day) => (
            <tr key={day.day}>
              <th scope="row">{dayLabel(day.day)}</th>
              <td>{day.loops}</td>
              <td>{day.bad}</td>
              <td>{day.decided}</td>
              <td>{day.accepted}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
