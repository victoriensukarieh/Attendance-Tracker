import { ClockPage } from './clock/ClockPage'
import { HistoryPage } from './history/HistoryPage'
import { SettingsPage } from './settings/SettingsPage'
import { type Page, usePage } from './ui/usePage'

const TABS: { page: Page; label: string }[] = [
  { page: 'clock', label: 'Clock' },
  { page: 'history', label: 'History' },
  { page: 'settings', label: 'Settings' },
]

export function App() {
  const page = usePage()
  return (
    <>
      {page === 'clock' && <ClockPage />}
      {page === 'history' && <HistoryPage />}
      {page === 'settings' && <SettingsPage />}
      <nav className="tabs" aria-label="Pages">
        {TABS.map((tab) => (
          <a
            key={tab.page}
            href={`#${tab.page}`}
            aria-current={tab.page === page ? 'page' : undefined}
          >
            {tab.label}
          </a>
        ))}
      </nav>
    </>
  )
}
