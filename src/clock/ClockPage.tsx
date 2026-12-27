import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { entriesOn } from '../data/entries'
import { type ClockEntry, nextAction } from '../domain/clock'
import { type DayKey, toTimeValue, workdayOf } from '../domain/workday'
import { ConfirmDialog, type PendingClock } from './ConfirmDialog'
import { ACTION_LABEL, formatDate, STORAGE_ERROR } from '../ui/format'
import { SlideToConfirm } from './SlideToConfirm'
import { useNow } from '../ui/useNow'

interface DayState {
  day: DayKey
  entries: ClockEntry[] | null
}

/** Reads a day's entries; `entries` is null when this device's storage fails. */
async function loadDay(day: DayKey): Promise<DayState> {
  try {
    return { day, entries: await entriesOn(day) }
  } catch {
    return { day, entries: null }
  }
}

/** Colours the whole app for the clocked-in state. */
function showClockedIn(clockedIn: boolean) {
  document.documentElement.dataset.clocked = clockedIn ? 'in' : 'out'
  const ground = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground)
}

export function ClockPage() {
  const now = useNow()
  const day = workdayOf(now)
  const loaded = useLiveQuery(() => loadDay(day), [day])
  const [pending, setPending] = useState<PendingClock | null>(null)

  // Right after the day changes, the previous day's entries are still loaded.
  const current = loaded?.day === day ? loaded : undefined
  const entries = current?.entries
  const last = entries?.at(-1)
  const action = nextAction(entries ?? [])
  const clockedIn = action === 'out'

  useEffect(() => {
    showClockedIn(clockedIn)
    // The other pages keep the plain colours.
    return () => showClockedIn(false)
  }, [clockedIn])

  const slide = () => {
    const at = Date.now()
    // The day may have changed since the last tick; the next one refreshes the page.
    if (!entries || workdayOf(at) !== day) return
    setPending({ action, day, at, last })
  }

  let status = ''
  if (current && !entries) status = STORAGE_ERROR
  else if (clockedIn) status = `Clocked in at ${toTimeValue(last!.at)}`
  else if (last) status = `Clocked out at ${toTimeValue(last.at)}`
  else if (entries) status = 'Not clocked in yet'

  return (
    <main className="clock-page">
      <div className="face">
        <p className="date">{formatDate(now)}</p>
        <h1 className="time">
          <time dateTime={toTimeValue(now)}>{toTimeValue(now)}</time>
        </h1>
        <p className="status" role="status">
          {status}
        </p>
      </div>
      <SlideToConfirm
        label={`Slide to ${ACTION_LABEL[action].toLowerCase()}`}
        held={pending !== null}
        disabled={!entries}
        onConfirm={slide}
      />
      {pending && <ConfirmDialog pending={pending} onClose={() => setPending(null)} />}
    </main>
  )
}
