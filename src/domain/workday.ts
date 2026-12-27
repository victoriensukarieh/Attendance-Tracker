/**
 * A work day runs from 04:00 to 04:00 the next morning, so clocking out just
 * after midnight still belongs to the day it started on.
 */
export const DAY_START_HOUR = 4

/** Calendar date of a work day in local time, as YYYY-MM-DD. */
export type DayKey = string

const pad = (n: number) => String(n).padStart(2, '0')

export function floorToMinute(ms: number): number {
  return Math.floor(ms / 60_000) * 60_000
}

export function workdayOf(ms: number): DayKey {
  const d = new Date(ms)
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1)
  return toDateValue(d.getTime())
}

/** Local calendar date as YYYY-MM-DD. */
export function toDateValue(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Local time as HH:MM on a 24-hour clock. */
export function toTimeValue(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** The moment an HH:MM time falls on within a work day, or null if it is not a time. */
export function timeOnWorkday(day: DayKey, time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(time)
  if (!match) return null
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const hours = Number(match[1])
  const afterMidnight = hours < DAY_START_HOUR ? 1 : 0
  return new Date(year, month - 1, date + afterMidnight, hours, Number(match[2])).getTime()
}

/** Calendar month as YYYY-MM. */
export type MonthKey = string

export function monthOf(day: DayKey): MonthKey {
  return day.slice(0, 7)
}

export function shiftMonth(month: MonthKey, by: number): MonthKey {
  const [year, index] = month.split('-').map(Number) as [number, number]
  const d = new Date(year, index - 1 + by, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function shiftDay(day: DayKey, by: number): DayKey {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + by)
  return date.toISOString().slice(0, 10)
}

/** Position of a day in its week: 0 on Monday, 6 on Sunday. */
export function weekdayOf(day: DayKey): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
}
