import { useConfirmation } from '../components/ui/confirmation'
import { FileText, FolderOpen, Plus, Save, Trash2, FileDown } from 'lucide-react'
import { useAppSelector, useAppDispatch, profile, edit, issue, reset } from '../app/store'
import { saveDocument, removeDocument } from '../app/library'
import { empty, serialize } from '../domain/resume'
import { linkProblem } from '../domain/resume/links'
import { Form } from './Form'
import { Export } from './Export'
import { Resume } from './Resume'
import { Actions } from './Actions'
import { Report } from './Report'

function Library() {
  const ask = useConfirmation()
  const dispatch = useAppDispatch()
  const { items, status } = useAppSelector((state) => state.library)
  const { current, editingId, dirty, demo, session } = useAppSelector((state) => state.resume)
  const adapting = useAppSelector((state) => state.analysis.active && !state.analysis.selectedId)
  const active = items.find((item) => item.id === editingId)
  const canSave = current.name.trim() && !issue(serialize(current).resumeText) && !linkProblem(current)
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
  function save(copy: boolean) {
    const id = !copy && active ? active.id : crypto.randomUUID()
    const title = [current.name.trim(), current.role.trim()].filter(Boolean).join(' · ')
    let label = title
    for (let index = 2; items.some((item) => item.id !== id && item.label === label); index++)
      label = title + ' (' + index + ')'
    dispatch(saveDocument({ id, label, doc: current, demo }))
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
      <button
        className="primary w-full"
        disabled={!canSave || status === 'writing'}
        onClick={() => save(false)}
      >
        <Save />
        Сохранить резюме
      </button>
      {active && (
        <button
          className="w-full mt-2"
          disabled={!canSave || status === 'writing'}
          onClick={() => save(true)}
        >
          Сохранить как копию
        </button>
      )}
      {active && dirty && !adapting && (
        <button
          className="w-full mt-2"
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
    </section>
  )
}
export function EditorPage() {
  const dispatch = useAppDispatch()
  const current = useAppSelector((state) => state.resume.current)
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
          <Library />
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
        </section>
      </div>
    </>
  )
}
