import { FIRST_SCHEDULE } from '../domain/schedule'
import type { TotalsData } from '../domain/totals'
import { savedData } from './backup'

/** Everything the totals are calculated from. */
export async function totalsData(): Promise<TotalsData> {
  const saved = await savedData()
  return { ...saved, schedules: [FIRST_SCHEDULE, ...saved.schedules] }
}
