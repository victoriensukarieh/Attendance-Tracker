import { DEFAULT_WEEK, type Week } from '../domain/schedule'
import { PickerField } from '../ui/PickerField'
import { WEEKDAYS } from './describe'

interface Props {
  week: Week
  /** Position of the day whose hours aren't valid, if any. */
  invalidDay: number | null
  errorId: string
  onChange: (week: Week) => void
}

export function WeekEditor({ week, invalidDay, errorId, onChange }: Props) {
  const firstWorked = week.findIndex((hours) => hours !== null)
  const model = week[firstWorked] ?? DEFAULT_WEEK[0]!
  const uneven = week.some((h) => h && (h.start !== model.start || h.end !== model.end))

  const setDay = (day: number, hours: Week[number]) =>
    onChange(week.map((old, i) => (i === day ? hours : old)))

  return (
    <fieldset className="week-editor">
      <legend className="picker-label">Working days and hours</legend>
      {week.map((hours, i) => {
        const day = WEEKDAYS[i]!
        const field = (label: 'start' | 'end') => (
          <PickerField
            type="time"
            compact
            label={`${day} ${label}`}
            value={hours![label]}
            invalid={invalidDay === i}
            errorId={errorId}
            onChange={(value) => setDay(i, { ...hours!, [label]: value })}
          />
        )
        return (
          <div key={day} className="week-editor-day" data-invalid={invalidDay === i || undefined}>
            <label className="day-toggle">
              <input
                type="checkbox"
                aria-label={`Work on ${day}`}
                checked={hours !== null}
                onChange={(e) => setDay(i, e.target.checked ? { ...model } : null)}
              />
              <span aria-hidden="true">{day.slice(0, 3)}</span>
            </label>
            {hours ? (
              <>
                {field('start')}
                {field('end')}
              </>
            ) : (
              <span className="day-off">Off</span>
            )}
          </div>
        )
      })}
      {uneven && (
        <button
          type="button"
          className="same-hours"
          onClick={() => onChange(week.map((hours) => hours && { ...model }))}
        >
          Use {WEEKDAYS[firstWorked]}’s hours for all
        </button>
      )}
    </fieldset>
  )
}
