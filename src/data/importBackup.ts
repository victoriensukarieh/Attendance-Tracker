import { type Backup, missingFrom, schedulesToImport } from '../domain/backup'
import { db } from './db'

/**
 * Adds what a backup has and the app doesn't, and returns how much that was.
 * Nothing that is already here is changed or removed.
 */
export async function importBackup(
  backup: Backup,
): Promise<{ clocks: number; schedules: number }> {
  return db.transaction('rw', db.entries, db.schedules, async () => {
    const clocks = missingFrom(await db.entries.toArray(), backup.clocks)
    const schedules = schedulesToImport(await db.schedules.toArray(), backup.schedules)
    await db.entries.bulkAdd(clocks)
    await db.schedules.bulkAdd(schedules)
    return { clocks: clocks.length, schedules: schedules.length }
  })
}
