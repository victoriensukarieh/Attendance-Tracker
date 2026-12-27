import { useLiveQuery } from 'dexie-react-hooks'
import { type FormEvent, useState } from 'react'
import { addMissingClock, ClockConflict, deleteClock, entriesOn, moveClock } from '../data/entries'
import { checkEdit, type ClockEntry, toPairs, withTime } from '../domain/clock'
import { DAY_START_HOUR, type DayKey, timeOnWorkday, toTimeValue } from '../domain/workday'
import { formatDate, formatDay } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'

export interface EntryEdit {
  day: DayKey
  /** The clock being changed; a new one is added when left out. */
  entry?: ClockEntry
}

interface Props {
  edit: EntryEdit
  today: DayKey
  onSaved: (day: DayKey) => void
  onClose: () => void
}

const PROBLEM = {
  future: 'That time hasn’t come yet. Pick an earlier one.',
  duplicate: 'There’s already a clock at that time.',
}

function describeDay(entries: ClockEntry[], isToday: boolean): string {
  if (entries.length === 0) return 'nothing recorded'
  return toPairs(entries)
    .map((pair) => {
      const start = toTimeValue(pair.in.at)
      if (pair.out) return `${start} to ${toTimeValue(pair.out.at)}`
      return isToday ? `${start} and still in` : `${start} unmatched`
    })
    .join(', ')
}

export function EntryDialog({ edit, today, onSaved, onClose }: Props) {
  const { entry } = edit
  const initialTime = entry ? toTimeValue(entry.at) : ''
  const [day, setDay] = useState(edit.day)
  const [time, setTime] = useState(initialTime)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  // Tagged with its day, because the previous day's stay loaded while the date changes.
  const loaded = useLiveQuery(
    async () => ({ day, entries: await entriesOn(day).catch(() => null) }),
    [day],
  )

  const others =
    loaded?.day === day ? loaded.entries?.filter((e) => e.id !== entry?.id) : undefined
  const at = day ? timeOnWorkday(day, time) : null

  let outcome: string | null = null
  if (others && deleting) outcome = describeDay(others, day === today)
  else if (others && at !== null && time !== initialTime)
    outcome = describeDay(withTime(others, day, at), day === today)

  const save = async (change: () => Promise<unknown>) => {
    if (saving) return
    setSaving(true)
    try {
      await change()
      onSaved(day)
      onClose()
    } catch (cause) {
      setSaving(false)
      setError(
        cause instanceof ClockConflict
          ? 'This day changed since you opened it. Cancel and try again.'
          : 'The change couldn’t be saved on this device. Try again.',
      )
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (entry && time === initialTime) return onClose()
    if (at === null) return setError(day ? 'Enter a time to continue.' : 'Pick a date to continue.')
    const problem = checkEdit(at, others ?? [], Date.now())
    if (problem) return setError(PROBLEM[problem])
    void save(() => (entry ? moveClock(entry.id, at) : addMissingClock(at)))
  }

  const result = outcome && (
    <p className="outcome" role="status">
      The day will be: {outcome}
    </p>
  )
  const errorLine = (
    <p id="entry-error" className="modal-error" role="alert">
      {error}
    </p>
  )

  if (entry && deleting) {
    return (
      <ModalDialog key="delete" title={`Delete ${initialTime}?`} cancelLabel="Keep it" onClose={onClose}>
        <p>{formatDay(day)}</p>
        {result}
        {errorLine}
        <button
          type="button"
          className="danger"
          disabled={saving}
          onClick={() => save(() => deleteClock(entry.id))}
        >
          Delete
        </button>
      </ModalDialog>
    )
  }

  return (
    <ModalDialog key="edit" title={entry ? 'Change time' : 'Add a missing clock'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {entry ? (
          <p>{formatDay(day)}</p>
        ) : (
          <label>
            <span>Date</span>
            <input
              type="date"
              value={day}
              max={today}
              onChange={(e) => {
                setDay(e.target.value)
                setError(null)
              }}
            />
          </label>
        )}
        <label>
          <span>Time</span>
          <input
            type="time"
            value={time}
            aria-invalid={error !== null}
            aria-describedby="entry-error"
            onChange={(e) => {
              setTime(e.target.value)
              setError(null)
            }}
          />
        </label>
        {at !== null && new Date(at).getHours() < DAY_START_HOUR && (
          <p className="outcome">
            Before 04:00 counts as the end of the day before, so this is the early morning of{' '}
            {formatDate(at)}.
          </p>
        )}
        {result}
        {errorLine}
        <button type="submit" className="primary" disabled={saving}>
          Save
        </button>
      </form>
      {entry && (
        <button type="button" className="delete" onClick={() => setDeleting(true)}>
          Delete this clock
        </button>
      )}
    </ModalDialog>
  )
}
