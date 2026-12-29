import { type CalcRule, ruleOn } from './calcRule'
import { type ClockEntry, inOrder, toPairs } from './clock'
import { plannedHoursOn, type WorkPlan } from './dayChange'
import { type DayOff, otherHalf } from './dayOff'
import type { DayHours } from './schedule'
import { type DayKey, shiftDay, timeOnWorkday, workdayOf } from './workday'

/** Everything the totals are calculated from. They are never stored. */
export interface TotalsData extends WorkPlan {
  clocks: ClockEntry[]
  daysOff: DayOff[]
  calcRules: CalcRule[]
}

/** Amounts of time in minutes. */
export interface Amounts {
  required: number
  /** What counts towards the required time. */
  attended: number
  /** Before the scheduled start and part of `attended`: IT without strict start time. */
  extraCounted: number
  // Other time that `attended` leaves out. It is only shown.
  /** Before the scheduled start. */
  extraBefore: number
  /** After the scheduled end, in the default method; the IT method counts it. */
  extraAfter: number
  /** On a day without required hours, in the default method; the IT method counts it. */
  extraDayOff: number
  // The rest splits what the default method deducts; the IT method leaves it at 0.
  late: number
  earlyLeave: number
  /** Gaps between two clocked stretches, within the scheduled hours. */
  away: number
}

export interface DayTotal extends Amounts {
  day: DayKey
  clocks: ClockEntry[]
  /** The days off that apply, a holiday before anything else. */
  daysOff: DayOff[]
  /**
   * "incomplete" has a clock without its match, so its amounts are all 0;
   * "missed" is a past working day without any clock.
   */
  state: 'counted' | 'incomplete' | 'missed'
}

export interface PeriodTotal extends Amounts {
  missedDays: number
  incompleteDays: number
}

const NONE: Amounts = {
  required: 0,
  attended: 0,
  extraCounted: 0,
  extraBefore: 0,
  extraAfter: 0,
  extraDayOff: 0,
  late: 0,
  earlyLeave: 0,
  away: 0,
}
const AMOUNTS = Object.keys(NONE) as (keyof Amounts)[]

interface Span {
  from: number
  to: number
}

const minutes = (spans: Span[]) =>
  spans.reduce((sum, { from, to }) => sum + (to - from), 0) / 60_000

/** The parts of the spans between two moments. */
const within = (spans: Span[], from: number, to: number) =>
  spans
    .map((s) => ({ from: Math.max(s.from, from), to: Math.min(s.to, to) }))
    .filter((s) => s.from < s.to)

function daysOffOn(daysOff: DayOff[], day: DayKey): DayOff[] {
  const found = daysOff.filter((d) => d.start <= day && day <= d.end)
  const holiday = found.find((d) => d.kind === 'holiday')
  return holiday ? [holiday] : found
}

/** The hours that must be worked on a day once its days off are taken out. */
function requiredHours(planned: DayHours | null, daysOff: DayOff[]): DayHours | null {
  const halves = new Set(daysOff.map((d) => (d.kind === 'half' ? d.part : 'all')))
  if (!planned || halves.has('all') || halves.size === 2) return null
  const [half] = halves
  return half && half !== 'all' ? otherHalf(planned, half) : planned
}

/** Calculates a day from complete stretches of clocked time. */
function amountsOf(
  spans: Span[],
  hours: DayHours | null,
  { method, strictStart }: Omit<CalcRule, 'from'>,
  day: DayKey,
  now?: number,
): Amounts {
  const clocked = minutes(spans)
  if (!hours) {
    return method === 'it' ? { ...NONE, attended: clocked } : { ...NONE, extraDayOff: clocked }
  }

  const start = timeOnWorkday(day, hours.start)!
  const end = timeOnWorkday(day, hours.end)!
  const required = (end - start) / 60_000
  const inside = within(spans, start, end)
  const scheduled = minutes(inside)
  const before = minutes(within(spans, -Infinity, start))
  if (method === 'it') {
    return strictStart
      ? { ...NONE, required, attended: clocked - before, extraBefore: before }
      : { ...NONE, required, attended: clocked, extraCounted: before }
  }
  const after = clocked - before - scheduled
  const amounts = { ...NONE, required, extraBefore: before, extraAfter: after }
  const first = inside[0]
  const last = inside.at(-1)
  if (!first || !last) return amounts
  const late = (first.from - start) / 60_000
  const earlyLeave = (end - last.to) / 60_000
  const away = required - scheduled - late - earlyLeave
  // Before the end of the schedule, the rest of today may still be worked.
  const left = now !== undefined && now < end ? 0 : earlyLeave
  return { ...amounts, attended: scheduled, late, earlyLeave: left, away }
}

/**
 * Calculates one day. With `now`, for today, a stretch that is still open runs
 * until then; otherwise it makes the day incomplete. All of today's required
 * time counts from the start of the day.
 */
export function dayTotal(
  data: TotalsData,
  day: DayKey,
  clocks: ClockEntry[],
  now?: number,
): DayTotal {
  const daysOff = daysOffOn(data.daysOff, day)
  const about = { day, clocks, daysOff }
  if (clocks.length % 2 === 1 && now === undefined) {
    return { ...about, ...NONE, state: 'incomplete' }
  }
  const hours = requiredHours(plannedHoursOn(data, day), daysOff)
  const spans = toPairs(clocks).map((pair) => ({
    from: pair.in.at,
    to: pair.out?.at ?? Math.max(pair.in.at, now ?? 0),
  }))
  const amounts = amountsOf(spans, hours, ruleOn(data.calcRules, day), day, now)
  const missed = now === undefined && clocks.length === 0 && amounts.required > 0
  return { ...about, ...amounts, state: missed ? 'missed' : 'counted' }
}

export function clocksByDay(clocks: ClockEntry[]): Map<DayKey, ClockEntry[]> {
  const days = new Map<DayKey, ClockEntry[]>()
  for (const entry of inOrder(clocks)) {
    const day = days.get(entry.day)
    if (day) day.push(entry)
    else days.set(entry.day, [entry])
  }
  return days
}

/** The day counting starts: the first one with a clock. */
export function firstDay(clocks: ClockEntry[]): DayKey | null {
  return clocks.reduce<DayKey | null>((min, { day }) => (min && min <= day ? min : day), null)
}

/**
 * The days that count between two dates, both included: from the first clock
 * until today, which is calculated as it stands now.
 */
export function dayTotals(
  data: TotalsData,
  from: DayKey,
  to: DayKey,
  now: number,
): DayTotal[] {
  const first = firstDay(data.clocks)
  if (!first) return []
  const today = workdayOf(now)
  const clocks = clocksByDay(data.clocks)
  const totals: DayTotal[] = []
  for (let day = from > first ? from : first; day <= to && day <= today; day = shiftDay(day, 1)) {
    totals.push(dayTotal(data, day, clocks.get(day) ?? [], day === today ? now : undefined))
  }
  return totals
}

export function sumOf(days: DayTotal[]): PeriodTotal {
  const count = (state: DayTotal['state']) => days.filter((d) => d.state === state).length
  const total = { ...NONE, missedDays: count('missed'), incompleteDays: count('incomplete') }
  for (const day of days) for (const key of AMOUNTS) total[key] += day[key]
  return total
}
