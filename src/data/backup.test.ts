import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseBackup, toBackup, toCsv } from '../domain/backup'
import type { ClockEntry } from '../domain/clock'
import { workdayOf } from '../domain/workday'
import { db } from './db'
import { allEntries, importEntries } from './entries'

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

const problem = (text: string) => {
  try {
    parseBackup(text)
  } catch (cause) {
    return (cause as { problem: string }).problem
  }
}

beforeEach(() => db.entries.clear())

describe('importing a backup', () => {
  it('restores everything exactly in an empty app', async () => {
    expect(await importEntries(parseBackup(toBackup(SAVED, at(13, 9))))).toBe(5)
    expect(await allEntries()).toEqual(SAVED)
  })

  it('adds nothing the second time', async () => {
    const backup = parseBackup(toBackup(SAVED, at(13, 9)))
    await importEntries(backup)
    expect(await importEntries(backup)).toBe(0)
    expect(await allEntries()).toEqual(SAVED)
  })

  it('keeps clocks in and out within the same minute', async () => {
    const pair = [entry('a', at(10, 8)), entry('b', at(10, 8))]
    expect(await importEntries(parseBackup(toBackup(pair, at(13, 9))))).toBe(2)
  })

  it('keeps what is already here: corrected clocks, retyped clocks and other days', async () => {
    const here = [entry('a', at(10, 8, 10)), entry('typed', at(10, 12)), entry('other', at(9, 8))]
    await db.entries.bulkAdd(here)
    expect(await importEntries(SAVED)).toBe(3)
    const ids = (await allEntries()).map((e) => e.id)
    expect(ids).toEqual(['other', 'a', 'typed', 'c', 'd', 'e'])
    expect(await db.entries.get('a')).toEqual(here[0])
  })
})

describe('reading a backup', () => {
  const good = toBackup(SAVED, at(13, 9))

  it('accepts a byte order mark and spaces around it', () => {
    expect(parseBackup(`\uFEFF\n${good}\n`)).toEqual(SAVED)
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
  })

  it('refuses a backup from a newer app', () => {
    expect(problem(good.replace('"format": 1', '"format": 2'))).toBe('newer-app')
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
