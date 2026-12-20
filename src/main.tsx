import { loadLibrary } from './app/library'
import { BrowserAnalytics, permission, mode } from './adapters/analytics'
import { analyticsEnabled } from './app/store'
import { storage } from './adapters/storage'
import { restore, restoreAutosave, unavailable } from './app/store'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { App } from './app/App'
import { createAppStore } from './app/store'
import './style.css'
const store = createAppStore(new BrowserAnalytics())
async function start() {
  try {
    const { enabled, draft } = await storage.load()
    store.dispatch(restoreAutosave(enabled))
    if (draft) store.dispatch(restore(draft))
  } catch {
    store.dispatch(unavailable())
  }
  try {
    store.dispatch(loadLibrary(await storage.library()))
  } catch {
    store.dispatch(unavailable())
  }
  if (mode === 'posthog' || (mode === 'vercel' && permission() === 'yes'))
    store.dispatch(analyticsEnabled(true))
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </StrictMode>,
  )
}
void start()
