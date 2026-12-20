import { useConfirmation } from '../components/ui/confirmation'
import { linkProblem } from '../domain/resume/links'
import { useRef, useState, useEffect } from 'react'
import { CloudUpload } from 'lucide-react'
import { Form } from './Form'
import { empty, serialize, type ResumeDocument } from '../domain/resume'
import { parseResume } from '../domain/resume/parse'
import { useAppSelector, useAppDispatch, profile, metric, issue } from '../app/store'
export function Resume() {
  const ask = useConfirmation()
  const dispatch = useAppDispatch()
  const dirty = useAppSelector((state) => state.resume.dirty)
  const [draft, setDraft] = useState<ResumeDocument>(empty),
    [original, setOriginal] = useState(''),
    [error, setError] = useState(''),
    [warning, setWarning] = useState(''),
    [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  function show(value: string, blank: number[] = []) {
    setOriginal(value)
    setWarning(blank.length ? 'Нет текста на страницах ' + blank.join(', ') : '')
    setDraft(parseResume(value))
    dialog.current?.showModal()
  }
  function cancel() {
    controller.current?.abort()
    setBusy(false)
  }
  async function read(input?: File) {
    if (!input) return
    cancel()
    const operation = new AbortController(),
      id = crypto.randomUUID()
    controller.current = operation
    setError('')
    setBusy(true)
    dispatch(metric({ id, event: { name: 'resume_pdf_selected', props: {} } }))
    try {
      const { readPdf } = await import('../adapters/readPdf')
      const { value, blank } = await readPdf(input, operation.signal)
      if (operation.signal.aborted) return
      show(value, blank)
      dispatch(metric({ id, event: { name: 'resume_pdf_imported', props: {} } }))
    } catch (error) {
      if (operation.signal.aborted) return
      const { reasons } = await import('../adapters/readPdf').catch(() => ({ reasons: null }))
      const reason =
        error instanceof Error && reasons && Object.hasOwn(reasons, error.message)
          ? (error.message as keyof typeof import('../adapters/readPdf').reasons)
          : 'other'
      setError((reasons?.[reason] ?? 'Ошибка чтения') + '. Выберите другой файл или заполните форму.')
      dispatch(metric({ id, event: { name: 'resume_import_failed', props: { reason } } }))
    } finally {
      if (!operation.signal.aborted) setBusy(false)
    }
  }
  const problem = linkProblem(draft) || issue(serialize(draft).resumeText)
  return (
    <>
      <input
        type="file"
        accept="application/pdf,.pdf"
        hidden
        ref={file}
        onChange={(event) => {
          void read(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <button
        className="drop"
        onClick={() => file.current?.click()}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          void read(event.dataTransfer.files[0])
        }}
      >
        <CloudUpload />
        Загрузить PDF
        <span>
          Перетащите файл или нажмите для выбора
          <br />
          До 10 МиБ · до 10 страниц
        </span>
      </button>
      {busy && <button onClick={cancel}>Отменить импорт</button>}
      {error && <p role="alert">{error}</p>}
      <dialog
        onClose={() => {
          setOriginal('')
          setDraft(empty)
        }}
        ref={dialog}
        className="wide review"
        aria-labelledby="review-title"
      >
        <div className="review-content">
          <h2 id="review-title">Проверка профиля</h2>
          {original && (
            <p>Сложная вёрстка может нарушить порядок строк. Сверьте поля и неразобранный текст.</p>
          )}
          <b>{warning}</b>
          <div className={original ? 'grid gap-4 md:grid-cols-2 items-start' : ''}>
            {original && (
              <pre className="whitespace-pre-wrap md:sticky top-0 max-h-[60vh] overflow-auto text-sm">
                {original}
              </pre>
            )}
            {original && <Form doc={draft} change={setDraft} />}
          </div>
        </div>
        <div className="review-actions">
          <button onClick={() => dialog.current?.close()}>Отмена</button>
          {problem && <p>{problem}</p>}
          <button
            disabled={!!problem}
            className="primary"
            onClick={async () => {
              if (
                dirty &&
                !(await ask({
                  title: 'Заменить черновик?',
                  description: 'Данные из PDF заменят несохранённые изменения в редакторе.',
                  action: 'Заменить',
                  destructive: true,
                }))
              )
                return
              dispatch(profile({ doc: draft, source: 'pdf' }))
              dialog.current?.close()
              setError('')
            }}
          >
            Подтвердить профиль
          </button>
        </div>
      </dialog>
    </>
  )
}
