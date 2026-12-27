import type { Week } from '../domain/schedule'
import { formatHours, groupDays, WEEKDAYS } from './describe'

interface Props {
  week: Week
  /** Takes equal days together instead of listing all seven. */
  short?: boolean
}

export function WeekHours({ week, short }: Props) {
  const rows = short
    ? groupDays(week)
    : week.map((hours, i) => ({ days: WEEKDAYS[i]!, hours: formatHours(hours) }))
  return (
    <dl className="week">
      {rows.map(({ days, hours }) => (
        <div key={days} data-off={hours === 'Off' || undefined}>
          <dt>{days}</dt>
          <dd>{hours}</dd>
        </div>
      ))}
    </dl>
  )
}
