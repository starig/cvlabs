import { it, expect } from 'vitest'
import { parseResume } from '../src/domain/resume/parse'
import { serialize } from '../src/domain/resume'
import { analyzeResume } from '../src/domain/analysis'
it('сохраняет неопределённые строки и пути', () => {
  const doc = parseResume(
    'Иван Тестов\nРазработчик\nИнтересы:\nСпорт\nНавыки: Kotlin\nОпыт работы\n- Делал приложения',
  )
  expect(doc.raw).toBe('Интересы:\nСпорт')
  expect(
    analyzeResume({ ...serialize(doc), vacancyText: 'Kotlin' }).matches[0].evidence[0].fieldPath,
  ).toBe('skills.1')
})
import { apply, makeChange } from '../src/domain/resume/changes'
import {
  createAppStore,
  profile,
  changed,
  analyticsEnabled,
  restart,
  reset,
  reject,
  jobText,
} from '../src/app/store'
import { Recorder } from '../src/adapters/events'
it('отменяет только затронутое поле, не повторяет применение', () => {
  const doc = parseResume(
    'Skills: JS\nExperience\nExample | Developer | 2020-2024\nTested\nUsed Flutter',
  )
  const proposals = analyzeResume({
    ...serialize(doc),
    vacancyText: 'JavaScript and Flutter',
  }).recommendations
  expect(proposals.map((item) => item.kind)).toEqual(['alias', 'reorder'])
  for (const proposal of proposals) {
    const change = makeChange(doc, proposal, 0, proposal.after, '')!
    const next = apply(doc, change)
    expect(next).not.toEqual(doc)
    expect(apply(next, change)).toEqual(next)
    expect(apply({ ...next, summary: 'new' }, change, true)).toEqual({ ...doc, summary: 'new' })
    expect(next.jobs[0]).toMatchObject({ company: 'Example', dates: '2020-2024' })
  }
})
it('события и изоляция', () => {
  const recorder = new Recorder(),
    store = createAppStore(recorder)
  const doc = parseResume('Skills: BLoC')
  store.dispatch(analyticsEnabled(true))
  store.dispatch(profile({ doc, source: 'manual' }))
  store.dispatch(jobText({ text: 'State Management', method: 'paste' }))
  const proposal = analyzeResume({ ...serialize(doc), vacancyText: 'State Management' })
    .recommendations[0]
  const change = makeChange(doc, proposal, store.getState().resume.version, proposal.after, '')!
  const command = changed({ change, doc: apply(doc, change) })
  store.dispatch(command)
  store.dispatch(reject({ id: 'kotlin', kind: 'skill' }))
  store.dispatch(reset())
  expect(store.getState().resume.current).toEqual(doc)
  store.dispatch(
    changed({ ...command.payload, change: { ...change, version: store.getState().resume.version } }),
  )
  store.dispatch(restart())
  expect(store.getState().resume.current).toEqual(doc)
  expect(store.getState().vacancy.text).toBe('')
  expect(recorder.events.map((event) => event.name)).toEqual([
    'app_opened',
    'resume_ready',
    'vacancy_entered',
    'inputs_ready',
    'recommendation_applied',
    'recommendation_rejected',
    'recommendation_applied',
    'new_application_started',
    'resume_ready',
  ])
})
it('точная фраза уточняется без подстановки новых фактов', () => {
  const doc = parseResume('Experience\nManaged application state with BLoC')
  const result = analyzeResume({ ...serialize(doc), vacancyText: 'State Management' })
  expect(result.recommendations.find((item) => item.kind === 'experience')?.after).toBe(
    'Implemented state management with BLoC',
  )
})
it('раскрывает JS по смещению, сохраняя NodeJS', () => {
  const result = analyzeResume({
    ...serialize(parseResume('Skills: NodeJS, JS')),
    vacancyText: 'JavaScript',
  })
  expect(result.recommendations[0].after).toBe('NodeJS, JavaScript')
})
