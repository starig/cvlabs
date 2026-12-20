import { it, expect, vi } from 'vitest'
import { analyzeResume } from '../src/domain/analysis'
import { demo } from '../src/data/demo'
import { parseResume } from '../src/domain/resume/parse'
import { Recorder, schema } from '../src/adapters/events'
import { snapshot } from '../src/adapters/storage'
import { provider } from '../src/adapters/analytics'
import {
  createAppStore,
  restore,
  analyticsEnabled,
  text,
  jobText,
  flush,
  compare,
  example,
  ready,
  delta,
  edit,
  filtered,
  profile,
} from '../src/app/store'
import type { Reports } from '../src/adapters/worker'
const job = jobText({ text: 'Flutter', method: 'paste' })
const resume = text('Skills: Flutter')
it.each(['resume', 'vacancy'])('порядок %s', async (first) => {
  const client = new Recorder(),
    store = createAppStore(client, async (request) => ({
      base: analyzeResume(request.base),
      current: analyzeResume(request.current),
    }))
  store.dispatch(analyticsEnabled(true))
  store.dispatch(analyticsEnabled(true))
  if (first === 'vacancy') store.dispatch(job)
  store.dispatch(resume)
  store.dispatch(flush('resume'))
  store.dispatch(flush('resume'))
  store.dispatch(job)
  store.dispatch(job)
  store.dispatch(compare('one'))
  await vi.waitFor(() => expect(store.getState().analysis.pending).toBe(false))
  expect(client.events.map((event) => event.name)).toEqual([
    'app_opened',
    ...(first === 'resume' ? ['resume_ready', 'vacancy_entered'] : ['vacancy_entered', 'resume_ready']),
    'inputs_ready',
    'analysis_started',
    'analysis_completed',
  ])
  expect(client.events[3].props).toEqual({ first_input: first })
  expect(ready(store.getState())).toEqual({ resume: '', vacancy: '' })
  expect(delta(store.getState())).toBe(0)
  expect(filtered(store.getState().analysis.reports!, 'matched', 'standard')).toHaveLength(1)
})
it('восстановление и пример', () => {
  const client = new Recorder(),
    store = createAppStore(client)
  store.dispatch(profile({ source: 'manual', doc: parseResume('Skills: Swift') }))
  store.dispatch(job)
  const saved = snapshot(store.getState())
  expect(Object.keys(saved).sort()).toEqual([
    'base',
    'current',
    'demo',
    'language',
    'structured',
    'vacancy',
  ])
  store.dispatch(restore(saved))
  store.dispatch(analyticsEnabled(true))
  store.dispatch(flush('resume'))
  store.dispatch(flush('vacancy'))
  store.dispatch(example())
  store.dispatch(flush('vacancy'))
  expect(client.events.map((event) => event.name)).toEqual(['app_opened'])
})
it('игнорирует запоздалый ответ даже если адаптер не отменяет работу', async () => {
  const client = new Recorder()
  const queue: ((reports: Reports) => void)[] = []
  const store = createAppStore(client, () => new Promise((resolve) => queue.push(resolve)))
  store.dispatch(analyticsEnabled(true))
  store.dispatch(job)
  store.dispatch(resume)
  store.dispatch(compare('old'))
  store.dispatch(edit(parseResume('Skills: Dart')))
  store.dispatch(compare('new'))
  const result = analyzeResume(demo),
    late = analyzeResume({ ...demo, vacancyText: 'React' })
  queue[1]({ base: result, current: result })
  queue[0]({ base: late, current: late })
  await vi.waitFor(() => expect(store.getState().analysis.reports?.current.coveragePercent).toBe(75))
  expect(client.events.filter((event) => event.name === 'analysis_completed')).toHaveLength(1)
})
it('строгий контракт и окружения', () => {
  for (const event of [
    { name: 'x', props: {} },
    { name: 'app_opened', props: { url: 'x' } },
    { name: 'resume_ready', props: { source: 'x' } },
    { name: 'app_opened', props: {}, cv: 'x' },
  ])
    expect(schema.safeParse(event).success).toBe(false)
  const env = { PROD: true, VITE_VERCEL_ENV: 'production', VITE_ANALYTICS_PROVIDER: 'vercel' }
  expect(provider(env)).toBe('vercel')
  expect(provider({ ...env, PROD: false })).toBe('off')
  expect(provider({ ...env, VITE_VERCEL_ENV: 'preview' })).toBe('off')
  expect(provider({ ...env, VITE_ANALYTICS_PROVIDER: 'posthog' })).toBe('off')
})
