import Dexie, { type EntityTable } from 'dexie'
import type { ClockEntry } from '../domain/clock'
import type { Schedule } from '../domain/schedule'

export const db = new Dexie('attendance') as Dexie & {
  entries: EntityTable<ClockEntry, 'id'>
  schedules: EntityTable<Schedule, 'id'>
}

db.version(1).stores({
  entries: 'id, day, at',
})

// Phones already hold clocks from version 1; they stay as they are.
db.version(2).stores({
  schedules: 'id',
})
