import { applyRule, type CalcRule } from '../domain/calcRule'
import { db } from './db'

/** Changes how days are calculated from a date on. */
export async function saveCalcRule(next: CalcRule): Promise<void> {
  await db.transaction('rw', db.calcRules, async () => {
    const after = applyRule(await db.calcRules.toArray(), next)
    await db.calcRules.clear()
    await db.calcRules.bulkAdd(after)
  })
}
