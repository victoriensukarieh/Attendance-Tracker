import { type ClockEntry, inOrder, toPairs } from './clock'
import { type DayKey, toTimeValue } from './workday'

const APP = 'attendance-tracker'
/** Raise this when a change to the format would make older apps misread it. */
const FORMAT = 1

/** Why a text can't be imported. */
export type BackupProblem = 'not-a-backup' | 'damaged' | 'newer-app'

export class BackupError extends Error {
  constructor(readonly problem: BackupProblem) {
    super(problem)
  }
}

/** Everything the app has saved, as the text of a JSON file. */
export function toBackup(entries: ClockEntry[], now: number): string {
  const clocks = inOrder(entries).map(({ id, day, at, createdAt, updatedAt }) => ({
    id,
    day,
    at,
    createdAt,
    updatedAt,
  }))
  const backup = { app: APP, format: FORMAT, exportedAt: new Date(now).toISOString(), clocks }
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

/** Reads the clocks from a backup. Throws BackupError unless all of it is readable. */
export function parseBackup(text: string): ClockEntry[] {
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
  const entries = data.clocks.map(toEntry)
  if (new Set(entries.map((e) => e.id)).size !== entries.length) throw new BackupError('damaged')
  return entries
}

/** The clocks of a backup that aren't saved yet, by identity or by time. */
export function missingFrom(saved: ClockEntry[], backup: ClockEntry[]): ClockEntry[] {
  const ids = new Set(saved.map((e) => e.id))
  const times = new Set(saved.map((e) => e.at))
  return backup.filter((e) => !ids.has(e.id) && !times.has(e.at))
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
