import { type ClockEntry, inOrder, toPairs } from './clock'
import {
  areHoursValid,
  type DayHours,
  FIRST_SCHEDULE,
  type Schedule,
  type Week,
} from './schedule'
import { type DayKey, toTimeValue } from './workday'

const APP = 'attendance-tracker'
/** Raise this when a change to the format would make older apps misread it. Format 1 had no schedules. */
const FORMAT = 2

/** Why a text can't be imported. */
export type BackupProblem = 'not-a-backup' | 'damaged' | 'newer-app'

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem)
  }
}

/** Everything the app has saved. */
export interface Backup {
  clocks: ClockEntry[]
  schedules: Schedule[]
}

/** The text of a JSON file with everything the app has saved. */
export function toBackup({ clocks: entries, schedules }: Backup, now: number): string {
  const clocks = inOrder(entries).map(({ id, day, at, createdAt, updatedAt }) => ({
    id,
    day,
    at,
    createdAt,
    updatedAt,
  }))
  const exportedAt = new Date(now).toISOString()
  const backup = { app: APP, format: FORMAT, exportedAt, clocks, schedules }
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

function toWeek(value: unknown): Week {
  if (!Array.isArray(value) || value.length !== 7) throw new BackupError('damaged')
  return value.map((hours: Partial<DayHours> | null) => {
    if (hours === null) return null
    const start = String(hours?.start)
    const end = String(hours?.end)
    if (!areHoursValid({ start, end })) throw new BackupError('damaged')
    return { start, end }
  })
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
  if (!Array.isArray(data.clocks)) throw new BackupError('damaged')
  const clocks = data.clocks.map(toEntry)
  if (!areUnique(clocks.map((e) => e.id))) throw new BackupError('damaged')
  return { clocks, schedules: data.format === 1 ? [] : toSchedules(data.schedules) }
}

/** The clocks of a backup that aren't saved yet, by identity or by time. */
export function missingFrom(saved: ClockEntry[], backup: ClockEntry[]): ClockEntry[] {
  const ids = new Set(saved.map((e) => e.id))
  const times = new Set(saved.map((e) => e.at))
  return backup.filter((e) => !ids.has(e.id) && !times.has(e.at))
}

/**
 * The schedules to take from a backup: all of them, but only in an app that has
 * none of its own. Mixing two histories would change the hours of past days.
 */
export function schedulesToImport(saved: Schedule[], backup: Schedule[]): Schedule[] {
  return saved.length === 0 ? backup : []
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
