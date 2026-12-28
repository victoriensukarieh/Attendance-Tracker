import type { DayChange } from '../domain/dayChange'
import type { DayKey } from '../domain/workday'
import { db } from './db'

export async function allDayChanges(): Promise<DayChange[]> {
  return db.dayChanges.toArray()
}

/** Saves the hours of one day. `previous` is the day they were for, when that changed. */
export async function saveDayChange(change: DayChange, previous?: DayKey): Promise<void> {
  await db.transaction('rw', db.dayChanges, async () => {
    if (previous) await db.dayChanges.delete(previous)
    await db.dayChanges.put(change)
  })
}

export async function deleteDayChange(day: DayKey): Promise<void> {
  await db.dayChanges.delete(day)
}
