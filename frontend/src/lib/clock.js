import { useEffect, useState } from 'react'

export const clock = sec => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')

// Time since `start`. Its own hook so only the component that shows it re-renders each second.
export function useElapsed(start) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv) }, [start])
  return clock(Math.max(0, Math.floor((now - start) / 1000)))
}
