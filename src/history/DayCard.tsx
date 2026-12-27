import { type ClockEntry, toPairs } from '../domain/clock'
import { type DayKey, toTimeValue } from '../domain/workday'
import { formatDay } from '../ui/format'
import type { EntryEdit } from './EntryDialog'

interface Props {
  day: DayKey
  entries: ClockEntry[]
  isToday: boolean
  onEdit: (edit: EntryEdit) => void
}

export function DayCard({ day, entries, isToday, onEdit }: Props) {
  const unmatched = entries.length % 2 === 1

  const clock = (label: 'In' | 'Out', entry: ClockEntry) => (
    <button type="button" className="clock" onClick={() => onEdit({ day, entry })}>
      <span>{label}</span> {toTimeValue(entry.at)}
    </button>
  )

  return (
    <section className="day" aria-labelledby={`day-${day}`}>
      <header>
        <h2 id={`day-${day}`}>{formatDay(day)}</h2>
        <button
          type="button"
          className="day-add"
          aria-label={`Add a clock on ${formatDay(day)}`}
          onClick={() => onEdit({ day })}
        >
          Add
        </button>
      </header>
      <ul>
        {toPairs(entries).map((pair) => (
          <li key={pair.in.id}>
            {clock('In', pair.in)}
            {pair.out ? (
              clock('Out', pair.out)
            ) : isToday ? (
              <p className="clock open">Still clocked in</p>
            ) : (
              <button type="button" className="clock missing" onClick={() => onEdit({ day })}>
                <span>Out</span> Missing
              </button>
            )}
          </li>
        ))}
      </ul>
      {unmatched && !isToday && (
        <p className="day-warning">
          This day has an odd number of clocks. Add the missing one, or delete an extra one.
        </p>
      )}
    </section>
  )
}
