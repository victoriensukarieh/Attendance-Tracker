import { describe, expect, it } from 'vitest'
import { applyRule, type CalcRule, ruleOn } from './calcRule'
import type { ClockEntry } from './clock'
import type { DayOff } from './dayOff'
import { DEFAULT_WEEK, FIRST_SCHEDULE, type Schedule } from './schedule'
import { dayTotal, dayTotals, sumOf, type TotalsData } from './totals'
import { timeOnWorkday } from './workday'

// 14 December 2026 is a Monday.
const MONDAY = '2026-12-14'
const SATURDAY = '2026-12-19'

const clocks = (day: string, ...times: string[]): ClockEntry[] =>
  times.map((time) => ({
    id: `${day} ${time}`,
    day,
    at: timeOnWorkday(day, time)!,
    createdAt: 0,
    updatedAt: 0,
  }))

const IT: CalcRule = { from: '2026-01-01', method: 'it', strictStart: false }
const DEFAULT: CalcRule = { from: '2026-01-01', method: 'default', strictStart: false }

const data = (more: Partial<TotalsData> = {}): TotalsData => ({
  clocks: [],
  schedules: [FIRST_SCHEDULE],
  dayChanges: [],
  daysOff: [],
  calcRules: [],
  ...more,
})

const on = (day: string, times: string[], more?: Partial<TotalsData>) =>
  dayTotal(data(more), day, clocks(day, ...times))

const off = (kind: 'annual' | 'sick' | 'holiday'): DayOff => ({
  id: kind,
  kind,
  start: MONDAY,
  end: MONDAY,
  description: '',
})
const half = (part: 'morning' | 'noon'): DayOff => ({
  id: part,
  kind: 'half',
  start: MONDAY,
  end: MONDAY,
  part,
  description: '',
})

describe('the IT method', () => {
  it('makes up for a late arrival by staying later', () => {
    expect(on(MONDAY, ['08:20', '12:00', '12:30', '17:00'])).toMatchObject({
      required: 480,
      attended: 490,
      calculated: 490,
      extraAfter: 60,
      late: 0,
      away: 0,
    })
  })

  it('counts early minutes only without strict start time, and always shows them as extra', () => {
    const times = ['07:15', '07:30', '07:40', '16:00']
    expect(on(MONDAY, times)).toMatchObject({ attended: 515, calculated: 480, extraBefore: 35 })
    expect(on(MONDAY, times, { calcRules: [IT] })).toMatchObject({
      attended: 515,
      calculated: 515,
      extraBefore: 35,
    })
  })

  it('starts counting at the start of that day’s schedule', () => {
    const ramadan: Schedule = {
      id: 'r',
      kind: 'occasional',
      name: 'Ramadan',
      start: MONDAY,
      end: MONDAY,
      week: DEFAULT_WEEK.map((h) => h && { start: '09:00', end: '15:00' }),
    }
    expect(on(MONDAY, ['08:30', '15:00'], { schedules: [FIRST_SCHEDULE, ramadan] })).toMatchObject(
      { required: 360, calculated: 360, extraBefore: 30 },
    )
  })

  it('counts all time on a day that isn’t a working day', () => {
    expect(on(SATURDAY, ['07:00', '09:00'])).toMatchObject({ required: 0, calculated: 120, extraDayOff: 120 })
  })
})

describe('the default method', () => {
  const calcRules = [DEFAULT]

  it('deducts lateness and gaps, whatever comes after the end', () => {
    expect(on(MONDAY, ['08:20', '12:00', '12:30', '17:00'], { calcRules })).toMatchObject({
      required: 480,
      attended: 490,
      calculated: 430,
      late: 20,
      away: 30,
      earlyLeave: 0,
      extraBefore: 0,
      extraAfter: 60,
    })
  })

  it('deducts an early leave, and keeps early minutes as extra', () => {
    expect(on(MONDAY, ['07:30', '15:15'], { calcRules })).toMatchObject({
      calculated: 435,
      late: 0,
      earlyLeave: 45,
      extraBefore: 30,
      extraAfter: 0,
    })
  })

  it('counts nothing when all the time is outside the schedule', () => {
    expect(on(MONDAY, ['17:00', '19:00'], { calcRules })).toMatchObject({
      required: 480,
      calculated: 0,
      late: 0,
      extraAfter: 120,
    })
    expect(on(SATURDAY, ['08:00', '10:00'], { calcRules })).toMatchObject({
      required: 0,
      calculated: 0,
      extraDayOff: 120,
    })
  })
})

