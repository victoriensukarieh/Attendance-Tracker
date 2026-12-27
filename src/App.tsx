import { ClockPage } from './clock/ClockPage'
import { HistoryPage } from './history/HistoryPage'
import { SchedulePage } from './schedule/SchedulePage'
import { SettingsPage } from './settings/SettingsPage'
import { type Page, usePage } from './ui/usePage'

const TABS: { page: Page; label: string }[] = [
  { page: 'clock', label: 'Clock' },
  { page: 'history', label: 'History' },
  { page: 'settings', label: 'Settings' },
]

export function App() {
  const page = usePage()
  const tab = page === 'schedule' ? 'settings' : page
  return (
    <>
      {page === 'clock' && <ClockPage />}
      {page === 'history' && <HistoryPage />}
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
