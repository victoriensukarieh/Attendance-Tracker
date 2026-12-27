import { type ClockAction, type ClockEntry, checkTime, inOrder, nextAction } from '../domain/clock'
import { type DayKey, floorToMinute, workdayOf } from '../domain/workday'
import { db } from './db'

// Screens read and write entries only through this file, so that an online
// backend can be added here later.

export class ClockConflict extends Error {}

export async function entriesOn(day: DayKey): Promise<ClockEntry[]> {
  return inOrder(await db.entries.where('day').equals(day).toArray())
}

/**
 * Saves the next clock in or out of a day. Throws ClockConflict if the day
 * changed since the caller read it, for example from a second open window.
 */
export async function addClock(action: ClockAction, at: number): Promise<ClockEntry> {
  return db.transaction('rw', db.entries, async () => {
    const now = Date.now()
    const time = floorToMinute(at)
    const day = workdayOf(time)
    const entries = await entriesOn(day)
    if (nextAction(entries) !== action || checkTime(time, entries.at(-1), now)) {
      throw new ClockConflict()
    }
    const entry: ClockEntry = {
      id: crypto.randomUUID(),
      day,
      at: time,
      createdAt: now,
      updatedAt: now,
    }
    await db.entries.add(entry)
    return entry
  })
}
