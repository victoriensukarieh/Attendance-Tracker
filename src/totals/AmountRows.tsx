import type { Amounts } from '../domain/totals'
import { Row } from './Row'
import {
  deductions,
  describeLeftOut,
  differenceOf,
  extras,
  formatDifference,
  formatDuration,
  formatPercent,
} from './describe'

interface Props {
  total: Amounts
  /** Whether to show the attended part as a percentage too. */
  percentage?: boolean
}

/** The amounts of a day, month or year. Everything but the notes is calculated time only. */
export function AmountRows({ total, percentage }: Props) {
  const difference = differenceOf(total)
  return (
    <>
      <Row label="Required">{formatDuration(total.required)}</Row>
      <Row label="Attended" note={describeLeftOut(total)}>
        {formatDuration(total.attended)}
      </Row>
      {percentage && <Row label="Attended %">{formatPercent(total)}</Row>}
      <Row label="Difference">
        <span data-negative={difference < 0 || undefined}>{formatDifference(difference)}</span>
      </Row>
      {[...deductions(total), ...extras(total)].map(([label, minutes]) => (
        <Row key={label} label={label}>
          {formatDuration(minutes)}
        </Row>
      ))}
    </>
  )
}
