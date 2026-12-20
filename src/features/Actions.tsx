import { useState } from 'react'
import { apply, readValue, makeChange } from '../domain/resume/changes'
import type { Recommendation } from '../domain/analysis'
import {
  useAppSelector,
  useAppDispatch,
  changed,
  reject,
  lastChange,
  undo,
  reset,
  restart,
  saveBase,
} from '../app/store'
import { Field } from './Form'
export function Suggestion({ proposal }: { proposal: Recommendation }) {
  const dispatch = useAppDispatch()
  const { current, version } = useAppSelector((state) => state.resume)
  const hidden = useAppSelector((state) => state.editor.rejected.includes(proposal.id))
  const [after, setAfter] = useState(proposal.after),
    [editing, setEditing] = useState(
      proposal.confirmation === 'edit' ||
        (proposal.after === proposal.before && proposal.kind === 'skill'),
    )
  const [company, setCompany] = useState('')
  const { kind, id, before } = proposal
  if (hidden || kind === 'review') return null
  const change = makeChange(current, proposal, version, after, company)
  const next = change && apply(current, change)
  const reorder = kind === 'reorder'
  return (
    <div className="proposal">
      <b>{proposal.reason}</b>
      {proposal.target === 'jobs' && (
        <label>
          Компания
          <select value={company} onChange={(event) => setCompany(event.target.value)}>
            <option value="">Выберите место работы</option>
            {current.jobs.map((job, index) => (
              <option key={job.id} value={job.id}>
                {job.company || 'Место работы ' + (index + 1)}
              </option>
            ))}
          </select>
          {!current.jobs.length && <p>Сначала добавьте место работы в резюме.</p>}
        </label>
      )}
      {before && <blockquote>Было · {before}</blockquote>}
      {editing ? (
        <Field
          long
          label={proposal.target === 'jobs' ? 'Что вы сделали?' : 'Стало'}
          value={after}
          onChange={setAfter}
        />
      ) : (
        <blockquote>
          Стало · {reorder ? 'Первым в проекте — ' : ''}
          {after}
        </blockquote>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          className="primary"
          disabled={!change || !next || next === current}
          onClick={() => {
            if (!change || !next || next === current) return
            if (kind === 'skill' && !confirm('Подтверждаете, что владеете навыком? ' + after)) return
            dispatch(changed({ doc: next, change }))
          }}
        >
          Применить
        </button>
        {!reorder && !editing && <button onClick={() => setEditing(true)}>Изменить</button>}
        <button onClick={() => dispatch(reject({ id, kind }))}>Отклонить</button>
      </div>
    </div>
  )
}
export function Actions() {
  const dispatch = useAppDispatch(),
    last = useAppSelector(lastChange),
    doc = useAppSelector((state) => state.resume.current)
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      {last && (
        <button
          onClick={() => {
            const current = readValue(doc, last)
            if (
              current !== last.after &&
              !confirm(
                'Поле изменено вручную. Сейчас: ' +
                  current +
                  '\nВернуть: ' +
                  (last.before || 'пустое поле') +
                  '? Отмена сохранит текущую версию.',
              )
            )
              return
            dispatch(undo(apply(doc, last, true, true)))
          }}
        >
          Отменить правку
        </button>
      )}
      <button
        onClick={() => confirm('Вернуть исходный профиль и сбросить адаптацию?') && dispatch(reset())}
      >
        Сбросить
      </button>
      <button
        onClick={() => confirm('Заменить базовый профиль текущей версией?') && dispatch(saveBase())}
      >
        Сохранить в профиль
      </button>
      <button
        onClick={() => confirm('Очистить вакансию и начать с базового профиля?') && dispatch(restart())}
      >
        Новый отклик
      </button>
    </div>
  )
}
