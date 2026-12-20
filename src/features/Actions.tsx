import { useConfirmation } from '../components/ui/confirmation'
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
} from '../app/store'
import { Field } from './Form'
export function Suggestion({ proposal }: { proposal: Recommendation }) {
  const ask = useConfirmation()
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
        <label className="my-3 grid grid-cols-1 gap-2">
          <span>Компания</span>
          <select
            className="w-full min-w-0"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
          >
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
          onClick={async () => {
            if (!change || !next || next === current) return
            if (
              kind === 'skill' &&
              !(await ask({
                title: 'Добавить навык?',
                description: 'Подтвердите, что владеете навыком «' + after + '».',
                action: 'Добавить',
              }))
            )
              return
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
  const ask = useConfirmation()
  const dispatch = useAppDispatch(),
    last = useAppSelector(lastChange),
    doc = useAppSelector((state) => state.resume.current)
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      {last && (
        <button
          onClick={async () => {
            const current = readValue(doc, last)
            if (
              current !== last.after &&
              !(await ask({
                title: 'Отменить ручные изменения?',
                description:
                  'Сейчас в поле «' +
                  current +
                  '».\nВернётся значение «' +
                  (last.before || 'пустое поле') +
                  '».',
                action: 'Вернуть',
                destructive: true,
              }))
            )
              return
            dispatch(undo(apply(doc, last, true, true)))
          }}
        >
          Отменить правку
        </button>
      )}
      <button
        onClick={async () =>
          (await ask({
            title: 'Сбросить адаптацию?',
            description: 'Резюме вернётся к исходной версии. Правки по вакансии пропадут.',
            action: 'Сбросить',
            destructive: true,
          })) && dispatch(reset())
        }
      >
        Сбросить
      </button>
      <button
        onClick={async () =>
          (await ask({
            title: 'Начать новый отклик?',
            description: 'Вакансия будет очищена, а резюме вернётся к исходной версии.',
            action: 'Начать заново',
            destructive: true,
          })) && dispatch(restart())
        }
      >
        Новый отклик
      </button>
    </div>
  )
}
