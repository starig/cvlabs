import { useConfirmation } from '../components/ui/confirmation'
import { FileText, FolderOpen, Plus, Save, Trash2, FileDown } from 'lucide-react'
import { useAppSelector, useAppDispatch, profile, edit, issue, reset } from '../app/store'
import { saveDocument, removeDocument } from '../app/library'
import { empty, serialize } from '../domain/resume'
import { datesProblem } from '../domain/resume/period'
import { linkProblem } from '../domain/resume/links'
import { Form } from './Form'
import { Export } from './Export'
import { Resume } from './Resume'
import { Actions } from './Actions'
import { Report } from './Report'

function Library({ saveButton }: { saveButton?: React.ReactNode }) {
  const ask = useConfirmation()
  const dispatch = useAppDispatch()
  const items = useAppSelector((state) => state.library.items)
  const { editingId, dirty, session } = useAppSelector((state) => state.resume)
  const active = items.find((item) => item.id === editingId)
  async function open(id: string) {
    if (
      dirty &&
      !(await ask({
        title: 'Заменить черновик?',
        description: 'Несохранённые изменения пропадут. Сохранённые резюме останутся в библиотеке.',
        action: 'Заменить',
        destructive: true,
      }))
    )
      return
    const entry = items.find((item) => item.id === id)
    dispatch(
      profile(
        entry
          ? { source: 'saved', doc: entry.doc, id: entry.id, demo: entry.demo }
          : { source: 'manual', doc: empty },
      ),
    )
    if (!entry) document.querySelector<HTMLInputElement>('.profile-panel input[required]')?.focus()
  }
  return (
    <section className="library">
      <h2>
        <i>
          <FolderOpen />
        </i>
        Мои резюме
      </h2>
      {items.length > 0 && (
        <div className="flex gap-2 mb-3">
          <select
            aria-label="Открыть резюме"
            className="min-w-0 flex-1"
            value={active?.id ?? ''}
            onChange={(event) => open(event.target.value)}
          >
            <option disabled value="">
              Новый черновик
            </option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
          {active && (
            <button
              aria-label="Удалить сохранённое резюме"
              onClick={async () => {
                if (
                  await ask({
                    title: 'Удалить резюме?',
                    description:
                      '«' +
                      active.label +
                      '» исчезнет из сохранённых резюме. В редакторе останется копия.',
                    action: 'Удалить',
                    destructive: true,
                  })
                )
                  dispatch(removeDocument(active.id))
              }}
            >
              <Trash2 />
            </button>
          )}
        </div>
      )}
      <button className="w-full mb-3" onClick={() => open('')}>
        <Plus />
        Создать с нуля
      </button>
      <Resume key={session} />
      {saveButton}
    </section>
  )
}
function useResumeSave() {
  const dispatch = useAppDispatch()
  const { items, status } = useAppSelector((state) => state.library)
  const { current, editingId, dirty, demo } = useAppSelector((state) => state.resume)
  const active = items.find((item) => item.id === editingId)
  const canSave =
    current.name.trim() &&
    !issue(serialize(current).resumeText) &&
    !linkProblem(current) &&
    !datesProblem(current)
  function save(copy: boolean) {
    const id = !copy && active ? active.id : crypto.randomUUID()
    const title = [current.name.trim(), current.role.trim()].filter(Boolean).join(' · ')
    let label = title
    for (let index = 2; items.some((item) => item.id !== id && item.label === label); index++)
      label = title + ' (' + index + ')'
    dispatch(saveDocument({ id, label, doc: current, demo }))
  }
  const saveButton = (
    <button
      className="primary w-full sm:w-auto"
      disabled={!canSave || status === 'writing'}
      onClick={() => save(false)}
    >
      <Save />
      Сохранить резюме
    </button>
  )
  return { saveButton, save, canSave, status, active, dirty }
}
function SaveActions({
  saveButton,
  save,
  canSave,
  status,
  active,
  dirty,
}: ReturnType<typeof useResumeSave>) {
  const ask = useConfirmation()
  const dispatch = useAppDispatch()
  const adapting = useAppSelector((state) => state.analysis.active && !state.analysis.selectedId)
  return (
    <div className="mt-6 border-t border-slate-200 pt-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-start">
        {saveButton}
        {active && (
          <button disabled={!canSave || status === 'writing'} onClick={() => save(true)}>
            Сохранить как копию
          </button>
        )}
        {active && dirty && !adapting && (
          <button
            onClick={async () =>
              (await ask({
                title: 'Вернуть сохранённую версию?',
                description: 'Все правки после последнего сохранения пропадут.',
                action: 'Вернуть',
                destructive: true,
              })) && dispatch(reset())
            }
          >
            Сбросить
          </button>
        )}
      </div>
      <p className="mt-2" role="status">
        {status === 'memory'
          ? 'Нет доступа к хранилищу. Изменения доступны только в этой вкладке.'
          : status === 'writing'
            ? 'Сохраняем…'
            : active && !dirty
              ? 'Резюме сохранено в этом браузере.'
              : dirty
                ? 'Есть несохранённые изменения. После сохранения резюме будет доступно в этом браузере.'
                : 'Сохранённые резюме доступны в этом браузере для сравнения с вакансиями.'}
      </p>
    </div>
  )
}
export function EditorPage() {
  const dispatch = useAppDispatch()
  const current = useAppSelector((state) => state.resume.current)
  const saving = useResumeSave()
  const { active, selectedId } = useAppSelector((state) => state.analysis)
  return (
    <>
      <h1>Редактор резюме</h1>
      <p className="lead">
        Загрузите PDF или заполните форму. Сохраните резюме, чтобы сравнить его с вакансией.
      </p>
      <div className="editor-layout">
        <aside>
          {active && !selectedId && (
            <section>
              <Actions />
              <Report />
            </section>
          )}
          <Library
            saveButton={
              current.importedFromPdf && (
                <div className="grid">
                  {saving.saveButton}
                  {saving.status === 'memory' ? (
                    <p className="mt-2">Изменения доступны только в этой вкладке.</p>
                  ) : (
                    saving.active &&
                    !saving.dirty &&
                    saving.status !== 'writing' && <p className="mt-2">Сохранено</p>
                  )}
                </div>
              )
            }
          />
          <section>
            <h2>
              <i>
                <FileDown />
              </i>
              Экспорт PDF
            </h2>
            <Export />
          </section>
        </aside>
        <section className="profile-panel">
          <h2>
            <i>
              <FileText />
            </i>
            Профиль
          </h2>
          <Form doc={current} change={(doc) => dispatch(edit(doc))} />
          <SaveActions {...saving} />
        </section>
      </div>
    </>
  )
}
