import { it, expect } from 'vitest'
import { commaList, editList, listEditorValue } from '../src/domain/resume/skills'
import { analyzeResume } from '../src/domain/analysis'
import { apply, makeChange } from '../src/domain/resume/changes'
import { parseResume } from '../src/domain/resume/parse'
import { serialize } from '../src/domain/resume'
import { saved } from '../src/adapters/storage'

it('не смешивает название группы и редактируемое значение', () => {
  const doc = parseResume(
    'Skills\nArchitecture & State Management: Clean Architecture, MVVM, BLoC\nWeb: JS',
  )
  const { matches, recommendations } = analyzeResume({
    ...serialize(doc),
    vacancyText: 'State Management and JavaScript',
  })
  expect(matches.map((row) => row.status)).toEqual(['matched', 'matched'])
  const proposal = recommendations.find((item) => item.kind === 'alias')!
  expect(proposal.before).toBe('JS')
  const change = makeChange(doc, proposal, 1, proposal.after, '')!
  const next = apply(doc, change)
  expect(next.skills[1]).toMatchObject({ title: 'Web', text: 'JavaScript' })
  expect(apply(next, change, true)).toEqual(doc)
  const list = serialize({ ...doc, skillMode: 'list' })
  expect(list.resumeText).not.toContain('State Management')
  expect(analyzeResume({ ...list, vacancyText: 'State Management' }).coveragePercent).toBe(50)
})
it('собирает строку без пустых значений и маркеров', () => {
  expect(commaList(['Flutter, Dart,', '\n• BLoC\n• MVVM;;', ''])).toBe('Flutter, Dart, BLoC, MVVM')
})
it('сохраняет названия и идентификаторы групп при редактировании', () => {
  const doc = parseResume('Skills\nMobile: Flutter\nWeb: JS')
  const rows = editList(doc.skills, listEditorValue(doc.skills) + ', CSS', () => 'extra')
  expect(rows).toEqual([doc.skills[0], { ...doc.skills[1], text: 'JS, CSS' }])
})
it('читает прежнюю схему и запоминает режим отдельно от профиля', () => {
  const doc = parseResume('Skills: Dart')
  const base = { ...doc, skillMode: undefined, skills: [{ id: '1', text: 'Stack: Dart' }] }
  const data = saved.parse({
    base,
    current: { ...doc, skillMode: 'list' },
    language: 'en',
    vacancy: '',
    structured: true,
    demo: false,
  })
  expect(data.base).toMatchObject({ skillMode: 'grouped', skills: [{ title: 'Stack', text: 'Dart' }] })
  expect(data.current.skillMode).toBe('list')
})
it('читает строку места и времени и заголовок Skill', () => {
  const doc = parseResume('Alex Morgan\nBelgrade, Serbia, GMT+1\nSkill\nDart, Flutter')
  expect(doc).toMatchObject({
    location: 'Belgrade, Serbia',
    timezone: 'GMT+1',
    skillMode: 'list',
    skills: [{ text: 'Dart, Flutter' }],
  })
})
