import { useConfirmation } from '../components/ui/confirmation'
import { useEffect } from 'react'
import { ArrowRight, BriefcaseBusiness, FileText, ChartNoAxesColumn, Plus } from 'lucide-react'
import {
  useAppDispatch,
  useAppSelector,
  selectedDocument,
  jobText,
  flush,
  compare,
  selectForComparison,
  issue,
  profile,
  adapt,
  restart,
} from '../app/store'
import { Report } from './Report'
export function ComparisonPage({ home }: { home: () => void }) {
  const ask = useConfirmation()
  const dispatch = useAppDispatch()
  const entries = useAppSelector((state) => state.library.items)
  const selected = useAppSelector(selectedDocument)
  const { editingId, dirty } = useAppSelector((state) => state.resume)
  const { text } = useAppSelector((state) => state.vacancy)
  const { active, pending, reports } = useAppSelector((state) => state.analysis)
  const initial = entries.find((item) => item.id === editingId) ?? entries[0]
  useEffect(() => {
    if (!selected && initial) dispatch(selectForComparison(initial.id))
  }, [initial, selected, dispatch])
  const error = issue(text)
  const showing = selected && active && !error
  return (
    <>
      <h1>Сравнить с вакансией</h1>
      <p className="lead">Выберите сохранённую версию и вставьте требования работодателя.</p>
      <div className="comparison-layout">
        <section>
          <h2>
            <i>
              <FileText />
            </i>
            Резюме
          </h2>
          {entries.length ? (
            <>
              <select
                className="w-full"
                aria-label="Сохранённое резюме"
                value={selected?.id ?? ''}
                onChange={(event) => dispatch(selectForComparison(event.target.value))}
              >
                {entries.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              {dirty && editingId === selected?.id && (
                <p className="mt-2">
                  Сравнивается последняя сохранённая версия. В редакторе есть несохранённые изменения.
                </p>
              )}
            </>
          ) : (
            <>
              <p>Пока нет сохранённых резюме. Создайте и сохраните первое в редакторе.</p>
              <button className="mt-3" onClick={home}>
                <Plus />
                Создать резюме
              </button>
            </>
          )}
          <h2 className="mt-6">
            <i>
              <BriefcaseBusiness />
            </i>
            Вакансия
          </h2>
          <textarea
            aria-label="Описание вакансии"
            value={text}
            required
            aria-invalid={!!error}
            placeholder="Вставьте описание вакансии с требованиями и обязанностями…"
            onChange={(event) =>
              dispatch(
                jobText({
                  text: event.target.value,
                  method:
                    (event.nativeEvent as InputEvent).inputType === 'insertFromPaste'
                      ? 'paste'
                      : 'typed',
                }),
              )
            }
            onBlur={() => dispatch(flush('vacancy'))}
          />
          <div className="row">
            <p>{(text && error) || text.length + ' / 100 000'}</p>
            <button
              className="primary"
              disabled={!selected || !!error}
              onClick={() => dispatch(compare(crypto.randomUUID()))}
            >
              Сравнить
              <ArrowRight />
            </button>
          </div>
        </section>
        <section>
          {showing ? (
            <>
              {reports && !pending && (
                <button
                  className="mb-4"
                  onClick={async () => {
                    if (
                      dirty &&
                      !(await ask({
                        title: 'Открыть сохранённое резюме?',
                        description: 'Несохранённые изменения в редакторе пропадут.',
                        action: 'Открыть',
                        destructive: true,
                      }))
                    )
                      return
                    dispatch(
                      profile({
                        doc: selected.doc,
                        id: selected.id,
                        source: 'saved',
                        demo: selected.demo,
                      }),
                    )
                    dispatch(adapt())
                    home()
                  }}
                >
                  Адаптировать в редакторе
                  <ArrowRight />
                </button>
              )}
              <Report readOnly />
              <button
                className="mt-3"
                onClick={async () => {
                  if (
                    await ask({
                      title: 'Начать новый отклик?',
                      description:
                        'Текст вакансии и отчёт будут очищены. Черновик резюме останется без изменений.',
                      action: 'Начать заново',
                      destructive: true,
                    })
                  )
                    dispatch(restart())
                }}
              >
                Новый отклик
              </button>
            </>
          ) : (
            <div className="report-empty">
              <i>
                <ChartNoAxesColumn />
              </i>
              <h2>Покрытие требований</h2>
              <p>После сравнения здесь появятся оценка, совпадения и пропуски.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
