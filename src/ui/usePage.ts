import { useSyncExternalStore } from 'react'

const PAGES = ['clock', 'history', 'totals', 'year', 'days-off', 'settings', 'schedule'] as const
export type Page = (typeof PAGES)[number]

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/**
 * The page named in the address, so the phone's back gesture works, and what
 * follows it: "#year/2026" is the page "year" with the detail "2026".
 */
export function usePage(): { page: Page; detail: string } {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const [name, detail = ''] = hash.slice(1).split('/')
  return { page: PAGES.find((page) => page === name) ?? 'clock', detail }
}
