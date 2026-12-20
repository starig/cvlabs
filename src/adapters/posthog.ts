import posthog from 'posthog-js'
import { visitorKey } from './analytics'
import { schema, type Metric } from './events'
export function start(ready: (send: (event: Metric) => void) => void) {
  const token = import.meta.env.VITE_POSTHOG_TOKEN
  let previous: string | null = null
  try {
    previous = localStorage.getItem(visitorKey)
  } catch {
    previous = null
  }
  const validId = (id: string | null) => id && /^[a-f0-9-]{32,36}$/i.test(id)
  let sending: Metric | undefined
  posthog.init(token, {
    api_host: 'https://eu.i.posthog.com',
    persistence: 'memory',
    bootstrap: validId(previous) ? { distinctID: previous!, isIdentifiedID: false } : {},
    opt_out_useragent_filter: import.meta.env.MODE === 'network-test',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_heatmaps: false,
    capture_exceptions: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_conversations: true,
    disable_product_tours: true,
    disable_web_experiments: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
    disable_compression: true,
    request_batching: false,
    person_profiles: 'never',
    store_google: false,
    save_referrer: false,
    before_send: (payload) => {
      if (!payload || !sending || payload.event !== sending.name) return null
      const result = schema.safeParse(sending)
      const distinct_id = posthog.get_distinct_id()
      if (!validId(distinct_id) || !result.success) return null
      return {
        event: result.data.name,
        properties: { token, distinct_id, $process_person_profile: false, ...result.data.props },
        timestamp: payload.timestamp,
        uuid: payload.uuid,
      }
    },
  })
  const visitor = posthog.get_distinct_id()
  try {
    if (validId(visitor) && window.frameElement) localStorage.setItem(visitorKey, visitor)
  } catch {
    previous = null
  }
  ready((event) => {
    sending = event
    try {
      posthog.capture(event.name, event.props)
    } finally {
      sending = undefined
    }
  })
}
