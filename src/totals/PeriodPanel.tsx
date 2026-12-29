import type { CalcRule } from '../domain/calcRule'
import { type DayTotal, sumOf } from '../domain/totals'
import { Row } from './Row'
import {
  deductions,
  describeRules,
  differenceOf,
  extras,
  formatDifference,
  formatDuration,
  formatPercent,
} from './describe'

interface Props {
  id: string
  title: string
  days: DayTotal[]
  rules: CalcRule[]
}

/** The sums of a month or a year. */
export function PeriodPanel({ id, title, days, rules }: Props) {
  const total = sumOf(days)
  const difference = differenceOf(total)
  return (
    <section className="panel" aria-labelledby={id}>
      <h2 id={id} className="balance">
        <strong data-negative={difference < 0 || undefined}>{formatDifference(difference)}</strong>
        {title}
      </h2>
      <dl className="week">
        <Row label="Required">{formatDuration(total.required)}</Row>
        <Row label="Attended">{formatDuration(total.attended)}</Row>
        <Row label="Attended %">{formatPercent(total)}</Row>
        {deductions(total).map(([label, minutes]) => (
          <Row key={label} label={label}>
            {formatDuration(minutes)}
          </Row>
        ))}
        {total.missedDays > 0 && <Row label="Working days without clocks">{total.missedDays}</Row>}
        {total.incompleteDays > 0 && (
          <Row label="Days not counted, missing clock">{total.incompleteDays}</Row>
        )}
        {extras(total).map(([label, minutes]) => (
          <Row key={label} label={label}>
            {formatDuration(minutes)}
          </Row>
        ))}
      </dl>
      <p>{describeRules(rules, days)}</p>
    </section>
  )
}
