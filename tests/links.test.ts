import { it, expect } from 'vitest'
import { safeHref, linkProblem } from '../src/domain/resume/links'
import { parseResume } from '../src/domain/resume/parse'
import { serialize } from '../src/domain/resume'
import { analyzeResume } from '../src/domain/analysis'
import { saved } from '../src/adapters/storage'

it('восстанавливает старый формат профиля и адаптации', () => {
  const old = {
    name: 'Alex Morgan',
    role: '',
    contacts: 'Gmail: test@example.com',
    summary: '',
    education: '',
    raw: '',
    skills: [],
    extras: [],
    jobs: [{ id: '1', company: 'Example', position: '', dates: '', bullets: [] }],
  }
  const data = saved.parse({
    base: old,
    current: old,
    structured: true,
    vacancy: '',
    language: 'ru',
    demo: false,
  })
  for (const doc of [data.base, data.current]) {
    expect(doc).toMatchObject({
      location: '',
      timezone: '',
      languages: '',
      contactLinks: [],
      contacts: old.contacts,
    })
    expect(doc.jobs[0].companyUrl).toBe('')
  }
})
it.each([
  'javascript:alert(1)',
  'file:///private/test',
  'data:text/html,test',
  'https://user@example.org',
  '//example.org',
  'https://',
  'not a url',
])('не создаёт ссылку %s', (value) => expect(safeHref(value, true)).toBeUndefined())
it('проверяет адреса и подписи', () => {
  expect(safeHref('example.org/portfolio')).toBe('https://example.org/portfolio')
  expect(safeHref('mailto:test@example.com', true)).toBe('mailto:test@example.com')
  expect(safeHref('mailto:test@example.com')).toBeUndefined()
  const doc = parseResume('Experience\nExample | Engineer | 2022–2025')
  doc.contactLinks = [{ id: 'site', text: '', url: 'example.org' }]
  expect(linkProblem(doc)).toBeTruthy()
  doc.contactLinks[0].text = 'Personal Website'
  expect(linkProblem(doc)).toBe('')
  doc.jobs[0].companyUrl = 'javascript:example'
  expect(linkProblem(doc)).toBeTruthy()
})
it('отделяет языки общения от навыков и адреса ссылок от анализа', () => {
  const doc = parseResume(
    'Alex Morgan\nLocation: Berlin\nTime Zone: UTC+1\nLanguages: English B2\nGerman A2\nSkills: Dart',
  )
  expect(doc).toMatchObject({
    location: 'Berlin',
    timezone: 'UTC+1',
    languages: 'English B2\nGerman A2',
  })
  doc.contactLinks = [{ id: 'site', text: 'GitHub Actions', url: 'https://example.org/Swift' }]
  const input = serialize(doc)
  expect(input.resumeText).not.toContain('example.org')
  expect(analyzeResume({ ...input, vacancyText: 'Swift and GitHub Actions' }).coveragePercent).toBe(0)
})
it('распознаёт русские подписи', () => {
  expect(
    parseResume('Местоположение: Прага\nЧасовой пояс: Europe/Prague\nЯзыки\nРусский, английский'),
  ).toMatchObject({ location: 'Прага', timezone: 'Europe/Prague', languages: 'Русский, английский' })
})
it('распознаёт языки общения после технических навыков', () => {
  const doc = parseResume('Skills\nLanguages: Python, SQL\nLanguages: Polish, Portuguese')
  expect(doc.languages).toBe('Polish, Portuguese')
  expect(doc.skills).toMatchObject([{ title: 'Languages', text: 'Python, SQL' }])
})
