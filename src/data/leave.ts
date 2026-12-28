import { applyLimit, type LeaveData, type LeaveLimit, type LeaveYear } from '../domain/balance'
import { type DayOff, findClash } from '../domain/dayOff'
import { allDayChanges } from './dayChanges'
import { db } from './db'
import { allSchedules } from './schedules'

/** Everything the vacation balance is calculated from. */
export async function leaveData(): Promise<LeaveData> {
  const [schedules, dayChanges, daysOff, leaveYears, leaveLimits] = await Promise.all([
    allSchedules(),
    allDayChanges(),
    db.daysOff.toArray(),
    db.leaveYears.toArray(),
    db.leaveLimits.toArray(),
  ])
  return { schedules, dayChanges, daysOff, leaveYears, leaveLimits }
}

export class DayOffConflict extends Error {}

/** Adds or changes a day off. Throws DayOffConflict if another one is in the way. */
export async function saveDayOff(next: DayOff): Promise<void> {
  await db.transaction('rw', db.daysOff, async () => {
    if (findClash(await db.daysOff.toArray(), next)) throw new DayOffConflict()
    await db.daysOff.put(next)
  })
}

export async function deleteDayOff(id: string): Promise<void> {
  await db.daysOff.delete(id)
}

export async function saveLeaveYear(year: LeaveYear): Promise<void> {
  await db.leaveYears.put(year)
}

export async function deleteLeaveYear(year: number): Promise<void> {
  await db.leaveYears.delete(year)
}

export async function saveLeaveLimit(next: LeaveLimit): Promise<void> {
  await db.transaction('rw', db.leaveLimits, async () => {
    const after = applyLimit(await db.leaveLimits.toArray(), next)
    await db.leaveLimits.clear()
    await db.leaveLimits.bulkAdd(after)
  })
}
