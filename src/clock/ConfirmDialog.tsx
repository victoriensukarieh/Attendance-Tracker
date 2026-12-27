import { type FormEvent, useEffect, useRef, useState } from 'react'
import { addClock, ClockConflict } from '../data/entries'
import { checkTime, type ClockAction, type ClockEntry } from '../domain/clock'
import { type DayKey, floorToMinute, timeOnWorkday, toTimeValue } from '../domain/workday'
import { ACTION_LABEL, formatDate } from './format'

export interface PendingClock {
  action: ClockAction
  day: DayKey
  /** The moment of the slide. */
  at: number
  last: ClockEntry | undefined
}

interface Props {
  pending: PendingClock
  onClose: () => void
}

export function ConfirmDialog({ pending, onClose }: Props) {
  const { action, day, last } = pending
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [time, setTime] = useState(toTimeValue(pending.at))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    dialog.current!.showModal()
    // Otherwise the time field gets focus and the phone opens its time picker.
    heading.current!.focus()
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    const at = timeOnWorkday(day, time)
    const problem = checkTime(at, last, floorToMinute(Date.now()))
    if (at === null || problem) {
      setError(
        problem === 'future'
          ? 'That time hasn’t come yet. Pick an earlier one.'
          : problem === 'before-last'
            ? `Pick ${toTimeValue(last!.at)} or later. That’s when you last clocked ${action === 'in' ? 'out' : 'in'}.`
            : 'Enter a time to continue.',
      )
      return
    }
    setSaving(true)
    try {
      await addClock(action, at)
      onClose()
    } catch (cause) {
      setSaving(false)
      setError(
        cause instanceof ClockConflict
          ? 'Your clock changed since you opened this. Cancel and slide again.'
          : 'The time couldn’t be saved on this device. Try again.',
      )
    }
  }

  return (
    <dialog ref={dialog} className="confirm" aria-labelledby="confirm-title" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <h2 ref={heading} id="confirm-title" tabIndex={-1}>
          {ACTION_LABEL[action]}
        </h2>
        <p>{formatDate(pending.at)}</p>
        <label>
          <span>Adjust the time if you need to</span>
          <input
            type="time"
            value={time}
            aria-invalid={error !== null}
            aria-describedby="confirm-error"
            onChange={(e) => {
              setTime(e.target.value)
              setError(null)
            }}
          />
        </label>
        <p id="confirm-error" className="confirm-error" role="alert">
          {error}
        </p>
        <button type="submit" className="primary" disabled={saving}>
          Submit
        </button>
        <button type="button" className="quiet" onClick={() => dialog.current!.close()}>
          Cancel
        </button>
      </form>
    </dialog>
  )
}
