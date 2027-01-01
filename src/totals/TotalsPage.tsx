import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { totalsData } from '../data/totals'
import {
  clocksByDay,
  type DayTotal,
  dayTotal,
  dayTotals,
  firstDay,
  type TotalsData,
} from '../domain/totals'
import { type DayKey, monthOf, type MonthKey, shiftMonth, workdayOf } from '../domain/workday'
import { EntryDialog, type EntryEdit } from '../history/EntryDialog'
import { formatDay, formatFullDay, formatMonth, plural, STORAGE_ERROR } from '../ui/format'
import { useNow } from '../ui/useNow'
import { DayDialog } from './DayDialog'
import { describeDay, extraCalculated, formatDifference } from './describe'
import { PeriodPanel } from './PeriodPanel'

/** The open day, and the clock being changed or added on it. */
interface Open {
  day: DayKey
  edit?: EntryEdit
}

/** The totals of a month. `initialMonth` is the one it opens with, if valid. */
export function TotalsPage({ initialMonth }: { initialMonth: string }) {
  const now = useNow()
  const today = workdayOf(now)
  const thisMonth = monthOf(today)
  const [month, setMonth] = useState(
    /^\d{4}-(0[1-9]|1[0-2])$/.test(initialMonth) && initialMonth < thisMonth
      ? initialMonth
      : thisMonth,
  )
  const [open, setOpen] = useState<Open | null>(null)
  const data = useLiveQuery(() => totalsData().catch(() => null), [])
  const clocks = useMemo(() => clocksByDay(data?.clocks ?? []), [data])
  const year = month.slice(0, 4)
  const yearDays = useMemo(
    () => (data ? dayTotals(data, `${year}-01-01`, `${year}-12-31`, now) : []),
    [data, year, now],
  )
  const monthDays = yearDays.filter((d) => monthOf(d.day) === month)
  const incomplete = yearDays.filter((d) => d.state === 'incomplete')
  const openDay = (day: DayKey) => setOpen({ day })

  return (
    <main className="history-page">
      <header className="month">
        <button
          type="button"
          className="month-step"
          aria-label="Previous month"
          onClick={() => setMonth(shiftMonth(month, -1))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 aria-live="polite">{formatMonth(month)}</h1>
        <button
          type="button"
          className="month-step"
          aria-label="Next month"
          disabled={month >= thisMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </header>

      {data === null && <p className="history-note">{STORAGE_ERROR}</p>}
      {data && (
        <>
          {incomplete.length > 0 && (
            <IncompleteDays days={incomplete} year={year} onOpen={openDay} />
          )}
          {monthDays.length > 0 ? (
            <PeriodPanel
              id="month-total"
              title={month === thisMonth ? 'This month, today included' : formatMonth(month)}
              days={monthDays}
              rules={data.calcRules}
            />
          ) : (
            <p className="history-note">{explainNothing(data, month)}</p>
          )}
          <a className="add-clock" href={`#year/${year}`}>
            Whole year {year}
          </a>
          <DayList days={monthDays} today={today} onOpen={openDay} />
        </>
      )}

      {data && open && !open.edit && (
        <DayDialog
          key={open.day}
          total={dayTotal(data, open.day, clocks.get(open.day) ?? [], open.day === today ? now : undefined)}
          data={data}
          isToday={open.day === today}
          onEdit={(edit) => setOpen({ day: open.day, edit })}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.edit && (
        <EntryDialog
          edit={open.edit}
          today={today}
          onSaved={() => {}}
          onClose={() => setOpen({ day: open.day })}
        />
      )}
    </main>
  )
}

/** Why a month has no totals. */
function explainNothing(data: TotalsData, month: MonthKey): string {
  const first = firstDay(data.clocks)
  if (!first) return 'Totals start from your first clock.'
  if (month < monthOf(first)) return `Totals start on ${formatFullDay(first)}, your first clock.`
  return `Nothing to count in ${formatMonth(month)}.`
}

interface ListProps {
  days: DayTotal[]
  onOpen: (day: DayKey) => void
}

function IncompleteDays({ days, year, onOpen }: ListProps & { year: string }) {
  return (
    <section className="panel" aria-labelledby="incomplete-title">
      <h2 id="incomplete-title" className="warning-title">
        {plural(days.length, 'day')} with a missing clock in {year}
      </h2>
      <p>Not counted until you add the missing clock or delete an extra one.</p>
      {days.map(({ day }) => (
        <button key={day} type="button" onClick={() => onOpen(day)}>
          {formatDay(day)}
        </button>
      ))}
    </section>
  )
}

function DayList({ days, today, onOpen }: ListProps & { today: DayKey }) {
  // Weekends and the like only show when something happened on them.
  const shown = days
    .filter((d) => d.required > 0 || d.clocks.length > 0 || d.daysOff.length > 0)
    .reverse()
  return (
    <ul className="days-off day-totals">
      {shown.map((total) => (
        <li key={total.day}>
          <button type="button" onClick={() => onOpen(total.day)}>
            <strong>{total.day === today ? 'Today' : formatDay(total.day)}</strong>
            <span className="amount">
              {total.state !== 'incomplete' && formatDifference(extraCalculated(total))}
            </span>
            <span className="dates" data-warning={total.state === 'incomplete' || undefined}>
              {describeDay(total)}
              {total.day === today && total.clocks.length % 2 === 1 && ', still clocked in'}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
