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

export interface ClockPair {
  in: ClockEntry
  /** Left out when the day's last clock has no match. */
  out?: ClockEntry
}

/** Splits a day's ordered entries into in/out pairs. */
export function toPairs(entries: ClockEntry[]): ClockPair[] {
  const pairs: ClockPair[] = []
  for (let i = 0; i < entries.length; i += 2) pairs.push({ in: entries[i]!, out: entries[i + 1] })
  return pairs
}

/** The day as it would be with one more clock at the given time. */
export function withTime(entries: ClockEntry[], day: DayKey, at: number): ClockEntry[] {
  return inOrder([...entries, { id: '', day, at, createdAt: 0, updatedAt: 0 }])
}

/** Why a clock can't be put at a time by hand, or null if it can. */
export function checkEdit(
  at: number,
  others: ClockEntry[],
  now: number,
): 'future' | 'duplicate' | null {
  if (at > now) return 'future'
  if (others.some((e) => e.at === at)) return 'duplicate'
  return null
}
