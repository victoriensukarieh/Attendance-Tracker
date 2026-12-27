import Dexie, { type EntityTable } from 'dexie'
import type { ClockEntry } from '../domain/clock'

export const db = new Dexie('attendance') as Dexie & {
  entries: EntityTable<ClockEntry, 'id'>
}

db.version(1).stores({
  entries: 'id, day, at',
})
