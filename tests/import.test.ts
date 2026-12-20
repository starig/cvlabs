import { expect, it } from 'vitest'
import { parseResume } from '../src/domain/resume/parse'
import { serialize } from '../src/domain/resume'
import { analyzeResume } from '../src/domain/analysis'

it('62 строки после заголовка навыков не превращаются в 62 группы', () => {
  const achievements = Array.from({ length: 57 }, (_, index) => '• Задача ' + (index + 1))
  const doc = parseResume(
    [
      'Навыки',
      'Flutter, Dart',
      'Опыт работы — 5 лет 2 месяца',
      'Май 2021 — настоящее время',
      'Лаборатория',
      'Flutter разработчик',
      ...achievements,
    ].join('\n'),
  )
  expect(doc.skills.map((group) => group.text)).toEqual(['Flutter, Dart'])
  expect(doc.jobs).toHaveLength(1)
  expect(doc.jobs[0]).toMatchObject({
    company: 'Лаборатория',
    position: 'Flutter разработчик',
    dates: 'Май 2021 — настоящее время',
  })
  expect(doc.jobs[0].bullets).toHaveLength(57)
  expect(doc.jobs[0].bullets.at(-1)?.text).toBe('Задача 57')
})
it.each([
  'О П Ы Т   Р А Б О Т Ы',
  'Опыт\nработы',
  'Опыт работы (Место работы)',
  'Опыт\u00a0работы:',
  'Профессиональный опыт',
  'EMPLOYMENT HISTORY',
  'Work\nExperience',
  'WORK EXPERIENCE (4 years)',
  'Опытработы',
  'Места работы',
])('заголовок %s', (heading) => {
  const doc = parseResume(
    'Skills\nDart\n' + heading + '\nExample | Engineer | 2021–2024\n• Built Flutter apps',
  )
  expect(doc.skills).toHaveLength(1)
  expect(doc.jobs[0]).toMatchObject({ company: 'Example', position: 'Engineer', dates: '2021–2024' })
  const [match] = analyzeResume({ ...serialize(doc), vacancyText: 'Flutter' }).matches
  expect(match.skillsOnly).toBe(false)
  expect(match.evidence[0].fieldPath).toMatch(/^jobs\./)
})
it('два работодателя без явного заголовка, разный порядок строк', () => {
  const doc = parseResume(
    'Skills\nFlutter\nDart\nNorth Lab\nMobile Developer\nJan 2023 - Present\n• Built an app\nSouth Lab\nAndroid Engineer\n06.2020 — 12.2022\n• Added tests',
  )
  expect(doc.skills.map((item) => item.text)).toEqual(['Flutter\nDart'])
  expect(doc.jobs.map((job) => [job.company, job.position, job.dates, job.bullets[0].text])).toEqual([
    ['North Lab', 'Mobile Developer', 'Jan 2023 - Present', 'Built an app'],
    ['South Lab', 'Android Engineer', '06.2020 — 12.2022', 'Added tests'],
  ])
})
it('различает категории навыков, поля места работы и стек в описании', () => {
  const doc = parseResume(
    'Навыки\nЯзыки: Dart, Kotlin\nИнструменты: Git\nМесто работы: Север\nДолжность: Инженер\nПериод: 2022–2025\nТехнологии: Flutter\nОбязанности:\n• Разработал приложение\nОбразование\nУниверситет',
  )
  expect(doc.skills).toMatchObject([
    { title: 'Языки', text: 'Dart, Kotlin' },
    { title: 'Инструменты', text: 'Git' },
  ])
  expect(doc.jobs[0]).toMatchObject({ company: 'Север', position: 'Инженер', dates: '2022–2025' })
  expect(doc.jobs[0].bullets.map((item) => item.text)).toContain('Технологии: Flutter')
  expect(doc.education).toBe('Университет')
})
it('не поглощает заголовок следующего раздела при поиске дат', () => {
  const doc = parseResume(
    'Skills\nFlutter\nExperience\nMobile Developer\n2022 – Present\n• Shipped app\nEducation\nCollege',
  )
  expect(doc.skills.map((item) => item.text)).toEqual(['Flutter'])
  expect(doc.jobs[0]).toMatchObject({
    company: '',
    position: 'Mobile Developer',
    dates: '2022 – Present',
  })
  expect(doc.education).toBe('College')
})
