import { useEffect, useState } from 'react'

/** Current time, refreshed at each new minute and whenever the app is reopened. */
export function useNow(): number {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    let timer: number
    const tick = () => {
      window.clearTimeout(timer)
      const current = Date.now()
      setNow(current)
      timer = window.setTimeout(tick, 60_000 - (current % 60_000) + 20)
    }
    // Phones pause timers while the app is in the background.
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    tick()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', tick)
    }
  }, [])

  return now
}
