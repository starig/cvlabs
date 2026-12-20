import { serialize } from '../domain/resume'
import { Settings } from '../features/Settings'
import { Export } from '../features/Export'
import { Actions } from '../features/Actions'
import { Resume } from '../features/Resume'
import { useState } from 'react'
import { Files, FileText, BriefcaseBusiness, ArrowRight, ShieldCheck, BookOpen } from 'lucide-react'
import { useAppDispatch, useAppSelector, compare, example, ready, jobText, flush } from './store'
import { Report } from '../features/Report'
const name = 'cvlabs'
export function App() {
  const dispatch = useAppDispatch(),
    resume = useAppSelector((state) => state.resume.current),
    job = useAppSelector((state) => state.vacancy.text),
    active = useAppSelector((state) => state.analysis.active)
  const errors = useAppSelector(ready),
    disabled = !!(errors.resume || errors.vacancy)
  const [panel, setPanel] = useState('Анализ')
  const { structured, session } = useAppSelector((state) => state.resume)
  const showing = active && !disabled
  function load() {
    if ((serialize(resume).resumeText || job) && !confirm('Заменить данные примером?')) return
    dispatch(example())
  }
  return (
    <>
      <header>
        <nav>
          <b className="flex items-center gap-2">
            <span className="logo">
              <Files />
            </span>
            {name}
          </b>
          <button onClick={load}>
            <BookOpen />
            Открыть пример
          </button>
          <Settings />
        </nav>
      </header>
      <main>
        <h1>{showing ? 'Адаптация резюме' : 'Сравнение с вакансией'}</h1>
        <p className="lead">
          {showing
            ? 'Проверьте совпадения и уточните формулировки.'
            : 'Добавьте резюме и описание вакансии, чтобы увидеть совпадения и пробелы.'}
        </p>
        {structured && (
          <>
            <Actions />
            <Export />
          </>
        )}
        {showing && (
          <div className="mobile">
            {['Резюме', 'Анализ'].map((label) => (
              <button key={label} aria-pressed={panel === label} onClick={() => setPanel(label)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="grid gap-5 md:grid-cols-2 items-start">
          <section className={showing && panel !== 'Резюме' ? 'hide' : ''}>
            <h2>
              <i>
                <FileText />
              </i>
              Резюме
            </h2>
            <Resume key={session} />
            {errors.resume && (resume.raw || active) && <p>{errors.resume}</p>}
          </section>
          <section className={showing && panel !== 'Анализ' ? 'hide' : ''}>
            {showing && <Report />}
            <details open={!showing} key={String(showing)} className="vacancy">
              <summary>
                <span className="heading">
                  <i>
                    <BriefcaseBusiness />
                  </i>
                  {showing ? 'Исходная вакансия' : 'Вакансия'}
                </span>
              </summary>
              <textarea
                aria-label="Описание вакансии"
                value={job}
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
              <p>{(job && errors.vacancy) || job.length + ' / 100 000'}</p>
            </details>
          </section>
        </div>
        <footer>
          <div>
            <ShieldCheck /> Документы обрабатываются в браузере
          </div>
          <div>
            {disabled && <p>Заполните оба поля корректно</p>}
            <button
              className="primary"
              disabled={disabled}
              onClick={() => {
                dispatch(compare(crypto.randomUUID()))
                setPanel('Анализ')
                window.scrollTo(0, 0)
              }}
            >
              Сравнить
              <ArrowRight />
            </button>
          </div>
        </footer>
      </main>
    </>
  )
}
