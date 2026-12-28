import { type FormEvent, useState } from 'react'
import { saveLeaveLimit } from '../data/leave'
import { type LeaveLimit, limitIn } from '../domain/balance'
import { plural } from '../ui/format'
import { ModalDialog } from '../ui/ModalDialog'
import { useSave } from '../ui/useSave'

interface Props {
  limits: LeaveLimit[]
  thisYear: number
  /** The first year with a balance, if there is one. */
  firstYear: number | undefined
  onClose: () => void
}

const CHOICES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

export function LeaveLimitDialog({ limits, thisYear, firstYear = thisYear, onClose }: Props) {
  const nextYear = thisYear + 1
  // Changes normally apply to days to come, so earlier years are there to pick but not suggested.
  const [from, setFrom] = useState(nextYear)
  const [years, setYears] = useState(limitIn(limits, nextYear))
  const { saving, error, save } = useSave(onClose)

  const start = Math.min(firstYear, thisYear)
  const fromYears = Array.from({ length: nextYear - start + 1 }, (_, i) => nextYear - i)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void save(() => saveLeaveLimit({ from, years }))
  }

  return (
    <ModalDialog title="Vacation limit" onClose={onClose}>
      <form onSubmit={submit}>
        <label>
          <span className="picker-label">Keep vacation days for up to</span>
          <select
            className="text-field"
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
          >
            {CHOICES.map((n) => (
              <option key={n} value={n}>
                {plural(n, 'year')}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="picker-label">Applies from</span>
          <select
            className="text-field"
            value={from}
            onChange={(e) => setFrom(Number(e.target.value))}
          >
            {fromYears.map((year) => (
              <option key={year} value={year}>
                1 January {year}
              </option>
            ))}
          </select>
        </label>
        <p className="outcome" role="status">
          {years === 1
            ? 'Unused days are lost at the end of each year.'
            : `With 19 days a year, you can have at most ${years * 19}.`}
          {from <= thisYear && ` Balances from ${from} on are calculated again.`}
        </p>
        <p className="modal-error" role="alert">
          {error}
        </p>
        <button type="submit" className="primary" disabled={saving}>
          Save
        </button>
      </form>
    </ModalDialog>
  )
}
