import posthog from 'posthog-js'
import { getVisitorId } from './analytics'
import { schema, type Metric } from './events'
export function start(ready: (send: (event: Metric) => void) => void) {
  const token = import.meta.env.VITE_POSTHOG_TOKEN
  const distinct_id = getVisitorId()
  let sending: Metric | undefined
  posthog.init(token, {
    api_host: 'https://eu.i.posthog.com',
    persistence: 'memory',
    bootstrap: { distinctID: distinct_id, isIdentifiedID: false },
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
      if (!result.success) return null
      return {
        event: result.data.name,
        properties: { token, distinct_id, $process_person_profile: false, ...result.data.props },
        timestamp: payload.timestamp,
        uuid: payload.uuid,
      }
    },
  })
  ready((event) => {
    sending = event
    try {
      posthog.capture(event.name, event.props)
    } finally {
      sending = undefined
    }
  })
}
