import { type CalcRule, ruleOn, sameCalculation } from '../domain/calcRule'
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

export const differenceOf = ({ attended, required }: Amounts) => attended - required

/** Rounded down, so that 100% always means that nothing is missing. */
export function formatPercent({ attended, required }: Amounts): string {
  return required === 0 ? '–' : `${Math.floor((attended * 1000) / required) / 10}%`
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

/** The extra time of the default method, by name and without what is zero. */
export function extras(amounts: Amounts): [string, number][] {
  const all: [string, number][] = [
    ['Extra before start (not in totals)', amounts.extraBefore],
    ['Extra after end (not in totals)', amounts.extraAfter],
    ['Extra on days off (not in totals)', amounts.extraDayOff],
  ]
  return all.filter(([, minutes]) => minutes > 0)
}

/** What strict start time left out, or undefined when that is nothing. */
export function describeLeftOut({ leftOut }: Amounts): string | undefined {
  return leftOut > 0 ? `${formatDuration(leftOut)} extra before start not calculated` : undefined
}

/** One line about a day, such as "7h 40m of 8h, 1h extra after end (not in totals)". */
export function describeDay(total: DayTotal): string {
  const { required, attended, daysOff, state } = total
  const parts = daysOff.map(nameOfDayOff)
  if (state === 'incomplete') parts.push('missing clock, not counted')
  else if (state === 'missed') parts.push('no clocks')
  else if (required > 0) parts.push(`${formatDuration(attended)} of ${formatDuration(required)}`)
  else if (attended > 0) parts.push(`${formatDuration(attended)} attended`)
  const leftOut = describeLeftOut(total)
  if (leftOut) parts.push(leftOut)
  for (const [label, minutes] of extras(total)) {
    parts.push(`${formatDuration(minutes)} ${label.toLowerCase()}`)
  }
  const text = parts.join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** One line about several days, such as "118h of 120h". */
export function describeSum({ required, attended }: Amounts): string {
  return `${formatDuration(attended)} of ${formatDuration(required)}`
}

export function nameOfCalculation({ method, strictStart }: Omit<CalcRule, 'from'>): string {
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