describe('days off', () => {
  it('requires nothing on a leave, sick day or holiday, or with both halves off', () => {
    for (const kind of ['annual', 'sick', 'holiday'] as const) {
      expect(on(MONDAY, [], { daysOff: [off(kind)] })).toMatchObject({
        required: 0,
        state: 'counted',
      })
    }
    expect(on(MONDAY, [], { daysOff: [half('morning'), half('noon')] }).required).toBe(0)
    expect(on(MONDAY, [], { daysOff: [half('noon'), off('holiday')] })).toMatchObject({
      required: 0,
      daysOff: [off('holiday')],
    })
  })

  it('requires the other half on a half day', () => {
    expect(on(MONDAY, ['11:30', '16:00'], { daysOff: [half('morning')] })).toMatchObject({
      required: 240,
      calculated: 240,
      extraBefore: 30,
    })
    const noon = { daysOff: [half('noon')], calcRules: [DEFAULT] }
    expect(on(MONDAY, ['08:00', '11:00'], noon)).toMatchObject({ required: 240, earlyLeave: 60 })
  })

  it('uses the hours of a single changed day', () => {
    const dayChanges = [{ day: MONDAY, hours: { start: '08:00', end: '14:00' }, description: '' }]
    expect(on(MONDAY, ['08:00', '14:00'], { dayChanges }).required).toBe(360)
  })
})

describe('totals of several days', () => {
  const saved = data({
    clocks: [
      ...clocks('2026-12-14', '08:00', '17:00'),
      ...clocks('2026-12-15', '08:00', '12:00', '13:00'),
      ...clocks('2026-12-17', '08:00', '00:30'),
      ...clocks('2026-12-18', '08:00', '16:00'),
    ],
  })

  // Early on the 18th, which still belongs to the 17th.
  const now = timeOnWorkday('2026-12-17', '00:45')!

  it('runs from the first clock until today, and leaves out incomplete days', () => {
    const days = dayTotals(saved, '2026-12-01', '2026-12-31', now)
    expect(days.map((d) => [d.day, d.state])).toEqual([
      ['2026-12-14', 'counted'],
      ['2026-12-15', 'incomplete'],
      ['2026-12-16', 'missed'],
      ['2026-12-17', 'counted'],
    ])
    expect(sumOf(days)).toMatchObject({
      required: 3 * 480,
      calculated: 540 + 990,
      missedDays: 1,
      incompleteDays: 1,
    })
  })

  it('has none before the first clock', () => {
    expect(dayTotals(saved, '2026-11-01', '2026-11-30', now)).toEqual([])
    expect(dayTotals(data(), '2026-12-01', '2026-12-31', now)).toEqual([])
  })

  it('counts an open stretch until now, for today only', () => {
    const open = clocks(MONDAY, '08:00')
    const now = timeOnWorkday(MONDAY, '10:30')!
    expect(dayTotals(data({ clocks: open }), MONDAY, MONDAY, now)).toMatchObject([
      { required: 480, calculated: 150 },
    ])
    expect(dayTotal(data(), MONDAY, open, now)).toMatchObject({ calculated: 150, state: 'counted' })
    expect(dayTotal(data(), MONDAY, open).state).toBe('incomplete')
  })

  it('requires the whole of today from its start, without calling it missed', () => {
    const now = timeOnWorkday('2026-12-16', '06:00')!
    const days = dayTotals(saved, '2026-12-16', '2026-12-31', now)
    expect(days).toMatchObject([{ day: '2026-12-16', required: 480, calculated: 0, state: 'counted' }])
  })

  it('calls the rest of today an early leave only after the schedule ends', () => {
    const rules = data({ calcRules: [DEFAULT] })
    const morning = clocks(MONDAY, '08:20', '10:00', '10:30', '12:00')
    const at = (time: string) => dayTotal(rules, MONDAY, morning, timeOnWorkday(MONDAY, time)!)
    expect(at('13:00')).toMatchObject({ calculated: 190, late: 20, away: 30, earlyLeave: 0 })
    expect(at('16:00')).toMatchObject({ calculated: 190, late: 20, away: 30, earlyLeave: 240 })
  })

  it('calculates each day by the rule of its date', () => {
    const calcRules = [{ ...DEFAULT, from: '2026-12-17' }]
    const days = dayTotals({ ...saved, calcRules }, '2026-12-14', '2026-12-17', now)
    expect(days.map((d) => d.calculated)).toEqual([540, 0, 0, 480])
  })
})

describe('calculation rules', () => {
  it('start with IT and strict start time', () => {
    expect(ruleOn([], MONDAY)).toEqual({ method: 'it', strictStart: true })
    expect(ruleOn([DEFAULT], '2025-12-31')).toEqual({ method: 'it', strictStart: true })
    expect(ruleOn([DEFAULT], '2026-01-01')).toBe(DEFAULT)
  })

  it('replace the later ones and keep the earlier ones', () => {
    const june = { ...IT, from: '2026-06-01' }
    const march = { ...IT, from: '2026-03-01' }
    expect(applyRule([DEFAULT, june], march)).toEqual([DEFAULT, march])
    expect(applyRule([DEFAULT], { ...DEFAULT, from: '2026-03-01' })).toEqual([DEFAULT])
    expect(applyRule([DEFAULT], { from: '2026-01-01', method: 'it', strictStart: true })).toEqual([])
  })
})
