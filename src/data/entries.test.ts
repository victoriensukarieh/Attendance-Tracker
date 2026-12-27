import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextAction, toPairs } from '../domain/clock'
import { db } from './db'
import {
  addClock,
  addMissingClock,
  ClockConflict,
  deleteClock,
  entriesInMonth,
  entriesOn,
  moveClock,
} from './entries'

const at = (d: number, h: number, min = 0, s = 0) => new Date(2026, 2, d, h, min, s).getTime()

/** Clocks at the given moment, as if the slide happened right then. */
async function clock(action: 'in' | 'out', time: number) {
  vi.setSystemTime(time)
  return addClock(action, time)
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await db.entries.clear()
})
afterEach(() => vi.useRealTimers())

it('alternates in and out any number of times a day', async () => {
  await clock('in', at(10, 8))
  await clock('out', at(10, 11))
  await clock('in', at(10, 12))
  await clock('out', at(10, 16))
  const entries = await entriesOn('2026-03-10')
  expect(entries.map((e) => e.at)).toEqual([at(10, 8), at(10, 11), at(10, 12), at(10, 16)])
  expect(nextAction(entries)).toBe('in')
})

it('saves to the minute shown on the clock', async () => {
  const entry = await clock('in', at(10, 8, 0, 42))
  expect(entry.at).toBe(at(10, 8, 0))
})

it('starts a new day at clock in after a forgotten clock out', async () => {
  await clock('in', at(10, 8))
  expect(nextAction(await entriesOn('2026-03-11'))).toBe('in')
  await clock('in', at(11, 8))
  expect(await entriesOn('2026-03-10')).toHaveLength(1)
})

it('pairs a clock out after midnight with the day before', async () => {
  await clock('in', at(10, 20))
  const out = await clock('out', at(11, 1))
  expect(out.day).toBe('2026-03-10')
})

it('allows in and out within the same minute, in the order they happened', async () => {
  const first = await clock('in', at(10, 8, 0, 5))
  const second = await clock('out', at(10, 8, 0, 40))
  expect((await entriesOn('2026-03-10')).map((e) => e.id)).toEqual([first.id, second.id])
})

it('refuses a repeated action, a future time and a time before the last entry', async () => {
  await clock('in', at(10, 8))
  await expect(clock('in', at(10, 9))).rejects.toBeInstanceOf(ClockConflict)
  await expect(addClock('out', at(10, 10))).rejects.toBeInstanceOf(ClockConflict)
  await expect(addClock('out', at(10, 7))).rejects.toBeInstanceOf(ClockConflict)
  expect(await entriesOn('2026-03-10')).toHaveLength(1)
})

it('saves only one entry when the same slide is submitted twice at once', async () => {
  vi.setSystemTime(at(10, 8))
  const results = await Promise.allSettled([addClock('in', at(10, 8)), addClock('in', at(10, 8))])
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
})

/** A day's pairs as hours, such as [[8, 11], [12, undefined]]. */
async function hours(day: string) {
  const hour = (ms?: number) => (ms === undefined ? undefined : new Date(ms).getHours())
  return toPairs(await entriesOn(day)).map((p) => [hour(p.in.at), hour(p.out?.at)])
}

describe('correcting the history', () => {
  beforeEach(async () => {
    for (const [action, h] of [['in', 8], ['out', 12], ['in', 16]] as const) {
      await clock(action, at(10, h))
    }
    vi.setSystemTime(at(12, 9))
  })

  it('pairs the day again after adding a missing clock', async () => {
    expect(await hours('2026-03-10')).toEqual([[8, 12], [16, undefined]])
    await addMissingClock(at(10, 13))
    expect(await hours('2026-03-10')).toEqual([[8, 12], [13, 16]])
  })

  it('pairs the day again after moving or deleting a clock', async () => {
    const [first] = await entriesOn('2026-03-10')
    await moveClock(first!.id, at(10, 14))
    expect(await hours('2026-03-10')).toEqual([[12, 14], [16, undefined]])
    await deleteClock(first!.id)
    expect(await hours('2026-03-10')).toEqual([[12, 16]])
  })

  it('refuses a future time, a time already taken and a deleted clock', async () => {
    const [first] = await entriesOn('2026-03-10')
    await expect(addMissingClock(at(12, 10))).rejects.toBeInstanceOf(ClockConflict)
    await expect(addMissingClock(at(10, 12))).rejects.toBeInstanceOf(ClockConflict)
    await expect(moveClock(first!.id, at(10, 12))).rejects.toBeInstanceOf(ClockConflict)
    await deleteClock(first!.id)
    await expect(moveClock(first!.id, at(10, 9))).rejects.toBeInstanceOf(ClockConflict)
    expect(await hours('2026-03-10')).toEqual([[12, 16]])
  })

  it('lists a month by work day', async () => {
    await addMissingClock(at(1, 2)) // Early on 1 March still belongs to February.
    await addMissingClock(at(11, 8))
    expect([...(await entriesInMonth('2026-03')).keys()]).toEqual(['2026-03-10', '2026-03-11'])
    expect([...(await entriesInMonth('2026-02')).keys()]).toEqual(['2026-02-28'])
  })
})
