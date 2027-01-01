import { type Calculation, type CalcRule, ruleOn, sameCalculation } from '../domain/calcRule'
import type { Amounts, DayTotal } from '../domain/totals'
import { nameOfDayOff } from '../leave/describe'
import { formatFullDay } from '../ui/format'

/** Such as "7h 40m", "40m" or "0h". */
export function formatDuration(minutes: number): string {
  const total = Math.round(Math.abs(minutes))
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (rest === 0) return `${hours}h`
  return hours === 0 ? `${rest}m` : `${hours}h ${rest}m`
}

/** Such as "+10m", "−50m" or "0h". */
export function formatDifference(minutes: number): string {
  const sign = Math.round(minutes) === 0 ? '' : minutes > 0 ? '+' : '−'
  return `${sign}${formatDuration(minutes)}`
}

/** What was calculated beyond the required time; negative when some is missing. */
export const extraCalculated = ({ calculated, required }: Amounts) => calculated - required

/** Part of the required time, rounded down, so that 100% always means that nothing is missing. */
export function formatPercent(minutes: number, required: number): string {
  return required === 0 ? '–' : `${Math.floor((minutes * 1000) / required) / 10}%`
}

/** What the default method deducts, by name and without what is zero. */
export function deductions({ late, earlyLeave, away }: Amounts): [string, number][] {
  const all: [string, number][] = [
    ['Late arrival', late],
    ['Early leave', earlyLeave],
    ['Away', away],
  ]
  return all.filter(([, minutes]) => minutes > 0)
}

export interface Extra {
  label: string
  minutes: number
  /** How much of it isn't calculated and why, when that is so. */
  note?: string
}

type ExtraKey = 'extraBefore' | 'extraAfter' | 'extraDayOff'

/** Whether a day's rule leaves this extra time out of what is calculated. */
const isLeftOut = (key: ExtraKey, { method, strictStart }: Calculation) =>
  method === 'default' || (key === 'extraBefore' && strictStart)

function extraOf(days: DayTotal[], key: ExtraKey, label: string): Extra {
  const sum = (list: DayTotal[]) => list.reduce((total, day) => total + day[key], 0)
  const minutes = sum(days)
  const leftOut = days.filter((d) => d[key] > 0 && isLeftOut(key, d.calculation))
  if (leftOut.length === 0) return { label, minutes }
  const reasons = new Set(
    leftOut.map((d) => (d.calculation.method === 'it' ? 'strict start time' : 'default method')),
  )
  const amount = sum(leftOut)
  const what = amount === minutes ? 'Not calculated' : `${formatDuration(amount)} not calculated`
  return { label, minutes, note: `${what} (${[...reasons].join(', ')})` }
}

/** The time outside the schedule of one or more days. */
export function extrasOf(days: DayTotal[]): Extra[] {
  const dayOff = extraOf(days, 'extraDayOff', 'Extra on days off')
  return [
    extraOf(days, 'extraBefore', 'Extra before'),
    extraOf(days, 'extraAfter', 'Extra after'),
    ...(dayOff.minutes > 0 ? [dayOff] : []),
  ]
}

/** Such as "8h 25m of 8h, 8h 10m calculated", or without the end when all of it is. */
export function describeSum({ required, attended, calculated }: Amounts): string {
  const text =
    required > 0
      ? `${formatDuration(attended)} of ${formatDuration(required)}`
      : `${formatDuration(attended)} attended`
  return calculated === attended ? text : `${text}, ${formatDuration(calculated)} calculated`
}

/** One line about a day. */
export function describeDay(total: DayTotal): string {
  const parts = total.daysOff.map(nameOfDayOff)
  if (total.state === 'incomplete') parts.push('missing clock, not counted')
  else if (total.state === 'missed') parts.push('no clocks')
  else if (total.required > 0 || total.attended > 0) parts.push(describeSum(total))
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function nameOfCalculation({ method, strictStart }: Calculation): string {
  if (method === 'default') return 'Default method'
  return `IT method, strict start time ${strictStart ? 'on' : 'off'}`
}

/** How a stretch of days was calculated, with the changes along the way. */
export function describeRules(rules: CalcRule[], days: DayTotal[]): string {
  const parts: string[] = []
  days.forEach(({ day }, i) => {
    const rule = ruleOn(rules, day)
    if (i === 0) parts.push(`${nameOfCalculation(rule)}.`)
    else if (!sameCalculation(rule, ruleOn(rules, days[i - 1]!.day))) {
      parts.push(`From ${formatFullDay(day)}: ${nameOfCalculation(rule)}.`)
    }
  })
  return parts.join(' ')
}
