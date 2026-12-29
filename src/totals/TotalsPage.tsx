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
import { describeDay, differenceOf, formatDifference } from './describe'
import { PeriodPanel } from './PeriodPanel'

/** The open day, and the clock being changed or added on it. */
interface Open {
  day: DayKey
  edit?: EntryEdit
}

export function TotalsPage() {
  const now = useNow()
  const today = workdayOf(now)
  const thisMonth = monthOf(today)
  const [month, setMonth] = useState(thisMonth)
  const [open, setOpen] = useState<Open | null>(null)
  const data = useLiveQuery(() => totalsData().catch(() => null), [])
  const clocks = useMemo(() => clocksByDay(data?.clocks ?? []), [data])
  const year = month.slice(0, 4)
  const yearDays = useMemo(
    () => (data ? dayTotals(data, `${year}-01-01`, `${year}-12-31`, today) : []),
    [data, year, today],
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
          {month === thisMonth && data.clocks.length > 0 && (
            <Today total={dayTotal(data, today, clocks.get(today) ?? [], now)} />
          )}
          {monthDays.length > 0 ? (
            <PeriodPanel
              id="month-total"
              title={month === thisMonth ? 'This month, without today' : formatMonth(month)}
              days={monthDays}
              rules={data.calcRules}
            />
          ) : (
            <p className="history-note">{explainNothing(data, month, thisMonth)}</p>
          )}
          {yearDays.length > 0 && (
            <PeriodPanel
              id="year-total"
              title={year === today.slice(0, 4) ? `${year}, without today` : year}
              days={yearDays}
              rules={data.calcRules}
            />
          )}
          <DayList days={monthDays} onOpen={openDay} />
        </>
      )}

      {data && open && !open.edit && (
        <DayDialog
          key={open.day}
          total={dayTotal(data, open.day, clocks.get(open.day) ?? [])}
          data={data}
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
function explainNothing(data: TotalsData, month: MonthKey, thisMonth: MonthKey): string {
  const first = firstDay(data.clocks)
  if (!first) return 'Totals start from your first clock.'
  if (month < monthOf(first)) return `Totals start on ${formatFullDay(first)}, your first clock.`
  return month === thisMonth
    ? 'Today joins the totals of this month tomorrow.'
    : `Nothing to count in ${formatMonth(month)}.`
}

function Today({ total }: { total: DayTotal }) {
  return (
    <section className="panel" aria-labelledby="today-title">
      <h2 id="today-title">Today so far</h2>
      <p>{describeDay(total) || 'Nothing required'}. It joins the totals tomorrow.</p>
    </section>
  )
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

function DayList({ days, onOpen }: ListProps) {
  // Weekends and the like only show when something happened on them.
  const shown = days
    .filter((d) => d.required > 0 || d.clocks.length > 0 || d.daysOff.length > 0)
    .reverse()
  return (
    <ul className="days-off day-totals">
      {shown.map((total) => (
        <li key={total.day}>
          <button type="button" onClick={() => onOpen(total.day)}>
            <strong>{formatDay(total.day)}</strong>
            <span className="amount">
              {total.state !== 'incomplete' && formatDifference(differenceOf(total))}
            </span>
            <span className="dates" data-warning={total.state === 'incomplete' || undefined}>
              {describeDay(total)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
