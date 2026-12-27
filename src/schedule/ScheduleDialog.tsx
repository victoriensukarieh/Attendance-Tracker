import { type FormEvent, useState } from 'react'
import { deleteSchedule, saveSchedule, ScheduleConflict } from '../data/schedules'
import {
  applySchedule,
  areHoursValid,
  findConflict,
  firstChange,
  type Schedule,
  scheduleOn,
  type Week,
} from '../domain/schedule'
import { type DayKey, shiftDay } from '../domain/workday'
import { formatFullDay } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'
import { PickerField } from '../ui/PickerField'
import { WEEKDAYS } from './describe'
import { WeekEditor } from './WeekEditor'
import { WeekHours } from './WeekHours'

/** What the dialog opens with. */
export interface ScheduleDraft {
  title: string
  /** The schedule being changed; a new one is added when left out. */
  id?: string
  kind: Schedule['kind']
  name?: string
  start: DayKey | ''
  end?: DayKey
  week: Week
  /** Only asks from when, as for the default hours. */
  fixedHours?: boolean
  /** Lets the user choose between regular and occasional. */
  anyKind?: boolean
}

interface Props {
  draft: ScheduleDraft
  schedules: Schedule[]
  today: DayKey
  onClose: () => void
}

/** What a change to the schedule with this id does to the other schedules and to past days, in sentences. */
function describeEffects(
  before: Schedule[],
  after: Schedule[],
  id: string,
  today: DayKey,
): string[] {
  const lines: string[] = []
  const next = after.find((s) => s.id === id)
  for (const old of before) {
    if (old.id === id) continue
    const now = after.find((s) => s.id === old.id)
    if (!now) {
      lines.push(
        old.kind === 'occasional'
          ? `${old.name} starts that same day, so it’s removed.`
          : `This replaces the regular schedule that starts on ${formatFullDay(old.start!)}.`,
      )
    } else if (old.kind === 'occasional' && now.kind === 'occasional' && now.end !== old.end) {
      lines.push(
        `${old.name} will end on ${formatFullDay(now.end)} instead of ${formatFullDay(old.end)}.`,
      )
    }
  }
  if (next?.kind === 'occasional') {
    const resumed = shiftDay(next.end, 1)
    if (scheduleOn(after, resumed).kind === 'regular') {
      lines.push(`Your regular schedule resumes on ${formatFullDay(resumed)}.`)
    }
  }
  const changed = firstChange(before, after)
  if (changed && changed < today) {
    lines.push(`This changes the hours of past days, from ${formatFullDay(changed)}.`)
  }
  return lines
}

export function ScheduleDialog({ draft, schedules, today, onClose }: Props) {
  const [id] = useState(() => draft.id ?? crypto.randomUUID())
  const [kind, setKind] = useState(draft.kind)
  const [name, setName] = useState(draft.name ?? '')
  const [start, setStart] = useState<string>(draft.start)
  const [end, setEnd] = useState<string>(draft.end ?? '')
  const [week, setWeek] = useState(draft.week)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [invalidDay, setInvalidDay] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  /** For a change to any field: the message was about the old values. */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setError(null)
      setInvalidDay(null)
    }

  // The schedule as entered, once its dates make sense.
  let next: Schedule | null = null
  if (start && kind === 'regular') next = { id, kind, start, week }
  if (start && end >= start && kind === 'occasional')
    next = { id, kind, name: name.trim(), start, end, week }

  const conflict = next && findConflict(schedules, next)
  const effects = deleting
    ? describeEffects(schedules, schedules.filter((s) => s.id !== id), id, today)
    : next && !conflict
      ? describeEffects(schedules, applySchedule(schedules, next), id, today)
      : []

  const save = async (change: () => Promise<void>) => {
    if (saving) return
    setSaving(true)
    try {
      await change()
      onClose()
    } catch (cause) {
      setSaving(false)
      setError(
        cause instanceof ScheduleConflict
          ? 'Your schedules changed since you opened this. Cancel and try again.'
          : 'The schedule couldn’t be saved on this device. Try again.',
      )
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (kind === 'occasional' && !name.trim()) return setError('Give the schedule a name.')
    if (!start) return setError('Pick a start date.')
    if (kind === 'occasional' && !end) return setError('Pick an end date.')
    if (!next) return setError('The end date is before the start date.')
    if (conflict) {
      return setError(
        `${conflict.name} already starts on ${formatFullDay(conflict.start)}. Pick an end date before that, or change ${conflict.name} first.`,
      )
    }
    if (week.every((hours) => hours === null)) return setError('Turn on at least one day.')
    const wrong = week.findIndex((hours) => hours && !areHoursValid(hours))
    if (wrong >= 0) {
      setInvalidDay(wrong)
      return setError(`${WEEKDAYS[wrong]} needs a start time and a later end time.`)
    }
    const schedule = next
    void save(() => saveSchedule(schedule))
  }

  const notes = (
    <div role="status">
      {effects.map((line) => (
        <p key={line} className="outcome">
          {line}
        </p>
      ))}
    </div>
  )
  const errorLine = (
    <p id="schedule-error" className="modal-error" role="alert">
      {error}
    </p>
  )

  if (deleting) {
    const saved = schedules.find((s) => s.id === id)
    return (
      <ModalDialog
        key="delete"
        title={`Delete ${saved?.kind === 'occasional' ? saved.name : 'this schedule'}?`}
        cancelLabel="Keep it"
        onClose={onClose}
      >
        <p className="outcome">Your regular schedule applies to its days instead.</p>
        {notes}
        {errorLine}
        <button
          type="button"
          className="danger"
          disabled={saving}
          onClick={() => save(() => deleteSchedule(id))}
        >
          Delete
        </button>
      </ModalDialog>
    )
  }

  return (
    <ModalDialog key="edit" title={draft.title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {draft.anyKind && (
          <fieldset className="choice">
            <legend className="visually-hidden">Kind of schedule</legend>
            {(['regular', 'occasional'] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="kind"
                  checked={kind === value}
                  onChange={() => edit(setKind)(value)}
                />
                {value === 'regular' ? 'Regular' : 'Occasional'}
              </label>
            ))}
          </fieldset>
        )}
        {kind === 'occasional' && (
          <label>
            <span className="picker-label">Name</span>
            <input
              type="text"
              className="text-field"
              value={name}
              placeholder="For example, Ramadan"
              maxLength={40}
              autoComplete="off"
              onChange={(e) => edit(setName)(e.target.value)}
            />
          </label>
        )}
        <PickerField
          type="date"
          label={kind === 'regular' ? 'Applies from' : 'First day'}
          value={start}
          errorId="schedule-error"
          onChange={edit(setStart)}
        />
        {kind === 'occasional' && (
          <PickerField
            type="date"
            label="Last day"
            value={end}
            errorId="schedule-error"
            onChange={edit(setEnd)}
          />
        )}
        {draft.fixedHours ? (
          <WeekHours week={week} short />
        ) : (
          <WeekEditor
            week={week}
            invalidDay={invalidDay}
            errorId="schedule-error"
            onChange={edit(setWeek)}
          />
        )}
        {notes}
        {errorLine}
        <button type="submit" className="primary" disabled={saving}>
          {draft.fixedHours ? 'Apply' : 'Save'}
        </button>
      </form>
      {draft.id && (
        <button
          type="button"
          className="delete"
          onClick={() => {
            setError(null)
            setDeleting(true)
          }}
        >
          Delete this schedule
        </button>
      )}
    </ModalDialog>
  )
}
