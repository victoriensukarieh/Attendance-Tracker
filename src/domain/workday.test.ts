import { describe, expect, it } from 'vitest'
import { floorToMinute, shiftMonth, timeOnWorkday, toTimeValue, workdayOf } from './workday'

const local = (y: number, m: number, d: number, h: number, min = 0, s = 0) =>
  new Date(y, m - 1, d, h, min, s).getTime()

describe('workdayOf', () => {
  it('uses the calendar date during the day', () => {
    expect(workdayOf(local(2026, 3, 10, 8))).toBe('2026-03-10')
  })

  it('keeps times before 04:00 on the previous day', () => {
    expect(workdayOf(local(2026, 3, 11, 3, 59))).toBe('2026-03-10')
    expect(workdayOf(local(2026, 3, 11, 4))).toBe('2026-03-11')
  })

  it('crosses month and year boundaries', () => {
    expect(workdayOf(local(2027, 1, 1, 1))).toBe('2026-12-31')
  })
})

describe('timeOnWorkday', () => {
  it('places early-morning times on the following calendar date', () => {
    expect(timeOnWorkday('2026-03-10', '08:05')).toBe(local(2026, 3, 10, 8, 5))
    expect(timeOnWorkday('2026-03-10', '00:30')).toBe(local(2026, 3, 11, 0, 30))
    expect(timeOnWorkday('2026-12-31', '01:00')).toBe(local(2027, 1, 1, 1))
  })

  it('rejects anything that is not a time', () => {
    expect(timeOnWorkday('2026-03-10', '')).toBeNull()
    expect(timeOnWorkday('2026-03-10', '24:00')).toBeNull()
  })

  it('round-trips on the days the clocks change in Beirut', () => {
    for (const day of ['2026-03-29', '2026-10-24', '2026-10-25']) {
      for (const time of ['04:00', '08:00', '16:00', '23:59', '03:59']) {
        const at = timeOnWorkday(day, time)!
        expect(toTimeValue(at)).toBe(time)
        expect(workdayOf(at)).toBe(day)
      }
    }
  })
})

it('floorToMinute drops the seconds', () => {
  expect(floorToMinute(local(2026, 3, 10, 8, 0, 59))).toBe(local(2026, 3, 10, 8))
})

it('shiftMonth crosses years', () => {
  expect(shiftMonth('2026-12', 1)).toBe('2027-01')
  expect(shiftMonth('2026-01', -1)).toBe('2025-12')
})
