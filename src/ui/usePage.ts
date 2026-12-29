import { useSyncExternalStore } from 'react'

const PAGES = ['clock', 'history', 'totals', 'days-off', 'settings', 'schedule'] as const
export type Page = (typeof PAGES)[number]

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** The page named in the address, so the phone's back gesture works. */
export function usePage(): Page {
  return useSyncExternalStore(
    subscribe,
    () => PAGES.find((page) => window.location.hash === `#${page}`) ?? 'clock',
  )
}
