import Dexie, { type EntityTable } from 'dexie'
import type { LeaveLimit, LeaveYear } from '../domain/balance'
import type { CalcRule } from '../domain/calcRule'
import type { ClockEntry } from '../domain/clock'
import type { DayChange } from '../domain/dayChange'
import type { DayOff } from '../domain/dayOff'
import type { Schedule } from '../domain/schedule'

export const db = new Dexie('attendance') as Dexie & {
  entries: EntityTable<ClockEntry, 'id'>
  schedules: EntityTable<Schedule, 'id'>
  dayChanges: EntityTable<DayChange, 'day'>
  daysOff: EntityTable<DayOff, 'id'>
  leaveYears: EntityTable<LeaveYear, 'year'>
  leaveLimits: EntityTable<LeaveLimit, 'from'>
  calcRules: EntityTable<CalcRule, 'from'>
}

db.version(1).stores({
  entries: 'id, day, at',
})

// Phones already hold clocks from version 1; they stay as they are.
db.version(2).stores({
  schedules: 'id',
})

db.version(3).stores({
  dayChanges: 'day',
  daysOff: 'id',
  leaveYears: 'year',
  leaveLimits: 'from',
})

db.version(4).stores({
  calcRules: 'from',
})
