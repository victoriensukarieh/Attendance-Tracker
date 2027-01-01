import { describe, expect, it } from 'vitest'
import type { Calculation } from '../domain/calcRule'
import type { DayTotal } from '../domain/totals'
import { describeDay, extrasOf, formatPercent } from './describe'

const STRICT: Calculation = { method: 'it', strictStart: true }
const FREE: Calculation = { method: 'it', strictStart: false }
const DEFAULT: Calculation = { method: 'default', strictStart: false }

const day = (calculation: Calculation, more: Partial<DayTotal> = {}): DayTotal => ({
  day: '2026-12-14',
  clocks: [],
  daysOff: [],
  state: 'counted',
  calculation,
  required: 480,
  attended: 505,
  calculated: 490,
  extraBefore: 15,
  extraAfter: 10,
  extraDayOff: 0,
  late: 0,
  earlyLeave: 0,
  away: 0,
  ...more,
})

const notes = (...days: DayTotal[]) => extrasOf(days).map((e) => e.note)

describe('extra time', () => {
  it('says what isn’t calculated and why', () => {
    expect(notes(day(FREE))).toEqual([undefined, undefined])
    expect(notes(day(STRICT))).toEqual(['Not calculated (strict start time)', undefined])
    const both = 'Not calculated (default method)'
    expect(notes(day(DEFAULT))).toEqual([both, both])
  })

  it('tells the parts apart when the method changed in between', () => {
    expect(notes(day(FREE), day(STRICT), day(DEFAULT))).toEqual([
      '30m not calculated (strict start time, default method)',
      '10m not calculated (default method)',
    ])
  })

  it('shows days off only when there was work on one', () => {
    const saturday = { required: 0, extraBefore: 0, extraAfter: 0, extraDayOff: 120 }
    expect(extrasOf([day(STRICT, saturday)])[2]).toEqual({ label: 'Extra on days off', minutes: 120 })
  })
})

it('describes a day with what was calculated, when that differs', () => {
  expect(describeDay(day(STRICT))).toBe('8h 25m of 8h, 8h 10m calculated')
  expect(describeDay(day(FREE, { calculated: 505 }))).toBe('8h 25m of 8h')
})

it('rounds percentages down', () => {
  expect(formatPercent(479.9, 480)).toBe('99.9%')
  expect(formatPercent(10, 0)).toBe('–')
})
