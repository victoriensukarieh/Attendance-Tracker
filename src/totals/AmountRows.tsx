import { type DayTotal, sumOf } from '../domain/totals'
import { Row } from './Row'
import {
  deductions,
  extraCalculated,
  extrasOf,
  formatDifference,
  formatDuration,
} from './describe'

/** The amounts of one or more days together, in the order they are worked out. */
export function AmountRows({ days }: { days: DayTotal[] }) {
  const total = sumOf(days)
  const extra = extraCalculated(total)
  return (
    <>
      <Row label="Required">{formatDuration(total.required)}</Row>
      <Row label="Attended">{formatDuration(total.attended)}</Row>
      {extrasOf(days).map(({ label, minutes, note }) => (
        <Row key={label} label={label} note={note}>
          {formatDuration(minutes)}
        </Row>
      ))}
      {deductions(total).map(([label, minutes]) => (
        <Row key={label} label={label}>
          {formatDuration(minutes)}
        </Row>
      ))}
      <Row label="Extra calculated">
        <span data-negative={extra < 0 || undefined}>{formatDifference(extra)}</span>
      </Row>
    </>
  )
}
