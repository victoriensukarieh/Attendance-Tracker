import type { CalcRule } from '../domain/calcRule'
import { type DayTotal, sumOf } from '../domain/totals'
import { AmountRows } from './AmountRows'
import { describeRules, formatPercent } from './describe'
import { Row } from './Row'

interface Props {
  id: string
  title: string
  days: DayTotal[]
  rules: CalcRule[]
}

/** The sums of a month or a year. */
export function PeriodPanel({ id, title, days, rules }: Props) {
  const total = sumOf(days)
  return (
    <section className="panel" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <dl className="week">
        <AmountRows days={days} />
      </dl>
      <dl className="percentages">
        <div>
          <dt>Attended</dt>
          <dd>{formatPercent(total.attended, total.required)}</dd>
        </div>
        <div>
          <dt>Calculated</dt>
          <dd>{formatPercent(total.calculated, total.required)}</dd>
        </div>
      </dl>
      {(total.missedDays > 0 || total.incompleteDays > 0) && (
        <dl className="week">
          {total.missedDays > 0 && <Row label="Working days without clocks">{total.missedDays}</Row>}
          {total.incompleteDays > 0 && (
            <Row label="Days not counted, missing clock">{total.incompleteDays}</Row>
          )}
        </dl>
      )}
      <p>{describeRules(rules, days)}</p>
    </section>
  )
}
