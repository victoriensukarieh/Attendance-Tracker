import { type DayHours, DEFAULT_WEEK, type Schedule, sameWeek, type Week } from '../domain/schedule'
import type { DayKey } from '../domain/workday'
import { formatDayRange, formatFullDay } from '../ui/format'

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]

export function nameOf(schedule: Schedule): string {
  if (schedule.kind === 'occasional') return schedule.name
  return sameWeek(schedule.week, DEFAULT_WEEK) ? 'Default schedule' : 'Regular schedule'
}

export function formatHours(hours: DayHours | null): string {
  return hours ? `${hours.start} to ${hours.end}` : 'Off'
}

export function formatPeriod(start: DayKey | null, end: DayKey | null, today: DayKey): string {
  if (start && end) return formatDayRange(start, end)
  if (start) return `${start > today ? 'From' : 'Since'} ${formatFullDay(start)}`
  return end ? `Until ${formatFullDay(end)}` : 'No start or end date'
}

/** The week with equal neighbouring days taken together, such as "Mon to Fri". */
export function groupDays(week: Week): { days: string; hours: string }[] {
  const groups: { first: number; last: number; hours: string }[] = []
  week.forEach((day, i) => {
    const hours = formatHours(day)
    const group = groups.at(-1)
    if (group?.hours === hours) group.last = i
    else groups.push({ first: i, last: i, hours })
  })
  const short = (i: number) => WEEKDAYS[i]!.slice(0, 3)
  return groups.map(({ first, last, hours }) => ({
    days:
      first === last
        ? short(first)
        : `${short(first)} ${last === first + 1 ? 'and' : 'to'} ${short(last)}`,
    hours,
  }))
}
