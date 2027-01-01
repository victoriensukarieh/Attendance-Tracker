import type { DayKey } from './workday'

/**
 * How attended time is counted. "it" is flexible: arriving late is made up by
 * staying later. "default" counts only the time within the scheduled hours.
 */
export type CalcMethod = 'it' | 'default'

/** How days are calculated, from a date until the next rule starts. */
export interface CalcRule {
  from: DayKey
  method: CalcMethod
  /**
   * Whether time before the scheduled start is left out. Always false for the
   * default method, which leaves it out anyway.
   */
  strictStart: boolean
}

export type Calculation = Omit<CalcRule, 'from'>

/** In effect before the first rule. */
export const FIRST_CALCULATION: Calculation = { method: 'it', strictStart: true }

export function ruleOn(rules: CalcRule[], day: DayKey): Calculation {
  let found: CalcRule | undefined
  for (const rule of rules) {
    if (rule.from <= day && rule.from > (found?.from ?? '')) found = rule
  }
  return found ?? FIRST_CALCULATION
}

export function sameCalculation(a: Calculation, b: Calculation): boolean {
  return a.method === b.method && a.strictStart === b.strictStart
}

/** Sets the calculation from a date on. Earlier days keep theirs. */
export function applyRule(rules: CalcRule[], next: CalcRule): CalcRule[] {
  const kept = rules.filter((r) => r.from < next.from)
  return sameCalculation(ruleOn(kept, next.from), next) ? kept : [...kept, next]
}
