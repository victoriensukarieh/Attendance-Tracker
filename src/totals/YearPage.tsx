import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { totalsData } from '../data/totals'
import { type DayTotal, dayTotals, firstDay, sumOf } from '../domain/totals'
import { monthOf, workdayOf } from '../domain/workday'
import { formatFullDay, formatMonth, STORAGE_ERROR } from '../ui/format'
import { useNow } from '../ui/useNow'
import { describeSum, extraCalculated, formatDifference } from './describe'
import { PeriodPanel } from './PeriodPanel'

/** The totals of a whole year. `initialYear` is the one it opens with, if valid. */
export function YearPage({ initialYear }: { initialYear: string }) {
  const now = useNow()
  const today = workdayOf(now)
  const thisYear = Number(today.slice(0, 4))
  const [year, setYear] = useState(
    /^\d{4}$/.test(initialYear) ? Math.min(Number(initialYear), thisYear) : thisYear,
  )
  const data = useLiveQuery(() => totalsData().catch(() => null), [])
  const days = useMemo(
    () => (data ? dayTotals(data, `${year}-01-01`, `${year}-12-31`, now) : []),
    [data, year, now],
  )
  const first = data && firstDay(data.clocks)

  return (
    <main className="history-page">
      <a className="back-link" href="#totals">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" />
        </svg>
        Month totals
      </a>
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
        <h1 aria-live="polite">{year}</h1>
        <button
          type="button"
          className="month-step"
          aria-label="Next year"
          disabled={year >= thisYear}
          onClick={() => setYear(year + 1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </header>

      {data === null && <p className="history-note">{STORAGE_ERROR}</p>}
      {data && days.length === 0 && (
        <p className="history-note">
          {first
            ? `Totals start on ${formatFullDay(first)}, your first clock.`
            : 'Totals start from your first clock.'}
        </p>
      )}
      {data && days.length > 0 && (
        <>
          <PeriodPanel
            id="year-total"
            title={year === thisYear ? 'This year, today included' : `In ${year}`}
            days={days}
            rules={data.calcRules}
          />
          <MonthList days={days} />
        </>
      )}
    </main>
  )
}

/** The year's months, newest first; each opens its own totals. */
function MonthList({ days }: { days: DayTotal[] }) {
  const months = [...new Set(days.map((d) => monthOf(d.day)))].reverse()
  return (
    <ul className="days-off day-totals">
      {months.map((month) => {
        const total = sumOf(days.filter((d) => monthOf(d.day) === month))
        return (
          <li key={month}>
            <a href={`#totals/${month}`}>
              <strong>{formatMonth(month)}</strong>
              <span className="amount">{formatDifference(extraCalculated(total))}</span>
              <span className="dates">{describeSum(total)}</span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
