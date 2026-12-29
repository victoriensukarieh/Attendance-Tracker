import type { LeaveData, LeaveLimit, LeaveYear } from './balance'
import type { CalcRule } from './calcRule'
import { type ClockEntry, inOrder, toPairs } from './clock'
import type { DayChange } from './dayChange'
import { areDatesValid, type DayOff, findClash } from './dayOff'
import {
  areHoursValid,
  type DayHours,
  FIRST_SCHEDULE,
  type Schedule,
  type Week,
} from './schedule'
import { type DayKey, toTimeValue } from './workday'

const APP = 'attendance-tracker'
/**
 * Raise this when a change to the format would make older apps misread it.
 * Format 1 had only clocks, format 2 added schedules, format 3 single days, days
 * off and vacation balances, and format 4 how days are calculated.
 */
const FORMAT = 4

/** Why a text can't be imported. */
export type BackupProblem = 'not-a-backup' | 'damaged' | 'newer-app'

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem)
  }
}

/** Everything the app has saved. */
export interface Backup extends LeaveData {
  clocks: ClockEntry[]
  calcRules: CalcRule[]
}

/** The text of a JSON file with everything the app has saved. */
export function toBackup({ clocks: entries, ...others }: Backup, now: number): string {
  const clocks = inOrder(entries).map(({ id, day, at, createdAt, updatedAt }) => ({
    id,
    day,
    at,
    createdAt,
    updatedAt,
  }))
  const exportedAt = new Date(now).toISOString()
  const backup = { app: APP, format: FORMAT, exportedAt, clocks, ...others }
  return `${JSON.stringify(backup, null, 2)}\n`
}

function isDay(value: unknown): value is DayKey {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

const isMoment = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) > 0

function toEntry(value: unknown): ClockEntry {
  const { id, day, at, createdAt, updatedAt } = (value ?? {}) as Record<string, unknown>
  if (
    typeof id !== 'string' ||
    !id ||
    !isDay(day) ||
    !isMoment(at) ||
    !isMoment(createdAt) ||
    !isMoment(updatedAt)
  ) {
    throw new BackupError('damaged')
  }
  return { id, day, at, createdAt, updatedAt }
}

function toHours(value: unknown): DayHours {
  const hours = value as Partial<DayHours> | undefined
  const start = String(hours?.start)
  const end = String(hours?.end)
  if (!areHoursValid({ start, end })) throw new BackupError('damaged')
  return { start, end }
}

function toWeek(value: unknown): Week {
  if (!Array.isArray(value) || value.length !== 7) throw new BackupError('damaged')
  return value.map((hours) => (hours === null ? null : toHours(hours)))
}

function toSchedule(value: unknown): Schedule {
  const { id, kind, name, start, end, week } = (value ?? {}) as Record<string, unknown>
  if (typeof id !== 'string' || !id || id === FIRST_SCHEDULE.id || !isDay(start)) {
    throw new BackupError('damaged')
  }
  if (kind === 'regular') return { id, kind, start, week: toWeek(week) }
  if (kind !== 'occasional' || typeof name !== 'string' || !isDay(end) || end < start) {
    throw new BackupError('damaged')
  }
  return { id, kind, name, start, end, week: toWeek(week) }
}

function toSchedules(value: unknown): Schedule[] {
  if (!Array.isArray(value)) throw new BackupError('damaged')
  const schedules = value.map(toSchedule)
  const occasional = schedules
    .filter((s) => s.kind === 'occasional')
    .sort((a, b) => a.start.localeCompare(b.start))
  const overlap = occasional.some((s, i) => i > 0 && s.start <= occasional[i - 1]!.end)
  const starts = schedules.filter((s) => s.kind === 'regular').map((s) => s.start)
  if (overlap || !areUnique(starts) || !areUnique(schedules.map((s) => s.id))) {
    throw new BackupError('damaged')
  }
  return schedules
}

function toList<T>(value: unknown, toItem: (item: unknown) => T, keyOf: (item: T) => unknown): T[] {
  if (!Array.isArray(value)) throw new BackupError('damaged')
  const items = value.map(toItem)
  if (!areUnique(items.map(keyOf))) throw new BackupError('damaged')
  return items
}

function toDayChange(value: unknown): DayChange {
  const { day, hours, description } = (value ?? {}) as Record<string, unknown>
  if (!isDay(day) || typeof description !== 'string') throw new BackupError('damaged')
  return { day, hours: toHours(hours), description }
}

function toDayOff(value: unknown): DayOff {
  const { id, kind, start, end, part, description } = (value ?? {}) as Record<string, unknown>
  if (
    typeof id !== 'string' ||
    !id ||
    !isDay(start) ||
    !isDay(end) ||
    !areDatesValid(start, end) ||
    typeof description !== 'string'
  ) {
    throw new BackupError('damaged')
  }
  if (kind === 'annual' || kind === 'sick' || kind === 'holiday') {
    return { id, kind, start, end, description }
  }
  if (kind !== 'half' || start !== end || (part !== 'morning' && part !== 'noon')) {
    throw new BackupError('damaged')
  }
  return { id, kind, start, end, part, description }
}

