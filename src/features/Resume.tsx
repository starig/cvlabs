import { linkProblem } from '../domain/resume/links'
import { useRef, useState, useEffect } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs'
import { CloudUpload } from 'lucide-react'
import { Form } from './Form'
import { empty, serialize, type ResumeDocument } from '../domain/resume'
import { parseResume } from '../domain/resume/parse'
import { useAppSelector, useAppDispatch, profile, edit, metric, text, flush, issue } from '../app/store'
export function Resume() {
  const dispatch = useAppDispatch(),
    { current, structured } = useAppSelector((state) => state.resume)
  const [pasting, setPasting] = useState(false),
    [pasted, setPasted] = useState('')
  const [draft, setDraft] = useState<ResumeDocument>(empty),
    [original, setOriginal] = useState(''),
    [error, setError] = useState(''),
    [warning, setWarning] = useState(''),
    [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    controller = useRef<AbortController | null>(null)
  const source = useRef<'pdf' | 'manual' | 'text'>('manual')
  useEffect(() => () => controller.current?.abort(), [])
  function show(value: string, mode: typeof source.current, blank: number[] = []) {
    source.current = mode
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
      show(value, 'pdf', blank)
      dispatch(metric({ id, event: { name: 'resume_pdf_imported', props: {} } }))
    } catch (error) {
      if (operation.signal.aborted) return
      const { reasons } = await import('../adapters/readPdf').catch(() => ({ reasons: null }))
      const reason =
        error instanceof Error && reasons && Object.hasOwn(reasons, error.message)
          ? (error.message as keyof typeof import('../adapters/readPdf').reasons)
          : 'other'
      setError((reasons?.[reason] ?? 'Ошибка чтения') + '. Вставьте текст или заполните форму.')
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
        {structured ? 'Заменить из PDF' : 'Выберите PDF или перетащите сюда'}
        <span>До 10 МиБ · до 10 страниц</span>
      </button>
      {busy && <button onClick={cancel}>Отменить импорт</button>}
      {error && <p role="alert">{error}</p>}
      {structured ? (
        <>
          <div className="row mb-4">
            <button onClick={() => setPasting(!pasting)}>Вставить другое резюме</button>
            <button onClick={() => show('', 'manual')}>Создать с нуля</button>
          </div>
          {pasting && (
            <>
              <textarea
                aria-label="Новый текст резюме"
                value={pasted}
                onChange={(event) => setPasted(event.target.value)}
              />
              <p>{issue(pasted)}</p>
              <button disabled={!!issue(pasted)} onClick={() => show(pasted, 'text')}>
                Разобрать текст
              </button>
            </>
          )}
          <Form doc={current} change={(doc) => dispatch(edit(doc))} />
        </>
      ) : (
        <Tabs defaultValue="text">
          <TabsList>
            <TabsTrigger value="text">Вставить текст</TabsTrigger>
            <TabsTrigger value="manual">Заполнить вручную</TabsTrigger>
          </TabsList>
          <TabsContent value="text">
            <textarea
              aria-label="Текст резюме"
              placeholder="Вставьте текст резюме…"
              value={current.raw}
              onChange={(event) => {
                dispatch(text(event.target.value))
                if ((event.nativeEvent as InputEvent).inputType === 'insertFromPaste')
                  dispatch(flush('resume'))
              }}
              onBlur={() => dispatch(flush('resume'))}
            />
            <div className="row">
              <p>{current.raw.length} / 100 000</p>
              {current.raw.trim() && (
                <button disabled={!!issue(current.raw)} onClick={() => show(current.raw, 'text')}>
                  Разобрать текст
                </button>
              )}
            </div>
          </TabsContent>
          <TabsContent value="manual">
            <button onClick={() => show('', 'manual')}>Создать профиль</button>
          </TabsContent>
        </Tabs>
      )}
      <dialog
        onClose={() => {
          setOriginal('')
          setDraft(empty)
        }}
        ref={dialog}
        className={original ? 'wide' : ''}
      >
        <h2>Проверка профиля</h2>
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
          <Form doc={draft} change={setDraft} />
        </div>
        <div className="row sticky bottom-0 bg-white py-2">
          <button onClick={() => dialog.current?.close()}>Отмена</button>
          {problem && <p>{problem}</p>}
          <button
            disabled={!!problem}
            className="primary"
            onClick={() => {
              dispatch(profile({ doc: draft, source: source.current }))
              dialog.current?.close()
              setPasting(false)
              setPasted('')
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
