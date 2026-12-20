import { Analytics } from '@vercel/analytics/react'
import { track } from '@vercel/analytics'
import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import type { Metric } from './events'
export function start(ready: (send: (event: Metric) => void) => void) {
  function Provider() {
    useEffect(() => {
      ready((event) => track(event.name, event.props))
    }, [])
    return (
      <Analytics mode="production" beforeSend={(event) => ({ ...event, url: location.origin + '/' })} />
    )
  }
  createRoot(document.getElementById('analytics')!).render(<Provider />)
}
