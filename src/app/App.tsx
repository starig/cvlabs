import { ConfirmationProvider } from '../components/ui/confirmation'
import { useEffect, useState, type MouseEvent } from 'react'
import { Files, ShieldCheck } from 'lucide-react'
import { Settings } from '../features/Settings'
import { EditorPage } from '../features/EditorPage'
import { ComparisonPage } from '../features/ComparisonPage'

const name = 'cvlabs'
function route() {
  return location.pathname.replace(/\/$/, '') === '/compare' ? '/compare' : '/'
}
export function App() {
  return (
    <ConfirmationProvider>
      <Workspace />
    </ConfirmationProvider>
  )
}
function Workspace() {
  const [path, setPath] = useState(route)
  useEffect(() => {
    const back = () => setPath(route())
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  useEffect(() => {
    document.title = name + ' · ' + (path === '/' ? 'Редактор резюме' : 'Сравнить с вакансией')
    if (window.scrollY) window.scrollTo(0, 0)
  }, [path])
  function navigate(next: string) {
    if (next !== path) history.pushState(null, '', next)
    setPath(route())
  }
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(event.currentTarget.pathname)
  }
  return (
    <>
      <header>
        <nav aria-label="Основная навигация">
          <b className="flex items-center gap-2">
            <span className="logo">
              <Files />
            </span>
            {name}
          </b>
          <div className="routes">
            <a href="/" onClick={follow} aria-current={path === '/' ? 'page' : undefined}>
              Редактор резюме
            </a>
            <a href="/compare" onClick={follow} aria-current={path === '/compare' ? 'page' : undefined}>
              Сравнить с вакансией
            </a>
          </div>
          <Settings />
        </nav>
      </header>
      <main>
        {path === '/compare' ? <ComparisonPage home={() => navigate('/')} /> : <EditorPage />}
        <footer>
          <div>
            <ShieldCheck /> Документы обрабатываются в браузере
          </div>
        </footer>
      </main>
    </>
  )
}
