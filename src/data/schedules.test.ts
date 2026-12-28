import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, it } from 'vitest'
import { DEFAULT_WEEK, FIRST_SCHEDULE, type OccasionalSchedule } from '../domain/schedule'
import { db } from './db'
import { allEntries } from './entries'
import { allSchedules, deleteSchedule, saveSchedule, ScheduleConflict } from './schedules'

const summer: OccasionalSchedule = {
  id: 'summer',
  kind: 'occasional',
  name: 'Summer',
  start: '2026-07-01',
  end: '2026-08-31',
  week: DEFAULT_WEEK.map((hours) => hours && { start: '08:00', end: '14:00' }),
}

// First, because it needs a database from an older version.
it('keeps the clocks and schedules saved by the previous version of the app', async () => {
  const old = new Dexie('attendance')
  old.version(1).stores({ entries: 'id, day, at' })
  old.version(2).stores({ schedules: 'id' })
  const at = new Date(2026, 2, 10, 8).getTime()
  const clock = { id: 'a', day: '2026-03-10', at, createdAt: at, updatedAt: at }
  await old.table('entries').add(clock)
  await old.table('schedules').add(summer)
  old.close()

  expect(await allEntries()).toEqual([clock])
  expect(await allSchedules()).toEqual([FIRST_SCHEDULE, summer])
  expect(await db.daysOff.toArray()).toEqual([])
})

it('saves a schedule together with what it changes around it', async () => {
  await saveSchedule(summer)
  await saveSchedule({ id: 'r', kind: 'regular', start: '2026-08-01', week: summer.week })
  expect(await db.schedules.get('summer')).toEqual({ ...summer, end: '2026-07-31' })
  expect(await allSchedules()).toHaveLength(3)
})

it('refuses an occasional schedule that runs into the next one', async () => {
  const spring = { ...summer, id: 'spring', start: '2026-05-01', end: '2026-07-01' }
  await expect(saveSchedule(spring)).rejects.toBeInstanceOf(ScheduleConflict)
  await deleteSchedule('summer')
  await saveSchedule(spring)
  expect(await db.schedules.get('spring')).toEqual(spring)
})
