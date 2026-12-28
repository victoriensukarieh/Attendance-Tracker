import type { DayOff } from '../domain/dayOff'
import { formatDay, formatFullDay } from '../ui/format'

export const KIND_LABEL: Record<DayOff['kind'], string> = {
  annual: 'Annual leave',
  half: 'Half day',
  sick: 'Sick leave',
  holiday: 'Holiday',
}

export const PART_LABEL = { morning: 'Morning', noon: 'Noon' }

export function nameOfDayOff(entry: DayOff): string {
  const kind = KIND_LABEL[entry.kind]
  return entry.kind === 'half' ? `${kind}, ${entry.part}` : kind
}

/** The dates within a year's list, such as "Monday 10 August to Friday 14 August". */
export function formatDates({ start, end }: DayOff): string {
  if (start === end) return formatDay(start)
  if (start.slice(0, 4) !== end.slice(0, 4)) {
    return `${formatFullDay(start)} to ${formatFullDay(end)}`
  }
  return `${formatDay(start)} to ${formatDay(end)}`
}

/** Reads a typed number of days, with a point or a comma; null if it isn't one. */
export function parseDays(text: string): number | null {
  const value = text.trim().replace(',', '.').replace('−', '-')
  return /^-?\d{1,3}(\.\d{1,2})?$/.test(value) ? Number(value) : null
}
