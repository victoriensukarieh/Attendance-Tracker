import { type FormEvent, useState } from 'react'
import { deleteLeaveYear, saveLeaveYear } from '../data/leave'
import { type LeaveData, type LeaveYear, yearBalances } from '../domain/balance'
import type { DayKey } from '../domain/workday'
import { Choice } from '../ui/Choice'
import { formatDays, formatFullDay } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'
import { PickerField } from '../ui/PickerField'
import { TextField } from '../ui/TextField'
import { useSave } from '../ui/useSave'
import { parseDays } from './describe'

interface Props {
  year: number
  data: LeaveData
  today: DayKey
  onClose: () => void
}

const ERROR_ID = 'leave-year-error'

export function LeaveYearDialog({ year, data, today, onClose }: Props) {
  const saved = data.leaveYears.find((y) => y.year === year)
  // Most employers give the same number every year, so start from the nearest one.
  const [nearest] = [...data.leaveYears].sort(
    (a, b) => Math.abs(a.year - year) - Math.abs(b.year - year),
  )
  const lastDay = `${year}-12-31`
  const latest = today < lastDay ? today : lastDay
  const isFuture = `${year}-01-01` > today

  const [days, setDays] = useState(String((saved ?? nearest)?.days ?? ''))
  const [mode, setMode] = useState<'full' | 'remaining'>(saved?.remaining ? 'remaining' : 'full')
  const [left, setLeft] = useState(String(saved?.remaining?.days ?? ''))
  const [on, setOn] = useState<string>(saved?.remaining?.on ?? latest)
  const [deleting, setDeleting] = useState(false)
  const { saving, error, setError, save } = useSave(onClose)

  /** For a change to any field: the message was about the old values. */
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setError(null)
    }

  const allDays = parseDays(days)
  const leftDays = parseDays(left)
  const isDateRight = on >= `${year}-01-01` && on <= latest

  let next: LeaveYear | null = null
  if (allDays !== null && allDays >= 0) {
    if (mode === 'full') next = { year, days: allDays }
    else if (leftDays !== null && isDateRight) {
      next = { year, days: allDays, remaining: { days: leftDays, on } }
    }
  }
  const others = data.leaveYears.filter((y) => y.year !== year)
  const balance =
    next && yearBalances({ ...data, leaveYears: [...others, next] }, today).get(year)!

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (allDays === null || allDays < 0) {
      return setError('Enter the vacation days you get in a year, such as 19.')
    }
    if (mode === 'remaining' && leftDays === null) {
      return setError('Enter the days you had left, such as 7.5.')
    }
    if (!next) return setError(`Pick a date in ${year} that isn’t in the future.`)
    const entered = next
    void save(() => saveLeaveYear(entered))
  }

  const errorLine = (
    <p id={ERROR_ID} className="modal-error" role="alert">
      {error}
    </p>
  )

  if (deleting) {
    return (
      <ModalDialog
        key="delete"
        title={`Delete the ${year} balance?`}
        cancelLabel="Keep it"
        onClose={onClose}
      >
        <p className="outcome">
          The days off you entered stay. No days move from {year} to {year + 1} anymore.
        </p>
        {errorLine}
        <button
          type="button"
          className="danger"
          disabled={saving}
          onClick={() => save(() => deleteLeaveYear(year))}
        >
          Delete
        </button>
      </ModalDialog>
    )
  }

  return (
    <ModalDialog key="edit" title={`${year} balance`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <TextField
          label={`Vacation days you get for ${year}`}
          value={days}
          placeholder="For example, 19"
          numeric
          errorId={ERROR_ID}
          onChange={edit(setDays)}
        />
        {!isFuture && (
          <Choice
            label="How to count"
            options={{ full: 'Full year', remaining: 'Days left' }}
            value={mode}
            onChange={edit(setMode)}
          />
        )}
        {mode === 'full' ? (
          <p className="outcome">
            {isFuture
              ? `Leave you enter in ${year} is deducted from these days.`
              : `Enter all the leave you took in ${year}, so the app can deduct it.`}
          </p>
        ) : (
          <>
            <TextField
              label="Days you had left"
              value={left}
              placeholder="For example, 7.5"
              numeric
              errorId={ERROR_ID}
              onChange={edit(setLeft)}
            />
            <PickerField
              type="date"
              label="At the end of"
              value={on}
              max={latest}
              errorId={ERROR_ID}
              onChange={edit(setOn)}
            />
            <p className="outcome">
              Include days kept from earlier years.
              {isDateRight && ` Only leave after ${formatFullDay(on)} is deducted.`}
            </p>
          </>
        )}
        {balance && (
          <p className="outcome" role="status">
            {balance.carriedIn !== null && `${formatDays(balance.carriedIn)} kept from ${year - 1}. `}
            Balance: <strong>{formatDays(balance.left)}</strong>
          </p>
        )}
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
          Delete this balance
        </button>
      )}
    </ModalDialog>
  )
}
