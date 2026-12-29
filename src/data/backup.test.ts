import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { type Backup, parseBackup, toBackup, toCsv } from '../domain/backup'
import type { ClockEntry } from '../domain/clock'
import { DEFAULT_WEEK, type Schedule } from '../domain/schedule'
import { workdayOf } from '../domain/workday'
import { db } from './db'
import { allEntries } from './entries'
import { importBackup, savedData } from './backup'
import { savedSchedules } from './schedules'

const at = (d: number, h: number, min = 0) => new Date(2026, 2, d, h, min).getTime()

const entry = (id: string, time: number): ClockEntry => ({
  id,
  day: workdayOf(time),
  at: time,
  createdAt: time + 5,
  updatedAt: time + 9,
})

const SAVED = [
  entry('a', at(10, 8)),
  entry('b', at(10, 12)),
  entry('c', at(10, 20)),
  entry('d', at(11, 1, 30)), // After midnight, so still the 10th.
  entry('e', at(12, 7, 45)),
]

const SCHEDULES: Schedule[] = [
  { id: 'r', kind: 'regular', start: '2026-03-01', week: [...DEFAULT_WEEK].reverse() },
  {
    id: 's',
    kind: 'occasional',
    name: 'Summer',
    start: '2026-07-01',
    end: '2026-08-31',
    week: DEFAULT_WEEK,
  },
]

const NOTHING: Backup = {
  clocks: [],
  schedules: [],
  dayChanges: [],
  daysOff: [],
  leaveYears: [],
  leaveLimits: [],
  calcRules: [],
}

const ALL: Backup = {
  clocks: SAVED,
  schedules: SCHEDULES,
  dayChanges: [
    { day: '2026-03-10', hours: { start: '08:00', end: '12:00' }, description: 'Early leave' },
  ],
  daysOff: [
    { id: 'h', kind: 'half', start: '2026-04-06', end: '2026-04-06', part: 'noon', description: '' },
    { id: 'l', kind: 'annual', start: '2026-08-03', end: '2026-08-07', description: 'Trip' },
  ],
  leaveYears: [
    { year: 2025, days: 19, remaining: { days: 7.5, on: '2025-12-31' } },
    { year: 2026, days: 19 },
  ],
  leaveLimits: [{ from: 2026, years: 3 }],
  calcRules: [
    { from: '2026-03-01', method: 'default', strictStart: false },
    { from: '2026-06-01', method: 'it', strictStart: false },
  ],
}

const problem = (text: string) => {
  try {
    parseBackup(text)
  } catch (cause) {
    return (cause as { problem: string }).problem
  }
}

beforeEach(() => Promise.all(db.tables.map((table) => table.clear())))

describe('importing a backup', () => {
  it('restores everything exactly in an empty app', async () => {
    expect(await importBackup(parseBackup(toBackup(ALL, at(13, 9))))).toEqual(ALL)
    expect(await savedData()).toEqual(ALL)
  })

  it('adds nothing the second time', async () => {
    const backup = parseBackup(toBackup(ALL, at(13, 9)))
    await importBackup(backup)
    expect(await importBackup(backup)).toEqual(NOTHING)
    expect(await savedData()).toEqual(ALL)
  })

  it('keeps clocks in and out within the same minute', async () => {
    const pair = [entry('a', at(10, 8)), entry('b', at(10, 8))]
    const backup = parseBackup(toBackup({ ...NOTHING, clocks: pair }, at(13, 9)))
    expect((await importBackup(backup)).clocks).toHaveLength(2)
  })

  it('keeps the schedules of an app that has its own', async () => {
    await db.schedules.add({ ...SCHEDULES[0]!, id: 'mine' })
    expect(await importBackup(ALL)).toEqual({ ...ALL, schedules: [] })
    expect((await savedSchedules()).map((s) => s.id)).toEqual(['mine'])
  })

  it('keeps the days off, balances and limit that are already here', async () => {
    await db.daysOff.add({ ...ALL.daysOff[1]!, id: 'typed', end: '2026-08-04' })
    await db.leaveYears.add({ year: 2026, days: 21 })
    await db.leaveLimits.add({ from: 2027, years: 1 })
    await db.calcRules.add({ from: '2027-01-01', method: 'default', strictStart: false })
    const added = await importBackup(ALL)
    expect(added.daysOff).toEqual([ALL.daysOff[0]])
    expect(added.leaveYears).toEqual([ALL.leaveYears[0]])
    expect(added.leaveLimits).toEqual([])
    expect(added.calcRules).toEqual([])
    expect(await db.leaveYears.get(2026)).toEqual({ year: 2026, days: 21 })
  })

  it('keeps what is already here: corrected clocks, retyped clocks and other days', async () => {
    const here = [entry('a', at(10, 8, 10)), entry('typed', at(10, 12)), entry('other', at(9, 8))]
    await db.entries.bulkAdd(here)
    expect((await importBackup(ALL)).clocks).toHaveLength(3)
    const ids = (await allEntries()).map((e) => e.id)
    expect(ids).toEqual(['other', 'a', 'typed', 'c', 'd', 'e'])
    expect(await db.entries.get('a')).toEqual(here[0])
  })
})

