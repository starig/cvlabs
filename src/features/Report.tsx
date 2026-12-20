import { Suggestion } from './Actions'
import { useState } from 'react'
import { useAppSelector, filtered, delta } from '../app/store'
const statuses = {
  missing: 'Нет совпадения',
  matched: 'Совпадает',
  related: 'Связано',
  review: 'Вручную',
}
const priorities = { required: 'Обязательно', standard: 'Обычное', preferred: 'Желательно' }
function Filter({
  label,
  options,
  value,
  set,
}: {
  label: string
  options: Record<string, string>
  value: string
  set: (value: string) => void
}) {
  return (
    <select aria-label={label} value={value} onChange={(event) => set(event.target.value)}>
      <option value="">{label}</option>
      {Object.entries(options).map(([key, name]) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </select>
  )
}
export function Report({ readOnly = false }: { readOnly?: boolean }) {
  const { reports, pending, error } = useAppSelector((state) => state.analysis)
  const version = useAppSelector((state) => state.resume.version)
  const diff = useAppSelector(delta)
  const [status, setStatus] = useState(''),
    [priority, setPriority] = useState('')
  if (error) return <p role="alert">{error}</p>
  if (!reports) return <p role="status">Анализируем документы…</p>
  const { current, base } = reports
  const proposals = new Map<string, typeof current.recommendations>()
  for (const item of current.recommendations) {
    const list = proposals.get(item.requirementId) ?? []
    list.push(item)
    proposals.set(item.requirementId, list)
  }
  return (
    <>
      <div className="score" aria-live="polite">
        <h2>Покрытие требований</h2>
        <strong>
          {current.coveragePercent === null ? 'Недостаточно данных' : current.coveragePercent + '%'}
        </strong>
        <p>
          {pending
            ? 'Оценка устарела, идёт пересчёт…'
            : !readOnly && diff !== null
              ? 'Исходно ' +
                base.coveragePercent +
                '% · Изменение ' +
                (diff > 0 ? '+' : '') +
                diff +
                ' п. п.'
              : ''}
        </p>
        <b>
          Проверено {current.evaluatedCount} · Вручную {current.reviewCount}
        </b>
        <p>
          Оценка по распознанным требованиям вакансии. Реальная система работодателя может использовать
          другие критерии
        </p>
        {current.warnings.map((message) => (
          <p key={message}>{message}</p>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 my-4">
        <Filter label="Все статусы" options={statuses} value={status} set={setStatus} />
        <Filter label="Все приоритеты" options={priorities} value={priority} set={setPriority} />
      </div>
      {filtered(reports, status, priority).map((row) => (
        <details key={row.requirement.requirementId}>
          <summary>
            {row.requirement.label} <small className={row.status}>{statuses[row.status]}</small>
            <p>
              {priorities[row.requirement.priority]} ·{' '}
              {row.possible ? row.points + ' из ' + row.possible : 'Вне расчёта'}
            </p>
          </summary>
          <b>Вакансия</b>
          {row.requirement.evidence.map((item) => (
            <blockquote key={item.start}>{item.quote}</blockquote>
          ))}
          {row.evidence.length > 0 && <b>Резюме</b>}
          {row.evidence.map((item) => (
            <blockquote key={item.start}>{item.quote}</blockquote>
          ))}
          <p>{row.reason}</p>
          {row.skillsOnly && <p>Только в навыках. Опыт в проекте не подтверждён.</p>}
          {!readOnly &&
            !pending &&
            (proposals.get(row.requirement.requirementId) ?? []).map((item) => (
              <Suggestion key={item.id + version} proposal={item} />
            ))}{' '}
        </details>
      ))}
    </>
  )
}
