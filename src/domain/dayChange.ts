import { type DayHours, hoursOn, type Schedule } from './schedule'
import type { DayKey } from './workday'

/** Different working hours for one day only, such as an early leave the employer allowed. */
export interface DayChange {
  day: DayKey
  hours: DayHours
  /** What it was for; may be empty. */
  description: string
}

/** Everything that decides the working hours of a day, before days off. */
export interface WorkPlan {
  schedules: Schedule[]
  dayChanges: DayChange[]
}

/**
 * The scheduled hours of a day, or null when it isn't a working day. A change
 * to a single day takes the place of whichever schedule applies around it.
 */
export function plannedHoursOn({ schedules, dayChanges }: WorkPlan, day: DayKey): DayHours | null {
  return dayChanges.find((c) => c.day === day)?.hours ?? hoursOn(schedules, day)
}
