import {
  type ClockAction,
  type ClockEntry,
  checkEdit,
  checkTime,
  inOrder,
  nextAction,
} from '../domain/clock'
import { missingFrom } from '../domain/backup'
import { type DayKey, floorToMinute, type MonthKey, workdayOf } from '../domain/workday'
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

/** The month's recorded days, each with its entries in order. */
export async function entriesInMonth(month: MonthKey): Promise<Map<DayKey, ClockEntry[]>> {
  const entries = await db.entries.where('day').startsWith(`${month}-`).toArray()
  const days = new Map<DayKey, ClockEntry[]>()
  for (const entry of inOrder(entries)) {
    const day = days.get(entry.day)
    if (day) day.push(entry)
    else days.set(entry.day, [entry])
  }
  return days
}

/**
 * Adds a clock anywhere in the past. Whether it is an in or an out follows
 * from where it lands in the day.
 */
export async function addMissingClock(at: number): Promise<void> {
  await db.transaction('rw', db.entries, async () => {
    const now = Date.now()
    const day = workdayOf(at)
    if (checkEdit(at, await entriesOn(day), now)) throw new ClockConflict()
    await db.entries.add({ id: crypto.randomUUID(), day, at, createdAt: now, updatedAt: now })
  })
}

/** Moves a clock to another time. Throws ClockConflict if it no longer exists. */
export async function moveClock(id: string, at: number): Promise<void> {
  await db.transaction('rw', db.entries, async () => {
    const now = Date.now()
    const day = workdayOf(at)
    const others = (await entriesOn(day)).filter((e) => e.id !== id)
    if (checkEdit(at, others, now)) throw new ClockConflict()
    const updated = await db.entries.update(id, { day, at, updatedAt: now })
    if (!updated) throw new ClockConflict()
  })
}

export async function deleteClock(id: string): Promise<void> {
  await db.entries.delete(id)
}

/** Every saved clock, oldest first. */
export async function allEntries(): Promise<ClockEntry[]> {
  return inOrder(await db.entries.toArray())
}

/**
 * Adds the clocks of a backup that aren't saved yet and returns how many that
 * were. Clocks that are already here are never changed or removed.
 */
export async function importEntries(backup: ClockEntry[]): Promise<number> {
  return db.transaction('rw', db.entries, async () => {
    const added = missingFrom(await db.entries.toArray(), backup)
    await db.entries.bulkAdd(added)
    return added.length
  })
}
