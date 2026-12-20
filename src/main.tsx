import { loadLibrary } from './app/library'
import { BrowserAnalytics, permission, mode } from './adapters/analytics'
import { consent } from './app/store'
import { storage } from './adapters/storage'
import { restore, unavailable } from './app/store'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { App } from './app/App'
import { createAppStore } from './app/store'
import './style.css'
const store = createAppStore(new BrowserAnalytics())
async function start() {
  try {
    const saved = await storage.load()
    if (saved) store.dispatch(restore(saved))
  } catch {
    store.dispatch(unavailable())
  }
  try {
    store.dispatch(loadLibrary(await storage.library()))
  } catch {
    store.dispatch(unavailable())
  }
  if (mode !== 'off' && permission() === 'yes') store.dispatch(consent(true))
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </StrictMode>,
  )
}
void start()
