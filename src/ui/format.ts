import type { ClockAction } from '../domain/clock'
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

const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

export function formatMonth(month: MonthKey): string {
  return monthFormat.format(new Date(`${month}-01T12:00`))
}

export const STORAGE_ERROR =
  'This device isn’t letting the app save data. Close the app and open it again.'
