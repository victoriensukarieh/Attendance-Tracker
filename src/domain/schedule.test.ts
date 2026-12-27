import { describe, expect, it } from 'vitest'
import {
  applySchedule,
  areHoursValid,
  DEFAULT_WEEK,
  findConflict,
  FIRST_SCHEDULE,
  firstChange,
  hoursOn,
  type OccasionalSchedule,
  type RegularSchedule,
  type Schedule,
  timeline,
  type Week,
} from './schedule'

const week = (start: string, end: string): Week =>
  DEFAULT_WEEK.map((hours) => hours && { start, end })

const regular = (id: string, start: string, hours = week('09:00', '17:00')): RegularSchedule => ({
  id,
  kind: 'regular',
  start,
  week: hours,
})

const occasional = (id: string, start: string, end: string): OccasionalSchedule => ({
  id,
  kind: 'occasional',
  name: id,
  start,
  end,
  week: week('08:00', '14:00'),
})

const apply = (...added: Schedule[]) => added.reduce<Schedule[]>(applySchedule, [FIRST_SCHEDULE])
const periods = (schedules: Schedule[]) =>
  timeline(schedules).map((p) => [p.schedule.id, p.start, p.end])

const summer = occasional('summer', '2026-02-08', '2026-03-09')

describe('the timeline', () => {
  it('starts with the default schedule and no dates', () => {
    expect(periods(apply())).toEqual([['first', null, null]])
  })

  it('ends the previous schedule the day before a new one starts', () => {
    expect(periods(apply(regular('late', '2026-03-01')))).toEqual([
      ['first', null, '2026-02-28'],
      ['late', '2026-03-01', null],
    ])
  })

  it('resumes the regular schedule after an occasional one', () => {
    expect(periods(apply(summer))).toEqual([
      ['first', null, '2026-02-07'],
      ['summer', '2026-02-08', '2026-03-09'],
      ['first', '2026-03-10', null],
    ])
  })

  it('moves the neighbours when the dates of an occasional schedule change', () => {
    const moved = { ...summer, start: '2026-02-10', end: '2026-03-12' }
    expect(periods(apply(summer, moved))).toEqual([
      ['first', null, '2026-02-09'],
      ['summer', '2026-02-10', '2026-03-12'],
      ['first', '2026-03-13', null],
    ])
  })
})

describe('applying a regular schedule', () => {
  it('ends an active occasional schedule and keeps an upcoming one', () => {
    const later = occasional('later', '2026-06-01', '2026-06-30')
    expect(periods(apply(summer, later, regular('late', '2026-02-20')))).toEqual([
      ['first', null, '2026-02-07'],
      ['summer', '2026-02-08', '2026-02-19'],
      ['late', '2026-02-20', '2026-05-31'],
      ['later', '2026-06-01', '2026-06-30'],
      ['late', '2026-07-01', null],
    ])
  })

  it('replaces the occasional schedule that starts on the same day', () => {
    expect(periods(apply(summer, regular('late', '2026-02-08')))).toEqual([
      ['first', null, '2026-02-07'],
      ['late', '2026-02-08', null],
    ])
  })

  it('replaces the regular schedules that start on or after its date', () => {
    const schedules = apply(regular('a', '2026-03-01'), regular('b', '2026-04-01'))
    const early = regular('c', '2026-03-01', week('07:00', '15:00'))
    expect(periods(applySchedule(schedules, early))).toEqual([
      ['first', null, '2026-02-28'],
      ['c', '2026-03-01', null],
    ])
  })

  it('adds no record when the hours stay the same', () => {
    expect(apply(regular('same', '2026-03-01', DEFAULT_WEEK))).toEqual([FIRST_SCHEDULE])
    // It still ends an active occasional schedule.
    expect(periods(apply(summer, regular('same', '2026-03-01', DEFAULT_WEEK)))).toEqual([
      ['first', null, '2026-02-07'],
      ['summer', '2026-02-08', '2026-02-28'],
      ['first', '2026-03-01', null],
    ])
  })
})

describe('adding an occasional schedule', () => {
  it('ends the occasional schedule that is active on its start date', () => {
    expect(periods(apply(summer, occasional('trip', '2026-03-01', '2026-03-04')))).toEqual([
      ['first', null, '2026-02-07'],
      ['summer', '2026-02-08', '2026-02-28'],
      ['trip', '2026-03-01', '2026-03-04'],
      ['first', '2026-03-05', null],
    ])
  })

  it('conflicts with one that starts before it ends, but not with itself', () => {
    const schedules = apply(summer)
    expect(findConflict(schedules, occasional('x', '2026-01-01', '2026-02-08'))).toBe(summer)
    expect(findConflict(schedules, occasional('x', '2026-01-01', '2026-02-07'))).toBeUndefined()
    expect(findConflict(schedules, { ...summer, end: '2026-04-01' })).toBeUndefined()
  })
})

it('looks up the hours of any day', () => {
  const schedules = apply(summer, regular('late', '2026-04-01'))
  expect(hoursOn(schedules, '2020-01-01')).toEqual({ start: '08:00', end: '16:00' })
  expect(hoursOn(schedules, '2026-02-07')).toBeNull() // A Saturday.
  expect(hoursOn(schedules, '2026-03-09')).toEqual({ start: '08:00', end: '14:00' })
  expect(hoursOn(schedules, '2026-03-10')).toEqual({ start: '08:00', end: '16:00' })
  expect(hoursOn(schedules, '2026-04-01')).toEqual({ start: '09:00', end: '17:00' })
})

it('finds the first day whose hours change', () => {
  const before = apply(summer)
  expect(firstChange(before, before)).toBeNull()
  // 8 February is a Sunday, off in both.
  expect(firstChange(apply(), before)).toBe('2026-02-09')
  expect(firstChange(before, applySchedule(before, { ...summer, end: '2026-03-12' }))).toBe('2026-03-10')
})

it('accepts hours that end after they start, also past midnight', () => {
  expect(areHoursValid({ start: '08:00', end: '16:00' })).toBe(true)
  expect(areHoursValid({ start: '18:00', end: '01:00' })).toBe(true)
  expect(areHoursValid({ start: '16:00', end: '08:00' })).toBe(false)
  expect(areHoursValid({ start: '08:00', end: '08:00' })).toBe(false)
  expect(areHoursValid({ start: '', end: '16:00' })).toBe(false)
})
