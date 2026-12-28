import type { YearBalance } from '../domain/balance'
import { formatDays, formatFullDay } from '../ui/format'

interface Props {
  year: number
  thisYear: number
  balances: Map<number, YearBalance>
  sickDays: number
  onEdit: () => void
}

/** What happens to the days left at the end of the year, or null when nothing is left. */
function describeCarryOver(balance: YearBalance, thisYear: number): string | null {
  const { year, left, carriedOut, lost } = balance
  if (left === 0) return null
  const over = year < thisYear
  const date = `1 January ${year + 1}`
  if (left < 0) {
    return `${formatDays(-left)} more than you had. ${over ? 'They came' : 'They come'} off your ${year + 1} days.`
  }
  const verb = over ? 'moved' : 'will move'
  if (lost === 0) return `${formatDays(carriedOut)} ${verb} to ${year + 1}. No days lost.`
  const moved = carriedOut > 0 ? `${formatDays(carriedOut)} ${verb} to ${year + 1}. ` : ''
  return over
    ? `${moved}${formatDays(lost)} lost on ${date} because of the limit.`
    : `${moved}${formatDays(lost)} will be lost on ${date} because of the limit, unless you take them before.`
}

export function BalancePanel({ year, thisYear, balances, sickDays, onEdit }: Props) {
  const balance = balances.get(year)
  const previous = balances.get(year - 1)

  const row = (label: string, value: string) => (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
  const sick = sickDays > 0 && row('Sick leave, not deducted', formatDays(sickDays))

  if (!balance) {
    return (
      <section className="panel" aria-labelledby="balance-title">
        <h2 id="balance-title">
          {year === thisYear
            ? `How many vacation days do you have in ${year}?`
            : `No vacation balance for ${year}`}
        </h2>
        <p>
          {year === thisYear
            ? 'Enter them once and the app keeps your balance up to date.'
            : year > thisYear
              ? 'Enter it now if you’re already planning leave for that year.'
              : 'Enter it if you want its unused days to move to the next year.'}
        </p>
        {sick && <dl className="week">{sick}</dl>}
        <button type="button" className="primary" onClick={onEdit}>
          Enter {year} balance
        </button>
      </section>
    )
  }

  const { days, remaining, carriedIn, taken, planned, left } = balance
  const carryOver = describeCarryOver(balance, thisYear)
  return (
    <section className="panel" aria-labelledby="balance-title">
      <h2 id="balance-title" className="balance">
        <strong data-negative={left < 0 || undefined}>{formatDays(left)}</strong>
        {year < thisYear ? `left at the end of ${year}` : 'left'}
      </h2>
      <dl className="week">
        {remaining
          ? row(`Left on ${formatFullDay(remaining.on)}`, formatDays(remaining.days))
          : row(`Days for ${year}`, formatDays(days))}
        {carriedIn !== null && row(`Kept from ${year - 1}`, formatDays(carriedIn))}
        {row(remaining ? 'Taken since' : 'Taken', formatDays(taken))}
        {planned > 0 && row('Planned', formatDays(planned))}
        {!!previous?.lost && row(`Lost from ${year - 1}`, formatDays(previous.lost))}
        {sick}
      </dl>
      {carryOver && <p>{carryOver}</p>}
      <button type="button" onClick={onEdit}>
        Edit {year} balance
      </button>
    </section>
  )
}
