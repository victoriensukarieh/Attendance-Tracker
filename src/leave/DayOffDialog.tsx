import { type FormEvent, useState } from 'react'
import { DayOffConflict, deleteDayOff, saveDayOff } from '../data/leave'
import { type LeaveData, yearBalances } from '../domain/balance'
import { plannedHoursOn } from '../domain/dayChange'
import {
  areDatesValid,
  costPerDay,
  type DayOff,
  findClash,
  otherHalf,
  workdaysOff,
} from '../domain/dayOff'
import type { DayKey } from '../domain/workday'
import { Choice } from '../ui/Choice'
import { formatDays, plural } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'
import { PickerField } from '../ui/PickerField'
import { TextField } from '../ui/TextField'
import { useSave } from '../ui/useSave'
import { formatDates, KIND_LABEL, nameOfDayOff, PART_LABEL } from './describe'

interface Props {
  /** The day off being changed; a new one is added when left out. */
  entry?: DayOff
  firstDate: DayKey
  data: LeaveData
  today: DayKey
  onSaved: (start: DayKey) => void
  onClose: () => void
}

const ERROR_ID = 'day-off-error'

const EXAMPLE: Record<DayOff['kind'], string> = {
  annual: 'For example, family trip',
  half: 'For example, appointment',
  sick: 'For example, flu',
  holiday: 'For example, Christmas',
}

/** What saving or deleting does to the balances, such as "Balance for 2026: 7 days". */
function describeBalances(before: LeaveData, after: LeaveData, today: DayKey): string[] {
  const old = yearBalances(before, today)
  return [...yearBalances(after, today).values()]
    .filter(({ year, left }) => left !== old.get(year)?.left)
    .map(({ year, left }) => `Balance for ${year}: ${formatDays(left)}.`)
}

function describeEntry(entry: DayOff, data: LeaveData): string {
  const days = workdaysOff(entry, data.daysOff, data).length
  if (days === 0) {
    return entry.start === entry.end
      ? 'This isn’t a working day, so nothing changes.'
      : 'There are no working days in these dates, so nothing changes.'
  }
  if (entry.kind === 'half') {
    const { start, end } = otherHalf(plannedHoursOn(data, entry.start)!, entry.part)
    return `You work ${start} to ${end}. Takes half a day from your balance.`
  }
  const count = plural(days, 'working day')
  return costPerDay(entry)
    ? `Takes ${formatDays(days)} from your balance.`
    : `${count} off. Nothing is taken from your balance.`
}

export function DayOffDialog({ entry, firstDate, data, today, onSaved, onClose }: Props) {
  const [id] = useState(() => entry?.id ?? crypto.randomUUID())
  const [kind, setKind] = useState<DayOff['kind']>(entry?.kind ?? 'annual')
  const [part, setPart] = useState(entry?.kind === 'half' ? entry.part : 'morning')
  const [start, setStart] = useState<string>(entry?.start ?? firstDate)
  const [end, setEnd] = useState<string>(entry?.end ?? firstDate)
  const [description, setDescription] = useState(entry?.description ?? '')
  const [deleting, setDeleting] = useState(false)
  const { saving, error, setError, save } = useSave(onClose)

  /** For a change to any field: the message was about the old values. */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setError(null)
    }

  const pickStart = (value: string) => {
    // A single day stays a single day, and the last day never comes first.
    if (end === start || end < value) setEnd(value)
    setStart(value)
  }

  // The day off as entered, once its dates make sense.
  let next: DayOff | null = null
  const text = description.trim()
  if (start && kind === 'half') next = { id, kind, part, start, end: start, description: text }
  else if (start && end && kind !== 'half' && areDatesValid(start, end)) {
    next = { id, kind, start, end, description: text }
  }

  const others = data.daysOff.filter((d) => d.id !== id)
  const clash = next && findClash(others, next)
  const after = { ...data, daysOff: next && !deleting ? [...others, next] : others }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!start) return setError(kind === 'half' ? 'Pick a date.' : 'Pick the first day.')
    if (kind !== 'half' && !end) return setError('Pick the last day.')
    if (!next) {
      return setError(
        end < start
          ? 'The last day is before the first day.'
          : 'That’s more than a year. Check the dates.',
      )
    }
    if (clash) {
      return setError(
        `${nameOfDayOff(clash)} is already entered for ${formatDates(clash)}. Change that one, or pick other dates.`,
      )
    }
    const dayOff = next
    void save(
      async () => {
        await saveDayOff(dayOff)
        onSaved(dayOff.start)
      },
      (cause) =>
        cause instanceof DayOffConflict
          ? 'Your days off changed since you opened this. Cancel and try again.'
          : null,
    )
  }

  const outcome = (
    <div role="status">
      {next && !clash && (
        <>
          {!deleting && <p className="outcome">{describeEntry(next, after)}</p>}
          {describeBalances(data, after, today).map((line) => (
            <p key={line} className="outcome">
              {line}
            </p>
          ))}
        </>
      )}
    </div>
  )
  const errorLine = (
    <p id={ERROR_ID} className="modal-error" role="alert">
      {error}
    </p>
  )

  if (entry && deleting) {
    return (
      <ModalDialog
        key="delete"
        title={`Delete this ${KIND_LABEL[entry.kind].toLowerCase()}?`}
        cancelLabel="Keep it"
        onClose={onClose}
      >
        <p>{formatDates(entry)}</p>
        {outcome}
        {errorLine}
        <button
          type="button"
          className="danger"
          disabled={saving}
          onClick={() => save(() => deleteDayOff(id))}
        >
          Delete
        </button>
      </ModalDialog>
    )
  }

  return (
    <ModalDialog key="edit" title={entry ? 'Edit day off' : 'Add a day off'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Choice label="Kind of day off" options={KIND_LABEL} value={kind} onChange={edit(setKind)} />
        <PickerField
          type="date"
          label={kind === 'half' ? 'Date' : 'First day'}
          value={start}
          errorId={ERROR_ID}
          onChange={edit(pickStart)}
        />
        {kind === 'half' ? (
          <Choice
            label="Which half is off"
            options={PART_LABEL}
            value={part}
            onChange={edit(setPart)}
          />
        ) : (
          <PickerField
            type="date"
            label="Last day"
            value={end}
            errorId={ERROR_ID}
            onChange={edit(setEnd)}
          />
        )}
        <TextField
          label="Description (optional)"
          value={description}
          placeholder={EXAMPLE[kind]}
          onChange={edit(setDescription)}
        />
        {outcome}
        {errorLine}
        <button type="submit" className="primary" disabled={saving}>
          Save
        </button>
      </form>
      {entry && (
        <button
          type="button"
          className="delete"
          onClick={() => {
            setError(null)
            setDeleting(true)
          }}
        >
          Delete this day off
        </button>
      )}
    </ModalDialog>
  )
}
