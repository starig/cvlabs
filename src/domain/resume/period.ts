import type { Job, ResumeDocument } from '.'

// YYYY or YYYY-MM. A missing month is meaningful for year-only resumes.
export type Period = { start: string; end: string; current: boolean }
export const blankPeriod: Period = { start: '', end: '', current: false }
export const months =
  'Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь'.split(' ')
const english = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

function parseMonth(value: string) {
  const match = /^(?:(\p{L}+|\d{1,2})[./]?\s*)?((?:19|20)\d{2})(?:\s*г\.?)?$/iu.exec(value)
  if (!match) return
  const [, prefix, year] = match
  if (!prefix) return year
  if (/^\p{L}{1,2}$/u.test(prefix)) return
  const key = prefix.toLowerCase().slice(0, 3).replace('мая', 'май')
  const month = /^\d+$/.test(prefix)
    ? Number(prefix)
    : months.findIndex(
        (name, i) => name.toLowerCase().startsWith(key) || english[i].toLowerCase() === key,
      ) + 1
  if (month >= 1 && month <= 12) return year + '-' + String(month).padStart(2, '0')
}

export function readPeriod(raw: string): Period | undefined {
  if (!raw.trim()) return blankPeriod
  const range = /^(.*?\d{4}(?:\s*г\.?)?)\s*(?:[-–—−]|to|по)\s*(.+)$/iu.exec(
    raw.trim().replace(/\s+/g, ' '),
  )
  if (!range) return
  const start = parseMonth(range[1])
  if (!start) return
  if (
    /^(?:present|current|now|today|(?:по )?настоящее время|н\.\s?в\.?|сейчас|сегодня|наст\.\s?время)$/iu.test(
      range[2],
    )
  )
    return { start, end: '', current: true }
  const end = parseMonth(range[2])
  if (end) return { start, end, current: false }
}

export function monthLabel(value: string, lang: 'ru' | 'en' = 'ru') {
  const [year, month] = value.split('-')
  if (!month) return year
  return (lang === 'ru' ? months : english)[Number(month) - 1] + ' ' + year
}

export function jobDates(job: Job, lang: 'ru' | 'en' = 'ru') {
  if (!job.period) return job.dates
  const { start, end, current } = job.period
  return [
    monthLabel(start, lang),
    current ? (lang === 'ru' ? 'настоящее время' : 'Present') : monthLabel(end, lang),
  ]
    .filter(Boolean)
    .join(' — ')
}

export function periodError({ start, end, current }: Period) {
  if (!start && (end || current)) return 'Выберите дату начала работы.'
  if (start && !current && !end) return 'Выберите дату окончания или отметьте «Работаю сейчас».'
  if (!current && end && start > (end.length === 4 ? end + '-12' : end))
    return 'Дата окончания не может быть раньше даты начала.'
  return ''
}

export function datesProblem(doc: ResumeDocument) {
  for (const [index, job] of doc.jobs.entries()) {
    if (!job.period) continue
    const error = periodError(job.period)
    if (error) return 'Место работы ' + (index + 1) + '. ' + error
  }
  return ''
}
