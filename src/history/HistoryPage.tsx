import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { entriesInMonth } from '../data/entries'
import type { ClockEntry } from '../domain/clock'
import { type DayKey, monthOf, type MonthKey, shiftMonth, workdayOf } from '../domain/workday'
import { formatMonth, STORAGE_ERROR } from '../ui/format'
import { useNow } from '../ui/useNow'
import { DayCard } from './DayCard'
import { EntryDialog, type EntryEdit } from './EntryDialog'

interface MonthState {
  month: MonthKey
  /** Null when this device's storage fails. */
  days: [DayKey, ClockEntry[]][] | null
}

async function loadMonth(month: MonthKey): Promise<MonthState> {
  try {
    const days = await entriesInMonth(month)
    return { month, days: [...days].sort(([a], [b]) => b.localeCompare(a)) }
  } catch {
    return { month, days: null }
  }
}

export function HistoryPage() {
  const today = workdayOf(useNow())
  const thisMonth = monthOf(today)
  const [month, setMonth] = useState(thisMonth)
  const [edit, setEdit] = useState<EntryEdit | null>(null)
  const loaded = useLiveQuery(() => loadMonth(month), [month])

  // Right after the month changes, the previous month is still loaded.
  const current = loaded?.month === month ? loaded : undefined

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

      <button
        type="button"
        className="add-clock"
        onClick={() => setEdit({ day: month === thisMonth ? today : `${month}-01` })}
      >
        Add a missing clock
      </button>

      {current && !current.days && <p className="history-note">{STORAGE_ERROR}</p>}
      {current?.days?.length === 0 && (
        <p className="history-note">Nothing recorded in {formatMonth(month)}.</p>
      )}
      {current?.days?.map(([day, entries]) => (
        <DayCard key={day} day={day} entries={entries} isToday={day === today} onEdit={setEdit} />
      ))}

      {edit && (
        <EntryDialog
          edit={edit}
          today={today}
          onSaved={(day) => setMonth(monthOf(day))}
          onClose={() => setEdit(null)}
        />
      )}
    </main>
  )
}
