import type { ClockAction } from '../domain/clock'

export const ACTION_LABEL: Record<ClockAction, string> = {
  in: 'Clock in',
  out: 'Clock out',
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

export function formatDate(ms: number): string {
  return dateFormat.format(ms)
}
