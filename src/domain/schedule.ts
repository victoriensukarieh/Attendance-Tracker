import { type DayKey, shiftDay, timeOnWorkday, weekdayOf } from './workday'

/** Working hours as HH:MM. An end before 04:00 is after midnight. */
export interface DayHours {
  start: string
  end: string
}

/** Monday to Sunday; null on days off. */
export type Week = (DayHours | null)[]

/** Applies from its start until the next regular schedule starts. */
export interface RegularSchedule {
  id: string
  kind: 'regular'
  /** Null only for the schedule the app starts with. */
  start: DayKey | null
  week: Week
}

/** Takes the place of the regular schedule between two dates, both included. */
export interface OccasionalSchedule {
  id: string
  kind: 'occasional'
  name: string
  start: DayKey
  end: DayKey
  week: Week
}

export type Schedule = RegularSchedule | OccasionalSchedule

const OFFICE: DayHours = { start: '08:00', end: '16:00' }
export const DEFAULT_WEEK: Week = [OFFICE, OFFICE, OFFICE, OFFICE, OFFICE, null, null]

/** In effect until another one is applied. It is never stored, changed or removed. */
export const FIRST_SCHEDULE: RegularSchedule = {
  id: 'first',
  kind: 'regular',
  start: null,
  week: DEFAULT_WEEK,
}

// Every list of schedules below includes FIRST_SCHEDULE, and its occasional
// schedules never overlap. So each day has exactly one schedule.

export function sameWeek(a: Week, b: Week): boolean {
  return a.every((hours, i) => hours?.start === b[i]?.start && hours?.end === b[i]?.end)
}

const isBefore = (a: DayKey | null, b: DayKey | null) => (a ?? '') < (b ?? '')

/** The regular schedule of a day, also when an occasional one takes its place. */
export function regularOn(schedules: Schedule[], day: DayKey): RegularSchedule {
  let found = FIRST_SCHEDULE
  for (const s of schedules) {
    if (s.kind === 'regular' && !isBefore(day, s.start) && isBefore(found.start, s.start)) found = s
  }
  return found
}

/** The one schedule in effect on a day. */
export function scheduleOn(schedules: Schedule[], day: DayKey): Schedule {
  return (
    schedules.find((s) => s.kind === 'occasional' && s.start <= day && day <= s.end) ??
    regularOn(schedules, day)
  )
}

/** The working hours of a day, or null on a day off. */
export function hoursOn(schedules: Schedule[], day: DayKey): DayHours | null {
  return scheduleOn(schedules, day).week[weekdayOf(day)] ?? null
}

/** An unbroken stretch of days with the same schedule. */
export interface Period {
  schedule: Schedule
  start: DayKey | null
  end: DayKey | null
}

/** The days on which the schedule may change, in order. */
function boundaries(schedules: Schedule[]): DayKey[] {
  const days = schedules.flatMap((s) =>
    s.kind === 'occasional' ? [s.start, shiftDay(s.end, 1)] : s.start ? [s.start] : [],
  )
  return [...new Set(days)].sort()
}

/**
 * The full history, oldest first, without gaps or overlaps. The regular
 * schedule appears again after each occasional one.
 */
export function timeline(schedules: Schedule[]): Period[] {
  const periods: Period[] = [{ schedule: FIRST_SCHEDULE, start: null, end: null }]
  for (const day of boundaries(schedules)) {
    const last = periods.at(-1)!
    const schedule = scheduleOn(schedules, day)
    if (schedule.id === last.schedule.id) continue
    last.end = shiftDay(day, -1)
    periods.push({ schedule, start: day, end: null })
  }
  return periods
}

/** The occasional schedule that starts during the given one and so prevents it, if any. */
export function findConflict(
  schedules: Schedule[],
  next: Schedule,
): OccasionalSchedule | undefined {
  if (next.kind === 'regular') return undefined
  return schedules.find(
    (s): s is OccasionalSchedule =>
      s.kind === 'occasional' && s.id !== next.id && s.start >= next.start && s.start <= next.end,
  )
}

/**
 * Adds a schedule, or changes the one with the same id. It is in effect from
 * its start date: an occasional schedule active on that date ends the day
 * before, and a regular one replaces the regular ones that start later.
 */
export function applySchedule(schedules: Schedule[], next: Schedule): Schedule[] {
  const start = next.start
  if (start === null) throw new Error('A new schedule needs a start date')
  const kept = schedules.flatMap((s): Schedule[] => {
    if (s.id === next.id) return []
    if (s.kind === 'regular') return next.kind === 'regular' && !isBefore(s.start, start) ? [] : [s]
    if (start < s.start || start > s.end) return [s]
    // Ending it the day before it starts would leave nothing of it.
    return start === s.start ? [] : [{ ...s, end: shiftDay(start, -1) }]
  })
  // With the same hours as before, the previous regular schedule simply goes on.
  if (next.kind === 'regular' && sameWeek(regularOn(kept, start).week, next.week)) return kept
  return [...kept, next]
}

/** The first day whose hours differ between two lists, or null if none do. */
export function firstChange(before: Schedule[], after: Schedule[]): DayKey | null {
  const days = [...new Set([...boundaries(before), ...boundaries(after)])].sort()
  for (const from of days) {
    const a = scheduleOn(before, from).week
    const b = scheduleOn(after, from).week
    if (sameWeek(a, b)) continue
    // Nothing else changes before the next boundary, so a week is enough to look through.
    const next = days[days.indexOf(from) + 1]
    for (let i = 0; i < 7; i++) {
      const day = shiftDay(from, i)
      if (next && day >= next) break
      const [x, y] = [hoursOn(before, day), hoursOn(after, day)]
      if (x?.start !== y?.start || x?.end !== y?.end) return day
    }
  }
  return null
}

/** Whether a day's hours are two times with the end after the start. */
export function areHoursValid({ start, end }: DayHours): boolean {
  const anyDay = '2026-01-05'
  const from = timeOnWorkday(anyDay, start)
  const to = timeOnWorkday(anyDay, end)
  return from !== null && to !== null && from < to
}
