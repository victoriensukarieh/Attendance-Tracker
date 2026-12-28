import { describe, expect, it } from 'vitest'
import {
  applyLimit,
  type LeaveData,
  type LeaveYear,
  limitIn,
  sickDaysIn,
  yearBalances,
} from './balance'
import { plannedHoursOn } from './dayChange'
import { areDatesValid, type DayOff, findClash, otherHalf, workdaysOff } from './dayOff'
import { DEFAULT_WEEK, FIRST_SCHEDULE, type OccasionalSchedule } from './schedule'

const TODAY = '2026-12-28'

const off = (kind: 'annual' | 'sick' | 'holiday', start: string, end = start): DayOff => ({
  id: `${kind} ${start}`,
  kind,
  start,
  end,
  description: '',
})
const half = (start: string, part: 'morning' | 'noon' = 'morning'): DayOff => ({
  id: `${part} ${start}`,
  kind: 'half',
  start,
  end: start,
  part,
  description: '',
})

const data = (daysOff: DayOff[], leaveYears: LeaveYear[] = [], more?: Partial<LeaveData>) => ({
  schedules: [FIRST_SCHEDULE],
  dayChanges: [],
  daysOff,
  leaveYears,
  leaveLimits: [],
  ...more,
})

const balance = (year: number, leave: LeaveData) => yearBalances(leave, TODAY).get(year)!

describe('days off', () => {
  // 3 to 9 August 2026 is Monday to Sunday.
  it('counts working days only, and not the holidays among them', () => {
    const leave = off('annual', '2026-08-03', '2026-08-09')
    const holiday = off('holiday', '2026-08-05')
    expect(workdaysOff(leave, [leave], data([]))).toHaveLength(5)
    expect(workdaysOff(leave, [leave, holiday], data([]))).toHaveLength(4)
    expect(workdaysOff(holiday, [leave, holiday], data([]))).toEqual(['2026-08-05'])
  })

  it('counts a Saturday that was made a working day', () => {
    const saturday = { day: '2026-08-08', hours: { start: '08:00', end: '12:00' }, description: '' }
    const plan = data([], [], { dayChanges: [saturday] })
    expect(workdaysOff(off('annual', '2026-08-08'), [], plan)).toEqual(['2026-08-08'])
  })

  it('allows a holiday inside a leave and two different halves, but no doubles', () => {
    const saved = [off('annual', '2026-08-03', '2026-08-07'), half('2026-09-01')]
    expect(findClash(saved, off('holiday', '2026-08-05'))).toBeUndefined()
    expect(findClash(saved, half('2026-09-01', 'noon'))).toBeUndefined()
    expect(findClash(saved, off('sick', '2026-08-07', '2026-08-10'))).toBe(saved[0])
    expect(findClash(saved, { ...half('2026-09-01'), id: 'x' })).toBe(saved[1])
    expect(findClash(saved, { ...saved[0]!, end: '2026-08-10' } as DayOff)).toBeUndefined()
  })

  it('splits the hours of a half day in the middle', () => {
    expect(otherHalf({ start: '08:00', end: '16:00' }, 'morning')).toEqual({ start: '12:00', end: '16:00' })
    expect(otherHalf({ start: '08:00', end: '14:00' }, 'noon')).toEqual({ start: '08:00', end: '11:00' })
    expect(otherHalf({ start: '20:00', end: '02:00' }, 'morning')).toEqual({ start: '23:00', end: '02:00' })
  })

  it('refuses dates in the wrong order or more than a year apart', () => {
    expect(areDatesValid('2026-08-03', '2026-08-03')).toBe(true)
    expect(areDatesValid('2026-08-03', '2026-08-02')).toBe(false)
    expect(areDatesValid('2026-08-03', '2062-08-03')).toBe(false)
  })
})

it('changes one day inside an occasional schedule, which goes on the next day', () => {
  const summer: OccasionalSchedule = {
    id: 's',
    kind: 'occasional',
    name: 'Summer',
    start: '2026-08-01',
    end: '2026-08-31',
    week: DEFAULT_WEEK.map((hours) => hours && { start: '08:00', end: '14:00' }),
  }
  const early = { start: '08:00', end: '11:00' }
  const plan = {
    schedules: [FIRST_SCHEDULE, summer],
    dayChanges: [{ day: '2026-08-04', hours: early, description: '' }],
  }
  expect(plannedHoursOn(plan, '2026-08-03')?.end).toBe('14:00')
  expect(plannedHoursOn(plan, '2026-08-04')).toEqual(early)
  expect(plannedHoursOn(plan, '2026-08-05')?.end).toBe('14:00')
})