describe('reading a backup', () => {
  const good = toBackup(ALL, at(13, 9))

  it('accepts a byte order mark and spaces around it', () => {
    expect(parseBackup(`\uFEFF\n${good}\n`)).toEqual(ALL)
  })

  it('accepts backups from older versions of the app', () => {
    const { app, format: _, calcRules: __, ...others } = JSON.parse(good)
    const { clocks, schedules } = others
    const format1 = JSON.stringify({ app, format: 1, clocks })
    expect(parseBackup(format1)).toEqual({ ...NOTHING, clocks: SAVED })
    const format2 = JSON.stringify({ app, format: 2, clocks, schedules })
    expect(parseBackup(format2)).toEqual({ ...NOTHING, clocks: SAVED, schedules: SCHEDULES })
    const format3 = JSON.stringify({ app, format: 3, ...others })
    expect(parseBackup(format3)).toEqual({ ...ALL, calcRules: [] })
  })

  it('refuses other files', () => {
    for (const text of ['', 'hello', 'null', '[]', '{"clocks":[]}', toCsv(SAVED)]) {
      expect(problem(text)).toBe('not-a-backup')
    }
  })

  it('refuses all of a backup when any part is damaged', () => {
    expect(problem(good.slice(0, -40))).toBe('damaged')
    expect(problem(good.replace('"2026-03-12"', '"2026-02-30"'))).toBe('damaged')
    expect(problem(good.replace(String(at(10, 8)), '"08:00"'))).toBe('damaged')
    expect(problem(good.replace('"id": "b"', '"id": "a"'))).toBe('damaged')
    expect(problem(good.replace('"2026-08-31"', '"2026-06-30"'))).toBe('damaged')
    expect(problem(good.replace('"16:00"', '"07:00"'))).toBe('damaged')
    for (const list of ['schedules', 'dayChanges', 'daysOff', 'leaveYears', 'leaveLimits', 'calcRules']) {
      expect(problem(good.replace(`"${list}"`, '"other"'))).toBe('damaged')
    }
    expect(problem(good.replace('"noon"', '"evening"'))).toBe('damaged')
    expect(problem(good.replace('"2026-08-07"', '"2062-08-07"'))).toBe('damaged')
    expect(problem(good.replace('"2025-12-31"', '"2024-12-31"'))).toBe('damaged')
  })

  it('refuses a backup from a newer app', () => {
    expect(problem(good.replace('"format": 4', '"format": 5'))).toBe('newer-app')
  })
})

it('writes one spreadsheet line per clock in and out', () => {
  expect(toCsv(SAVED).split('\r\n')).toEqual([
    'Date,In,Out,Hours',
    '2026-03-10,08:00,12:00,4:00',
    '2026-03-10,20:00,01:30,5:30',
    '2026-03-12,07:45,,',
    '',
  ])
})
