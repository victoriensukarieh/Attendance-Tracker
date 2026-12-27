import { applySchedule, findConflict, FIRST_SCHEDULE, type Schedule } from '../domain/schedule'
import { db } from './db'

/** The schedules the user made, so without the one the app starts with. */
export async function savedSchedules(): Promise<Schedule[]> {
  return db.schedules.toArray()
}

export async function allSchedules(): Promise<Schedule[]> {
  return [FIRST_SCHEDULE, ...(await savedSchedules())]
}

export class ScheduleConflict extends Error {}

/** Adds or changes a schedule and adjusts the ones around it. */
export async function saveSchedule(next: Schedule): Promise<void> {
  await db.transaction('rw', db.schedules, async () => {
    const schedules = await allSchedules()
    if (findConflict(schedules, next)) throw new ScheduleConflict()
    const after = applySchedule(schedules, next)
    await db.schedules.clear()
    await db.schedules.bulkAdd(after.filter((s) => s.id !== FIRST_SCHEDULE.id))
  })
}

/** Removes a schedule, so that its days go back to the regular one before it. */
export async function deleteSchedule(id: string): Promise<void> {
  await db.schedules.delete(id)
}
