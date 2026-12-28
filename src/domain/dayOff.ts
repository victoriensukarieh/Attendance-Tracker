import { plannedHoursOn, type WorkPlan } from './dayChange'
import type { DayHours } from './schedule'
import { type DayKey, floorToMinute, shiftDay, timeOnWorkday, toTimeValue } from './workday'

/** Whole days off, from the first to the last day, both included. */
export interface FullDaysOff {
  id: string
  /** Only annual leave is taken from the vacation balance. */
  kind: 'annual' | 'sick' | 'holiday'
  start: DayKey
  end: DayKey
  description: string
}

/** Half of one day off, taken from the vacation balance. */
export interface HalfDayOff {
  id: string
  kind: 'half'
  start: DayKey
  /** Always the same day as the start. */
  end: DayKey
  /** The half that is off. */
  part: 'morning' | 'noon'
  description: string
}

export type DayOff = FullDaysOff | HalfDayOff

/** The longest stretch that can be entered at once, so that a mistyped year is noticed. */
export const MAX_DAYS = 366

export function areDatesValid(start: DayKey, end: DayKey): boolean {
  return start <= end && end < shiftDay(start, MAX_DAYS)
}

/** Whether two entries can't both be true. A holiday may fall inside a leave. */
function clash(a: DayOff, b: DayOff): boolean {
  if (a.id === b.id || a.start > b.end || b.start > a.end) return false
  if ((a.kind === 'holiday') !== (b.kind === 'holiday')) return false
  return !(a.kind === 'half' && b.kind === 'half' && a.part !== b.part)
}

/** The saved entry that prevents this one, if any. */
export function findClash(daysOff: DayOff[], next: DayOff): DayOff | undefined {
  return daysOff.find((other) => clash(other, next))
}

/**
 * The days an entry really takes off: working days that aren't a holiday,
 * unless it is the holiday itself.
 */
export function workdaysOff(entry: DayOff, daysOff: DayOff[], plan: WorkPlan): DayKey[] {
  const holidays = entry.kind === 'holiday' ? [] : daysOff.filter((d) => d.kind === 'holiday')
  const days: DayKey[] = []
  for (let day = entry.start; day <= entry.end; day = shiftDay(day, 1)) {
    const isHoliday = holidays.some((h) => h.start <= day && day <= h.end)
    if (!isHoliday && plannedHoursOn(plan, day)) days.push(day)
  }
  return days
}

/** What each working day of an entry takes from the vacation balance. */
export function costPerDay(entry: DayOff): number {
  if (entry.kind === 'half') return 0.5
  return entry.kind === 'annual' ? 1 : 0
}

/** The hours left to work when one half of the day is off. */
export function otherHalf({ start, end }: DayHours, off: HalfDayOff['part']): DayHours {
  const anyDay = '2026-01-05'
  const from = timeOnWorkday(anyDay, start)!
  const to = timeOnWorkday(anyDay, end)!
  const middle = toTimeValue(floorToMinute((from + to) / 2))
  return off === 'morning' ? { start: middle, end } : { start, end: middle }
}
