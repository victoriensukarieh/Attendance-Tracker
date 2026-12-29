import { ClockPage } from './clock/ClockPage'
import { HistoryPage } from './history/HistoryPage'
import { DaysOffPage } from './leave/DaysOffPage'
import { SchedulePage } from './schedule/SchedulePage'
import { SettingsPage } from './settings/SettingsPage'
import { TotalsPage } from './totals/TotalsPage'
import { YearPage } from './totals/YearPage'
import { type Page, usePage } from './ui/usePage'

const TABS: { page: Page; label: string }[] = [
  { page: 'clock', label: 'Clock' },
  { page: 'history', label: 'History' },
  { page: 'totals', label: 'Totals' },
  { page: 'days-off', label: 'Days off' },
  { page: 'settings', label: 'Settings' },
]

export function App() {
  const { page, detail } = usePage()
  const tab = page === 'schedule' ? 'settings' : page === 'year' ? 'totals' : page
  return (
    <>
      {page === 'clock' && <ClockPage />}
      {page === 'history' && <HistoryPage />}
      {page === 'totals' && <TotalsPage key={detail} initialMonth={detail} />}
      {page === 'year' && <YearPage key={detail} initialYear={detail} />}
      {page === 'days-off' && <DaysOffPage />}
      {page === 'settings' && <SettingsPage />}
      {page === 'schedule' && <SchedulePage />}
      <nav className="tabs" aria-label="Pages">
        {TABS.map(({ page: target, label }) => (
          <a
            key={target}
            href={`#${target}`}
            aria-current={target === tab ? 'page' : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
    </>
  )
}