function toDaysOff(value: unknown): DayOff[] {
  const daysOff = toList(value, toDayOff, (d) => d.id)
  if (daysOff.some((d) => findClash(daysOff, d))) throw new BackupError('damaged')
  return daysOff
}

const isYear = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1000 && (value as number) <= 9999

function toLeaveYear(value: unknown): LeaveYear {
  const { year, days, remaining } = (value ?? {}) as Record<string, unknown>
  if (!isYear(year) || !Number.isFinite(days) || (days as number) < 0) {
    throw new BackupError('damaged')
  }
  const entered = { year, days: days as number }
  if (remaining === undefined) return entered
  const { days: left, on } = (remaining ?? {}) as Record<string, unknown>
  if (!Number.isFinite(left) || !isDay(on) || !on.startsWith(`${year}-`)) {
    throw new BackupError('damaged')
  }
  return { ...entered, remaining: { days: left as number, on } }
}

function toLeaveLimit(value: unknown): LeaveLimit {
  const { from, years } = (value ?? {}) as Record<string, unknown>
  if (!isYear(from) || !Number.isInteger(years) || (years as number) < 1) {
    throw new BackupError('damaged')
  }
  return { from, years: years as number }
}

function toCalcRule(value: unknown): CalcRule {
  const { from, method, strictStart } = (value ?? {}) as Record<string, unknown>
  if (!isDay(from) || typeof strictStart !== 'boolean') throw new BackupError('damaged')
  if (method === 'it') return { from, method, strictStart }
  if (method !== 'default' || strictStart) throw new BackupError('damaged')
  return { from, method, strictStart }
}

const areUnique = (values: unknown[]) => new Set(values).size === values.length

/** Reads a backup. Throws BackupError unless all of it is readable. */
export function parseBackup(text: string): Backup {
  let data: Record<string, unknown> | null
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    // A backup that was cut short still starts like one.
    throw new BackupError(text.includes(`"${APP}"`) ? 'damaged' : 'not-a-backup')
  }
  if (data?.app !== APP) throw new BackupError('not-a-backup')
  if (typeof data.format === 'number' && data.format > FORMAT) throw new BackupError('newer-app')
  const format = typeof data.format === 'number' ? data.format : FORMAT
  /** Older formats don't have every list; in a newer one a missing list is damage. */
  const since = (first: number, list: unknown) => (format < first ? [] : list)
  return {
    clocks: toList(data.clocks, toEntry, (e) => e.id),
    schedules: toSchedules(since(2, data.schedules)),
    dayChanges: toList(since(3, data.dayChanges), toDayChange, (c) => c.day),
    daysOff: toDaysOff(since(3, data.daysOff)),
    leaveYears: toList(since(3, data.leaveYears), toLeaveYear, (y) => y.year),
    leaveLimits: toList(since(3, data.leaveLimits), toLeaveLimit, (l) => l.from),
    calcRules: toList(since(4, data.calcRules), toCalcRule, (r) => r.from),
  }
}

/**
 * The part of a backup that the app doesn't have yet. What is already saved
 * wins: the same clock, day or year is never replaced.
 */
export function additionsFrom(backup: Backup, saved: Backup): Backup {
  const clockIds = new Set(saved.clocks.map((e) => e.id))
  const times = new Set(saved.clocks.map((e) => e.at))
  const dayOffIds = new Set(saved.daysOff.map((d) => d.id))
  const changedDays = new Set(saved.dayChanges.map((c) => c.day))
  const years = new Set(saved.leaveYears.map((y) => y.year))
  return {
    clocks: backup.clocks.filter((e) => !clockIds.has(e.id) && !times.has(e.at)),
    // Schedules, limits and calculation rules only go into an app that has none
    // of its own. Mixing two histories would change the results of the past.
    schedules: saved.schedules.length === 0 ? backup.schedules : [],
    leaveLimits: saved.leaveLimits.length === 0 ? backup.leaveLimits : [],
    calcRules: saved.calcRules.length === 0 ? backup.calcRules : [],
    dayChanges: backup.dayChanges.filter((c) => !changedDays.has(c.day)),
    daysOff: backup.daysOff.filter((d) => !dayOffIds.has(d.id) && !findClash(saved.daysOff, d)),
    leaveYears: backup.leaveYears.filter((y) => !years.has(y.year)),
  }
}

function toDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

/** One line per clock in and out, for a spreadsheet. */
export function toCsv(entries: ClockEntry[]): string {
  const days = new Map<DayKey, ClockEntry[]>()
  for (const entry of inOrder(entries)) {
    days.set(entry.day, [...(days.get(entry.day) ?? []), entry])
  }
  const lines = ['Date,In,Out,Hours']
  for (const [day, clocks] of [...days].sort(([a], [b]) => a.localeCompare(b))) {
    for (const pair of toPairs(clocks)) {
      const out = pair.out ? [toTimeValue(pair.out.at), toDuration(pair.out.at - pair.in.at)] : ['', '']
      lines.push([day, toTimeValue(pair.in.at), ...out].join(','))
    }
  }
  return `${lines.join('\r\n')}\r\n`
}
