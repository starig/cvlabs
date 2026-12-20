import { it, expect } from 'vitest'
import { jobDates, readPeriod, periodError } from '../src/domain/resume/period'
import { empty, serialize } from '../src/domain/resume'
import { saved } from '../src/adapters/storage'
it.each([
  ['2020–2022', '2020', '2022'],
  ['October 2022 to May 2024', '2022-10', '2024-05'],
  ['06.2020 — 12.2022', '2020-06', '2022-12'],
  ['Май 2021 — настоящее время', '2021-05', ''],
  ['янв. 2020 г. по н. в.', '2020-01', ''],
  ['Jan 2023 - Present', '2023-01', ''],
])('читает период %s', (raw, start, end) => {
  expect(readPeriod(raw)).toEqual({ start, end, current: !end })
})
const job = { id: '1', company: 'Lab', companyUrl: '', position: '', dates: 'Осень 2018', bullets: [] }
it('сохраняет исходный текст до выбора периода', () => {
  expect(readPeriod(job.dates)).toBeUndefined()
  expect(jobDates(job)).toBe(job.dates)
  expect(serialize({ ...empty, jobs: [job] }).resumeText).toContain(job.dates)
})
it('сохраняет текущую работу в черновике и переводит период для PDF', () => {
  const current = { ...job, dates: '', period: { start: '2021-05', end: '', current: true } }
  const doc = { ...empty, jobs: [current] }
  expect(jobDates(current, 'en')).toBe('May 2021 — Present')
  expect(serialize(doc).resumeText).toContain('Май 2021 — настоящее время')
  expect(
    saved.parse({ base: doc, current: doc, structured: true, vacancy: '', language: 'ru', demo: false })
      .current.jobs[0],
  ).toEqual(current)
})
it('допускает совпадение месяцев и необязательный период', () => {
  expect(periodError({ start: '2022-10', end: '2022-10', current: false })).toBe('')
  expect(periodError({ start: '2022-10', end: '2022', current: false })).toBe('')
  expect(periodError({ start: '', end: '', current: false })).toBe('')
  expect(periodError({ start: '2022-10', end: '2022-09', current: false })).toContain('раньше')
})
