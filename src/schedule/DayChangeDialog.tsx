import { type FormEvent, useState } from 'react'
import { deleteDayChange, saveDayChange } from '../data/dayChanges'
import type { DayChange, WorkPlan } from '../domain/dayChange'
import { areHoursValid, type DayHours, hoursOn } from '../domain/schedule'
import type { DayKey } from '../domain/workday'
import { formatDay } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'
import { PickerField } from '../ui/PickerField'
import { TextField } from '../ui/TextField'
import { useSave } from '../ui/useSave'
import { formatHours } from './describe'

/** What the dialog opens with. */
export interface DayChangeDraft {
  day: DayKey | ''
  /** The saved change being edited; a new one is added when left out. */
  saved?: DayChange
  /** For a new day, when the hours of an earlier change are used again. */
  reuse?: DayChange
}

interface Props {
  draft: DayChangeDraft
  plan: WorkPlan
  today: DayKey
  onClose: () => void
}

const ERROR_ID = 'day-change-error'
const NO_HOURS: DayHours = { start: '', end: '' }

export function DayChangeDialog({ draft, plan, today, onClose }: Props) {
  const { saved, reuse } = draft
  const usualOn = (date: string) => (date ? hoursOn(plan.schedules, date) : null)
  const [day, setDay] = useState<string>(draft.day)
  /** Null until the user changes them: they follow the usual hours of the day. */
  const [entered, setEntered] = useState<DayHours | null>((saved ?? reuse)?.hours ?? null)
  const [description, setDescription] = useState((saved ?? reuse)?.description ?? '')
  const [deleting, setDeleting] = useState(false)
  const { saving, error, setError, save } = useSave(onClose)

  const usual = usualOn(day)
  const hours = entered ?? usual ?? NO_HOURS
  const other = plan.dayChanges.find((c) => c.day === day && c.day !== saved?.day)

  const setTime = (key: keyof DayHours) => (value: string) => {
    setEntered({ ...hours, [key]: value })
    setError(null)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!day) return setError('Pick a date.')
    if (!areHoursValid(hours)) return setError('Enter a start time and a later end time.')
    if (!saved && !other && usual?.start === hours.start && usual.end === hours.end) {
      return setError('These are already the hours of that day. Change the start or the end.')
    }
    void save(() => saveDayChange({ day, hours, description: description.trim() }, saved?.day))
  }

  const errorLine = (
    <p id={ERROR_ID} className="modal-error" role="alert">
      {error}
    </p>
  )

  if (saved && deleting) {
    return (
      <ModalDialog
        key="delete"
        title="Delete this change?"
        cancelLabel="Keep it"
        onClose={onClose}
      >
        <p className="outcome">
          {formatDay(saved.day)} goes back to your usual schedule:{' '}
          {formatHours(usualOn(saved.day))}.
        </p>
        {errorLine}
        <button
          type="button"
          className="danger"
          disabled={saving}
          onClick={() => save(() => deleteDayChange(saved.day))}
        >
          Delete
        </button>
      </ModalDialog>
    )
  }

  return (
    <ModalDialog
      key="edit"
      title={saved ? 'Edit single day' : 'Change a single day'}
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate>
        <PickerField
          type="date"
          label="Date"
          value={day}
          errorId={ERROR_ID}
          onChange={(value) => {
            setDay(value)
            setError(null)
          }}
        />
        <div className="hours-pair">
          <PickerField
            type="time"
            label="Start"
            value={hours.start}
            errorId={ERROR_ID}
            onChange={setTime('start')}
          />
          <PickerField
            type="time"
            label="End"
            value={hours.end}
            errorId={ERROR_ID}
            onChange={setTime('end')}
          />
        </div>
        <TextField
          label="Description (optional)"
          value={description}
          placeholder="For example, early leave"
          onChange={setDescription}
        />
        <div role="status">
          {day && (
            <p className="outcome">
              Usual schedule: {formatHours(usual)}. It applies again the next day.
            </p>
          )}
          {other && (
            <p className="outcome">
              This replaces the change you already saved for that day, {formatHours(other.hours)}.
            </p>
          )}
          {day && day < today && <p className="outcome">This changes the hours of a past day.</p>}
        </div>
        {errorLine}
        <button type="submit" className="primary" disabled={saving}>
          Save
        </button>
      </form>
      {saved && (
        <button
          type="button"
          className="delete"
          onClick={() => {
            setError(null)
            setDeleting(true)
          }}
        >
          Delete this change
        </button>
      )}
    </ModalDialog>
  )
}
