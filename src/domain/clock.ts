import type { DayKey } from './workday'

/**
 * One slide of the clock. Whether it is an "in" or an "out" is not stored: it
 * follows from its position in the day, so adding a missing entry later
 * re-pairs the whole day by itself.
 */
export interface ClockEntry {
  id: string
  /** Work day the entry belongs to. */
  day: DayKey
  /** Clock time in epoch milliseconds, to the minute. */
  at: number
  createdAt: number
  updatedAt: number
}

export type ClockAction = 'in' | 'out'

export function inOrder(entries: ClockEntry[]): ClockEntry[] {
  return [...entries].sort((a, b) => a.at - b.at || a.createdAt - b.createdAt)
}

/** What the next slide does, given all entries of the day. */
export function nextAction(entries: ClockEntry[]): ClockAction {
  return entries.length % 2 === 0 ? 'in' : 'out'
}

export type TimeProblem = 'invalid' | 'future' | 'before-last'

/** Why a time can't be the day's next entry, or null if it can. */
export function checkTime(
  at: number | null,
  last: ClockEntry | undefined,
  now: number,
): TimeProblem | null {
  if (at === null) return 'invalid'
  if (at > now) return 'future'
  if (last && at < last.at) return 'before-last'
  return null
}
