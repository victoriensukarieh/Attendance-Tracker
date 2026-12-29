import type { ClockEntry } from '../domain/clock'
import type { DayKey } from '../domain/workday'
import { formatDay } from '../ui/format'
import { ClockList } from './ClockList'
import type { EntryEdit } from './EntryDialog'

interface Props {
  day: DayKey
  entries: ClockEntry[]
  isToday: boolean
  onEdit: (edit: EntryEdit) => void
}

export function DayCard({ day, entries, isToday, onEdit }: Props) {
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
      <ClockList day={day} entries={entries} isToday={isToday} onEdit={onEdit} />
    </section>
  )
}
