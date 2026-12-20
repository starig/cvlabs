import { z } from 'zod'
import { schema, type AnalyticsClient, type Metric } from './events'
export const consentKey = 'resume-tailor:analytics'
const visitorKey = 'resume-tailor:visitor'
const visitorId = z.uuidv4()

export function getVisitorId() {
  try {
    const stored = visitorId.safeParse(localStorage.getItem(visitorKey))
    if (stored.success) return stored.data
    const id = crypto.randomUUID()
    localStorage.setItem(visitorKey, id)
    return id
  } catch {
    // If storage is blocked, keep the ID only for this page load.
    return crypto.randomUUID()
  }
}

export function provider(env: Record<string, unknown>) {
  if (env.VITE_VERCEL_ENV !== 'production' || !env.PROD) return 'off'
  if (env.VITE_ANALYTICS_PROVIDER === 'vercel') return 'vercel'
  if (
    env.VITE_ANALYTICS_PROVIDER === 'posthog' &&
    env.VITE_POSTHOG_HOST === 'https://eu.i.posthog.com' &&
    /^phc_[a-zA-Z0-9_-]{12,}$/.test(String(env.VITE_POSTHOG_TOKEN))
  )
    return 'posthog'
  return 'off'
}
export const mode = provider({
  PROD: import.meta.env.PROD,
  VITE_ANALYTICS_PROVIDER: import.meta.env.VITE_ANALYTICS_PROVIDER,
  VITE_POSTHOG_TOKEN: import.meta.env.VITE_POSTHOG_TOKEN,
  VITE_POSTHOG_HOST: import.meta.env.VITE_POSTHOG_HOST,
  VITE_VERCEL_ENV: import.meta.env.VITE_VERCEL_ENV,
})
export function permission() {
  try {
    return localStorage.getItem(consentKey)
  } catch {
    return null
  }
}
export function remember(value: string) {
  try {
    if (value) localStorage.setItem(consentKey, value)
    else localStorage.removeItem(consentKey)
  } catch {
    return
  }
}
export interface Bridge extends Window {
  connect?: () => void
}
export class BrowserAnalytics implements AnalyticsClient {
  private frame?: HTMLIFrameElement
  private receive?: (metric: Metric) => void
  private queue: Metric[] = []
  send(event: Metric) {
    if (mode === 'off') return
    const parsed = schema.safeParse(event)
    if (!parsed.success) return
    if (this.receive) {
      this.receive(parsed.data)
      return
    }
    if (this.queue.length < 60) this.queue.push(parsed.data)
    if (this.frame) return
    // Separate browsing context keeps the SDK away from the page URL and allows teardown.
    const frame = document.createElement('iframe')
    this.frame = frame
    frame.hidden = true
    frame.referrerPolicy = 'no-referrer'
    frame.src = '/stats.html'
    frame.onload = () => {
      if (frame !== this.frame) return
      const bridge = frame.contentWindow as Bridge
      bridge.connect?.()
    }
    frame.addEventListener('ready', () => {
      if (frame !== this.frame) return
      this.receive = (frame.contentWindow as Window & { record: (metric: Metric) => void }).record
      const pending = this.queue.splice(0)
      pending.forEach((metric) => this.receive?.(metric))
    })
    document.body.append(frame)
  }
  stop() {
    this.queue = []
    this.receive = undefined
    this.frame?.remove()
    this.frame = undefined
    try {
      localStorage.removeItem(visitorKey)
    } catch {
      // Storage is unavailable.
    }
  }
}
