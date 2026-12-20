import { useId, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { Job } from '../domain/resume'
import {
  blankPeriod,
  monthLabel,
  months,
  periodError,
  readPeriod,
  type Period,
} from '../domain/resume/period'

type Side = 'start' | 'end'
const labels = { start: 'Дата начала', end: 'Дата окончания' }

export function JobDates({ job, onChange }: { job: Job; onChange: (value: Period) => void }) {
  const id = useId()
  const [open, setOpen] = useState<Side | null>(null)
  const [year, setYear] = useState(new Date().getFullYear())
  const trigger = useRef<HTMLButtonElement | null>(null)
  const parsed = job.period ?? readPeriod(job.dates)
  const period = parsed ?? blankPeriod
  const lastYear = Math.max(year, new Date().getFullYear() + 1)
  const error = job.period && periodError(period)
  function close() {
    setOpen(null)
    trigger.current?.focus()
  }
  function choose(value: string) {
    if (!open) return
    onChange({ ...period, [open]: value })
    close()
  }
  function picker(side: Side) {
    const value = period[side]
    const invalid = !!error && (side === 'start' ? !period.start : !!period.start)
    return (
      <div className="grid min-w-0 gap-1">
        <span className="text-sm font-medium" id={id + side}>
          {labels[side]}
        </span>
        <button
          type="button"
          className="justify-between! gap-2 px-3! py-3! font-normal! aria-expanded:ring-2 aria-expanded:ring-violet-500"
          aria-labelledby={id + side + ' ' + id + side + '-value'}
          aria-expanded={open === side}
          aria-controls={open === side ? id : undefined}
          aria-invalid={invalid}
          aria-describedby={invalid ? id + '-error' : undefined}
          data-empty={!value}
          onClick={(event) => {
            if (open === side) return close()
            trigger.current = event.currentTarget
            setYear(
              Number((value || period.start || period.end).slice(0, 4)) || new Date().getFullYear(),
            )
            setOpen(side)
          }}
        >
          <span id={id + side + '-value'}>{monthLabel(value) || 'Месяц и год'}</span>
          <CalendarDays className="size-4 shrink-0 text-violet-700" aria-hidden="true" />
        </button>
      </div>
    )
  }
  return (
    <div
      className="my-2 grid min-w-0 gap-2"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          close()
        }
      }}
    >
      {!parsed && <p>Исходный период «{job.dates}» сохранится, пока вы не выберете новые даты.</p>}
      <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))]">
        {picker('start')}
        {!period.current && picker('end')}
      </div>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={labels[open]}
          className="rounded-xl border border-slate-200 bg-slate-50 p-3"
        >
          <div className="mb-2 text-sm font-semibold text-violet-800">{labels[open]}</div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <select aria-label="Год" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {Array.from({ length: lastYear - 1899 }, (_, i) => lastYear - i).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <button type="button" onClick={() => choose(String(year))}>
              Только год
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {months.map((name, index) => {
              const value = year + '-' + String(index + 1).padStart(2, '0')
              return (
                <button
                  type="button"
                  key={name}
                  aria-label={name}
                  aria-pressed={period[open] === value}
                  onClick={() => choose(value)}
                >
                  {name.slice(0, 3)}
                </button>
              )
            })}
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-1">
            <button type="button" disabled={!period[open]} onClick={() => choose('')}>
              Очистить
            </button>
            <button type="button" onClick={close}>
              Закрыть
            </button>
          </div>
        </div>
      )}
      <label className="flex! items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          className="size-4! accent-violet-700"
          checked={period.current}
          onChange={(event) => {
            setOpen(null)
            onChange({ ...period, current: event.target.checked, end: '' })
          }}
        />
        Работаю сейчас
      </label>
      {error && (
        <p id={id + '-error'} className="text-red-700!" aria-live="polite">
          {error}
        </p>
      )}
    </div>
  )
}
