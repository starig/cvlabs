import { pdfIssues } from '../domain/resume/validation'
import { useEffect, useRef, useState } from 'react'
import { useAppSelector, useAppDispatch, language, metric } from '../app/store'
import { Download, FileSearch } from 'lucide-react'
export function Export() {
  const { current: doc, version } = useAppSelector((state) => state.resume),
    lang = useAppSelector((state) => state.preferences.language)
  const dispatch = useAppDispatch()
  const [url, setUrl] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const pages = useRef<HTMLDivElement>(null),
    preview = useRef<AbortController | null>(null),
    blobRef = useRef<Blob | null>(null)
  function closePreview() {
    preview.current?.abort()
    pages.current?.replaceChildren()
  }
  const task = useRef('')
  const file =
    [doc.name, doc.role]
      .join('_')
      .replace(/[^\p{L}\p{N}]+/gu, '_')
      .slice(0, 90)
      .replace(/^_|_$/g, '') || 'Resume'
  const problems = pdfIssues(doc)
  const valid = problems.length === 0
  useEffect(() => {
    setUrl('')
    setBusy(false)
    setError('')
    return () => {
      task.current = ''
      blobRef.current = null
      closePreview()
    }
  }, [version, lang])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  async function generate(download: boolean) {
    const id = crypto.randomUUID()
    task.current = id
    setBusy(true)
    setError('')
    let target = url
    try {
      if (!target) {
        const { renderPdf } = await import('../adapters/render')
        const blob = await renderPdf(doc, lang)
        if (task.current !== id) return
        blobRef.current = blob
        target = URL.createObjectURL(blob)
        setUrl(target)
        dispatch(metric({ id, event: { name: 'pdf_generated', props: {} } }))
      }
      if (download) {
        const anchor = document.createElement('a')
        anchor.href = target
        anchor.download = file + '.pdf'
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        dispatch(metric({ id, event: { name: 'pdf_download_started', props: {} } }))
      } else if (pages.current && blobRef.current) {
        closePreview()
        const operation = new AbortController()
        preview.current = operation
        dialog.current?.showModal()
        const { previewPages } = await import('../adapters/readPdf')
        await previewPages(blobRef.current, pages.current, operation.signal)
      }
    } catch {
      if (task.current !== id || (!download && preview.current?.signal.aborted)) return
      dialog.current?.close()
      setError('Не удалось подготовить PDF. Повторите попытку.')
      dispatch(
        metric({
          id,
          event: {
            name: 'pdf_export_failed',
            props: { reason: target && download ? 'download' : 'render' },
          },
        }),
      )
    } finally {
      if (task.current === id) setBusy(false)
    }
  }
  return (
    <div className="pdf-controls">
      <label>
        Заголовки{' '}
        <select
          value={lang}
          onChange={(event) => dispatch(language(event.target.value === 'ru' ? 'ru' : 'en'))}
        >
          <option value="en">English</option>
          <option value="ru">Русский</option>
        </select>
      </label>
      <div className="pdf-buttons">
        <button disabled={!valid || busy} onClick={() => generate(false)}>
          <FileSearch />
          Предпросмотр
        </button>
        <button className="primary" disabled={!valid || busy} onClick={() => generate(true)}>
          <Download />
          Скачать PDF
        </button>
      </div>
      {!valid && (
        <div className="validation" aria-live="polite">
          {problems.map((message) => (
            <p key={message}>{message}</p>
          ))}
        </div>
      )}
      {busy && <p role="status">Создаём PDF…</p>}
      {error && <p role="alert">{error}</p>}
      <dialog onClose={closePreview} className="wide" ref={dialog}>
        <div className="row mb-3">
          <button onClick={() => dialog.current?.close()}>Закрыть</button>
          <button disabled={busy} onClick={() => generate(true)}>
            Скачать PDF
          </button>
        </div>
        {busy && <p>Подготовка предпросмотра…</p>}
        <div className="h-[70vh] overflow-auto bg-slate-100 p-2" ref={pages} />
      </dialog>
    </div>
  )
}
