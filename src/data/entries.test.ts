import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { nextAction } from '../domain/clock'
import { db } from './db'
import { addClock, ClockConflict, entriesOn } from './entries'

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
