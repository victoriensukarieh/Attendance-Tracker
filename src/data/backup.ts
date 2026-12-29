import { additionsFrom, type Backup } from '../domain/backup'
import { db } from './db'
import { allEntries } from './entries'
import { savedSchedules } from './schedules'

/** Everything the user has saved. */
export async function savedData(): Promise<Backup> {
  const [
    clocks,
    schedules,
    dayChanges,
    daysOff,
    leaveYears,
    leaveLimits,
    calcRules,
  ] = await Promise.all([
    allEntries(),
    savedSchedules(),
    db.dayChanges.toArray(),
    db.daysOff.toArray(),
    db.leaveYears.toArray(),
    db.leaveLimits.toArray(),
    db.calcRules.toArray(),
  ])
  return { clocks, schedules, dayChanges, daysOff, leaveYears, leaveLimits, calcRules }
}

/**
 * Adds what a backup has and the app doesn't, and returns what that was.
 * Nothing that is already here is changed or removed.
 */
export async function importBackup(backup: Backup): Promise<Backup> {
  return db.transaction('rw', db.tables, async () => {
    const added = additionsFrom(backup, await savedData())
    await db.entries.bulkAdd(added.clocks)
    await db.schedules.bulkAdd(added.schedules)
    await db.dayChanges.bulkAdd(added.dayChanges)
    await db.daysOff.bulkAdd(added.daysOff)
    await db.leaveYears.bulkAdd(added.leaveYears)
    await db.leaveLimits.bulkAdd(added.leaveLimits)
    await db.calcRules.bulkAdd(added.calcRules)
    return added
  })
}
