import { mode, type Bridge } from './analytics'
import { schema, type Metric } from './events'
const bridge = window as Bridge & { record?: (event: Metric) => void }
function ready(send: (metric: Metric) => void) {
  bridge.record = (event) => {
    const result = schema.safeParse(event)
    if (result.success)
      try {
        send(result.data)
      } catch {
        return
      }
  }
  window.frameElement?.dispatchEvent(new Event('ready'))
}
bridge.connect = () => {
  if (!window.frameElement || bridge.record) return
  if (mode === 'vercel') void import('./vercel').then((module) => module.start(ready)).catch(() => {})
  if (mode === 'posthog') void import('./posthog').then((module) => module.start(ready)).catch(() => {})
}
