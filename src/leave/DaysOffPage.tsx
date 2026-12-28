import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { leaveData } from '../data/leave'
import { type LeaveData, sickDaysIn, yearBalances } from '../domain/balance'
import { costPerDay, type DayOff, workdaysOff } from '../domain/dayOff'
import { type DayKey, workdayOf } from '../domain/workday'
import { formatDays, STORAGE_ERROR } from '../ui/format'
import { useNow } from '../ui/useNow'
import { BalancePanel } from './BalancePanel'
import { DayOffDialog } from './DayOffDialog'
import { formatDates, nameOfDayOff } from './describe'
import { LeaveYearDialog } from './LeaveYearDialog'

/** What is open on top of the page; `entry` is left out for a new day off. */
type Open = { dialog: 'day-off'; entry?: DayOff } | { dialog: 'balance' } | null

export function DaysOffPage() {
  const today = workdayOf(useNow())
  const thisYear = Number(today.slice(0, 4))
  const [year, setYear] = useState(thisYear)
  const [open, setOpen] = useState<Open>(null)
  const data = useLiveQuery(() => leaveData().catch(() => null), [])
  const close = () => setOpen(null)

  return (
    <main className="history-page">
      <header className="month">
        <button
          type="button"
          className="month-step"
          aria-label="Previous year"
          onClick={() => setYear(year - 1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 aria-live="polite">Days off {year}</h1>
        <button
          type="button"
          className="month-step"
          aria-label="Next year"
          disabled={year > thisYear}
          onClick={() => setYear(year + 1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </header>

      {data === null && <p className="history-note">{STORAGE_ERROR}</p>}
      {data && (
        <>
          <BalancePanel
            year={year}
            thisYear={thisYear}
            balances={yearBalances(data, today)}
            sickDays={sickDaysIn(data, year)}
            onEdit={() => setOpen({ dialog: 'balance' })}
          />
          <button
            type="button"
            className="add-clock"
            onClick={() => setOpen({ dialog: 'day-off' })}
          >
            Add a day off
          </button>
          <DaysOffList
            data={data}
            year={year}
            onOpen={(entry) => setOpen({ dialog: 'day-off', entry })}
          />
        </>
      )}

      {data && open?.dialog === 'day-off' && (
        <DayOffDialog
          entry={open.entry}
          firstDate={year === thisYear ? today : `${year}-01-01`}
          data={data}
          today={today}
          onSaved={(start) => setYear(Math.min(Number(start.slice(0, 4)), thisYear + 1))}
          onClose={close}
        />
      )}
      {data && open?.dialog === 'balance' && (
        <LeaveYearDialog year={year} data={data} today={today} onClose={close} />
      )}
    </main>
  )
}

interface ListProps {
  data: LeaveData
  year: number
  onOpen: (entry: DayOff) => void
}

function DaysOffList({ data, year, onOpen }: ListProps) {
  const inYear = (day: DayKey) => Number(day.slice(0, 4)) === year
  const entries = data.daysOff
    .filter((entry) => inYear(entry.start) || inYear(entry.end))
    .sort((a, b) => b.start.localeCompare(a.start))

  if (entries.length === 0) return <p className="history-note">No days off entered in {year}.</p>

  const amount = (entry: DayOff) => {
    if (entry.kind === 'holiday') return null
    // Over New Year, each year shows its own part, so that the list adds up to the balance.
    const days = workdaysOff(entry, data.daysOff, data).filter(inYear).length
    return formatDays(days * (costPerDay(entry) || 1))
  }

  return (
    <ul className="days-off">
      {entries.map((entry) => (
        <li key={entry.id}>
          <button type="button" onClick={() => onOpen(entry)}>
            <strong>{nameOfDayOff(entry)}</strong>
            <span className="amount">{amount(entry)}</span>
            {entry.description && <span className="description">{entry.description}</span>}
            <span className="dates">{formatDates(entry)}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