describe('the balance of a year', () => {
  it('takes annual leave and half days, but not sick leave or holidays', () => {
    const leave = data(
      [
        off('annual', '2026-08-03', '2026-08-04'),
        half('2026-08-05'),
        off('sick', '2026-08-06', '2026-08-07'),
        off('holiday', '2026-08-10'),
        off('annual', '2026-12-31'),
      ],
      [{ year: 2026, days: 19 }],
    )
    expect(balance(2026, leave)).toMatchObject({ carriedIn: null, taken: 2.5, planned: 1, left: 15.5 })
    expect(sickDaysIn(leave, 2026)).toBe(2)
  })

  it('starts from the days left on a date and only deducts later leave', () => {
    const leave = data(
      [off('annual', '2026-06-01'), off('annual', '2026-06-30'), off('annual', '2026-07-01')],
      [
        { year: 2025, days: 19 },
        { year: 2026, days: 19, remaining: { days: 7.5, on: '2026-06-30' } },
      ],
    )
    expect(balance(2026, leave)).toMatchObject({ carriedIn: null, taken: 1, left: 6.5 })
  })

  it('loses what goes over the limit on 1 January', () => {
    const years = [
      { year: 2025, days: 19, remaining: { days: 25, on: '2025-12-31' } },
      { year: 2026, days: 19 },
    ]
    expect(balance(2025, data([], years))).toMatchObject({ left: 25, carriedOut: 19, lost: 6 })
    expect(balance(2026, data([], years))).toMatchObject({ carriedIn: 19, left: 38 })
    // Entering a forgotten leave for the old year recalculates both.
    const typed = [{ year: 2025, days: 25 }, years[1]!]
    const late = data([off('annual', '2025-08-04', '2025-08-06')], typed)
    expect(balance(2025, late)).toMatchObject({ left: 22, lost: 3 })
    expect(balance(2026, late).left).toBe(38)
  })

  it('goes below zero and takes the difference from the next year', () => {
    const leave = data(
      [off('annual', '2025-08-04', '2025-08-06')],
      [
        { year: 2025, days: 1 },
        { year: 2026, days: 19 },
      ],
    )
    expect(balance(2025, leave)).toMatchObject({ left: -2, carriedOut: -2, lost: 0 })
    expect(balance(2026, leave).left).toBe(17)
  })

  it('splits a leave over New Year', () => {
    const leave = data(
      [off('annual', '2026-12-30', '2027-01-04')],
      [
        { year: 2026, days: 2 },
        { year: 2027, days: 19 },
      ],
    )
    expect(balance(2026, leave)).toMatchObject({ planned: 2, left: 0 })
    expect(balance(2027, leave)).toMatchObject({ carriedIn: 0, planned: 2, left: 17 })
  })

  it('carries nothing over a year that is not entered', () => {
    const years = [
      { year: 2024, days: 19 },
      { year: 2026, days: 19 },
    ]
    expect(balance(2026, data([], years))).toMatchObject({ carriedIn: null, left: 19 })
  })
})

describe('the limit', () => {
  it('is 2 years until it is changed, and changes only from a year on', () => {
    const limits = applyLimit([], { from: 2026, years: 1 })
    expect([2025, 2026, 2030].map((year) => limitIn(limits, year))).toEqual([2, 1, 1])
    const years = [2024, 2025, 2026].map((year) => ({ year, days: 10 }))
    const leave = data([], years, { leaveLimits: limits })
    expect(balance(2025, leave)).toMatchObject({ carriedIn: 10, left: 20, carriedOut: 0, lost: 20 })
    expect(balance(2026, leave)).toMatchObject({ carriedIn: 0, left: 10 })
  })

  it('replaces later changes', () => {
    const limits = applyLimit([{ from: 2025, years: 3 }, { from: 2027, years: 1 }], { from: 2026, years: 4 })
    expect(limits).toEqual([{ from: 2025, years: 3 }, { from: 2026, years: 4 }])
    expect(applyLimit(limits, { from: 2026, years: 3 })).toEqual([{ from: 2025, years: 3 }])
  })
})
