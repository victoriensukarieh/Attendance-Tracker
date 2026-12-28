import type { ClockAction, ClockEntry } from '../domain/clock'
import type { DayKey, MonthKey } from '../domain/workday'

export const ACTION_LABEL: Record<ClockAction, string> = {
  in: 'Clock in',
  out: 'Clock out',
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

export function formatDate(ms: number): string {
  return dateFormat.format(ms)
}

export function formatDay(day: DayKey): string {
  return formatDate(new Date(`${day}T12:00`).getTime())
}

const shortDayFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function formatShortDay(day: DayKey): string {
  return shortDayFormat.format(new Date(`${day}T12:00`))
}

const rangeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function formatFullDay(day: DayKey): string {
  return rangeFormat.format(new Date(`${day}T12:00`))
}

export function formatDayRange(from: DayKey, to: DayKey): string {
  return from === to ? formatFullDay(from) : `${formatFullDay(from)} to ${formatFullDay(to)}`
}

/** The days a non-empty list of clocks spans, such as "1 Dec 2026 to 4 Dec 2026". */
export function formatRange(entries: ClockEntry[]): string {
  const days = entries.map((e) => e.day).sort()
  return formatDayRange(days[0]!, days.at(-1)!)
}

export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** A number of days that may be half or negative, such as "−1.5 days". */
export function formatDays(days: number): string {
  return `${String(days).replace('-', '−')} day${Math.abs(days) === 1 ? '' : 's'}`
}

const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

export function formatMonth(month: MonthKey): string {
  return monthFormat.format(new Date(`${month}-01T12:00`))
}

export const STORAGE_ERROR =
  'This device isn’t letting the app save data. Close the app and open it again.'
