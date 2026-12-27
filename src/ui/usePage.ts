import { useSyncExternalStore } from 'react'

export type Page = 'clock' | 'history'

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** The page named in the address, so the phone's back gesture works. */
export function usePage(): Page {
  return useSyncExternalStore(subscribe, () =>
    window.location.hash === '#history' ? 'history' : 'clock',
  )
}
