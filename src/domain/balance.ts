import type { WorkPlan } from './dayChange'
import { costPerDay, type DayOff, workdaysOff } from './dayOff'
import type { DayKey } from './workday'

/** What the user entered about the vacation days of a year. */
export interface LeaveYear {
  year: number
  /** Vacation days the employer gives for this year. */
  days: number
  /**
   * The days that were left at the end of a date, when the user entered that
   * instead of all earlier leave. It already includes days from earlier years.
   */
  remaining?: { days: number; on: DayKey }
}

/** How many years of vacation days can be kept, from 1 January of a year on. */
export interface LeaveLimit {
  from: number
  years: number
}

export const DEFAULT_LIMIT = 2

export function limitIn(limits: LeaveLimit[], year: number): number {
  let found: LeaveLimit | undefined
  for (const limit of limits) {
    if (limit.from <= year && limit.from > (found?.from ?? -Infinity)) found = limit
  }
  return found?.years ?? DEFAULT_LIMIT
}

/** Sets the limit from a year on. Earlier years keep theirs. */
export function applyLimit(limits: LeaveLimit[], next: LeaveLimit): LeaveLimit[] {
  const kept = limits.filter((l) => l.from < next.from)
  return limitIn(kept, next.from) === next.years ? kept : [...kept, next]
}

/** Everything the vacation balance is calculated from. */
export interface LeaveData extends WorkPlan {
  daysOff: DayOff[]
  leaveYears: LeaveYear[]
  leaveLimits: LeaveLimit[]
}

export interface YearBalance extends LeaveYear {
  /** Days kept from the year before; null when that year isn't entered or doesn't matter. */
  carriedIn: number | null
  /** Taken until today. With `remaining`, only what came after its date. */
  taken: number
  /** Entered for after today. */
  planned: number
  /** What is left once the planned days are taken too. Negative when too many were taken. */
  left: number
  /** The part of `left` that moves to the next year. */
  carriedOut: number
  /** The part of `left` that goes over the limit on 1 January. */
  lost: number
}

const yearOf = (day: DayKey) => Number(day.slice(0, 4))

/** Undoes rounding errors such as 0.1 + 0.2. */
const tidy = (days: number) => Math.round(days * 100) / 100

/**
 * The balance of every year the user entered. It is never stored, so a change
 * to a past day, schedule or limit moves on through all later years.
 */
export function yearBalances(data: LeaveData, today: DayKey): Map<number, YearBalance> {
  const { daysOff, leaveYears, leaveLimits } = data
  const used = daysOff.flatMap((entry) => {
    const cost = costPerDay(entry)
    return cost ? workdaysOff(entry, daysOff, data).map((day) => ({ day, cost })) : []
  })
  const balances = new Map<number, YearBalance>()
  for (const entered of [...leaveYears].sort((a, b) => a.year - b.year)) {
    const { year, days, remaining } = entered
    const counted = used.filter(
      ({ day }) => yearOf(day) === year && (!remaining || day > remaining.on),
    )
    const sum = (list: typeof counted) => list.reduce((total, { cost }) => total + cost, 0)
    const taken = sum(counted.filter(({ day }) => day <= today))
    const planned = sum(counted) - taken
    const carriedIn = remaining ? null : (balances.get(year - 1)?.carriedOut ?? null)
    const left = tidy((remaining?.days ?? days + (carriedIn ?? 0)) - taken - planned)
    // The most the next year may hold, less the days it brings itself.
    const nextDays = leaveYears.find((y) => y.year === year + 1)?.days ?? days
    const room = (limitIn(leaveLimits, year + 1) - 1) * nextDays
    const carriedOut = tidy(Math.min(left, room))
    balances.set(year, {
      ...entered,
      carriedIn,
      taken,
      planned,
      left,
      carriedOut,
      lost: tidy(left - carriedOut),
    })
  }
  return balances
}

/** Working days of sick leave in a year. They never touch the balance. */
export function sickDaysIn(data: LeaveData, year: number): number {
  return data.daysOff
    .filter((entry) => entry.kind === 'sick')
    .flatMap((entry) => workdaysOff(entry, data.daysOff, data))
    .filter((day) => yearOf(day) === year).length
}
