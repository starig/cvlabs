import { storage, snapshot, type Saved } from '../adapters/storage'
import type { DocumentChange } from '../domain/resume/changes'
import { parseResume } from '../domain/resume/parse'
import {
  configureStore,
  createSlice,
  createAction,
  createListenerMiddleware,
  isAnyOf,
  type PayloadAction,
  combineReducers,
  createSelector,
} from '@reduxjs/toolkit'
import { useSelector, useDispatch } from 'react-redux'
import { empty, serialize, type ResumeDocument } from '../domain/resume'
import { calculate, type Reports } from '../adapters/worker'
import { noop, schema, type Metric, type AnalyticsClient } from '../adapters/events'
import { demo } from '../data/demo'
import { z } from 'zod'
export const restore = createAction<Saved>('restore')
export const saving = createAction<boolean>('saving')
export const language = createAction<'ru' | 'en'>('language')
export const unavailable = createAction('unavailable')
export const erase = createAction('erase')
export const example = createAction('example')
export const compare = createAction<string>('compare')
export const flush = createAction<'resume' | 'vacancy'>('flush')
export const metric = createAction<{ id: string; event: Metric }>('metric')
export const consent = createAction<boolean>('consent')
export const profile = createAction<{ doc: ResumeDocument; source: 'text' | 'manual' | 'pdf' }>(
  'profile',
)
export const edit = createAction<ResumeDocument>('edit')
export const changed = createAction<{ doc: ResumeDocument; change: DocumentChange }>('changed')
export const undo = createAction<ResumeDocument>('undo')
export const reset = createAction('reset')
export const saveBase = createAction('saveBase')
export const restart = createAction('restart')
export const reject = createAction<Pick<DocumentChange, 'id' | 'kind'>>('reject')
const resume = createSlice({
  name: 'resume',
  initialState: {
    session: 0,
    structured: false,
    current: empty,
    base: empty,
    source: 'text' as 'text' | 'manual' | 'pdf' | 'saved',
    demo: false,
    version: 0,
  },
  reducers: {
    text(state, { payload }: PayloadAction<string>) {
      state.current = { ...empty, raw: payload }
      state.base = state.current
      state.source = 'text'
      state.version++
    },
  },
  extraReducers: (builder) =>
    builder
      .addCase(restore, (state, { payload }) => {
        state.base = payload.base
        state.current = payload.current
        state.structured = payload.structured
        state.source = 'saved'
        state.demo = payload.demo
      })
      .addCase(profile, (state, { payload }) => {
        state.base = payload.doc
        state.current = payload.doc
        state.structured = true
        state.version++
        state.source = payload.source
        state.demo = false
      })
      .addCase(changed, (state, { payload }) => {
        state.current = payload.doc
        state.version++
      })
      .addCase(undo, (state, { payload }) => {
        state.current = payload
        state.version++
      })
      .addCase(saveBase, (state) => {
        state.base = state.current
        state.version++
      })
      .addCase(reset, (state) => {
        state.current = state.base
        state.version++
      })
      .addCase(restart, (state) => {
        state.current = state.base
        state.version++
        state.source = 'saved'
      })
      .addCase(edit, (state, { payload }) => {
        state.current = payload
        state.version++
      })
      .addCase(compare, (state) => {
        if (!state.structured) {
          state.current = parseResume(state.current.raw)
          state.base = state.current
          state.structured = true
          state.version++
        }
      })
      .addCase(example, (state) => {
        state.session++
        state.structured = false
        state.current = { ...empty, raw: demo.resumeText }
        state.base = state.current
        state.demo = true
        state.version++
      }),
})
const vacancy = createSlice({
  name: 'vacancy',
  initialState: { text: '', version: 0, method: 'typed' as 'typed' | 'paste' },
  reducers: {
    jobText(state, { payload }: PayloadAction<{ text: string; method: 'typed' | 'paste' }>) {
      Object.assign(state, payload)
      state.version++
    },
  },
  extraReducers: (builder) =>
    builder
      .addCase(restore, (state, action) => {
        state.text = action.payload.vacancy
      })
      .addCase(restart, (state) => {
        state.text = ''
        state.version++
      })
      .addCase(example, (state) => {
        state.text = demo.vacancyText
        state.version++
      }),
})
export const { text } = resume.actions
export const { jobText } = vacancy.actions
const analysis = createSlice({
  name: 'analysis',
  initialState: {
    active: false,
    pending: false,
    version: 0,
    reports: null as Reports | null,
    error: '',
  },
  reducers: {
    done(state, { payload }: PayloadAction<{ version: number; reports: Reports }>) {
      if (payload.version === state.version) {
        state.reports = payload.reports
        state.pending = false
      }
    },
    failed(state) {
      state.error = 'Не удалось выполнить анализ. Повторите сравнение.'
      state.pending = false
    },
  },
  extraReducers: (builder) =>
    builder
      .addCase(restart, (state) => {
        state.active = false
        state.pending = false
        state.reports = null
        state.version++
      })
      .addCase(example, (state) => {
        state.active = false
        state.pending = false
        state.reports = null
        state.version++
      })
      .addMatcher(
        isAnyOf(compare, changed, undo, reset, saveBase, edit, profile, text, jobText),
        (state, action) => {
          if (compare.match(action)) state.active = true
          state.pending = state.active
          state.error = ''
          state.version++
        },
      ),
})
const preferences = createSlice({
  name: 'preferences',
  initialState: { consent: false, save: false, language: 'en' as 'ru' | 'en', warning: false },
  reducers: {},
  extraReducers: (builder) =>
    builder
      .addCase(restore, (state, action) => {
        state.save = true
        state.language = action.payload.language
      })
      .addCase(language, (state, action) => {
        state.language = action.payload
      })
      .addCase(saving, (state, action) => {
        state.save = action.payload
        state.warning = false
      })
      .addCase(unavailable, (state) => {
        state.warning = true
        state.save = false
      })
      .addCase(consent, (state, action) => {
        state.consent = action.payload
      }),
})
const editor = createSlice({
  name: 'editor',
  initialState: { rejected: [] as string[], history: [] as DocumentChange[] },
  reducers: {},
  extraReducers: (builder) =>
    builder
      .addCase(changed, (state, action) => {
        state.history.push(action.payload.change)
      })
      .addCase(undo, (state) => {
        state.history.pop()
      })
      .addCase(reject, (state, action) => {
        if (!state.rejected.includes(action.payload.id)) state.rejected.push(action.payload.id)
      })
      .addCase(jobText, (state) => {
        state.rejected = []
      })
      .addMatcher(isAnyOf(example, restart, profile, reset, saveBase), (state) => {
        state.history = []
        state.rejected = []
      }),
})
const reducer = combineReducers({
  resume: resume.reducer,
  vacancy: vacancy.reducer,
  preferences: preferences.reducer,
  editor: editor.reducer,
  analysis: analysis.reducer,
})
export type RootState = ReturnType<typeof reducer>
const valid = z.string().max(100000).trim().min(1)
export function issue(value: string) {
  if (!valid.safeParse(value).success)
    return value.trim() ? 'Превышен лимит в 100 000 символов' : 'Введите текст'
  return /^(https?:\/\/|www\.)\S+$/i.test(value.trim()) ? 'Вставьте описание вместо ссылки' : ''
}
export const ready = createSelector(
  [(state: RootState) => state.resume.current, (state: RootState) => state.vacancy.text],
  (doc, job) => ({ resume: issue(serialize(doc).resumeText), vacancy: issue(job) }),
)
export const lastChange = (state: RootState) => state.editor.history.at(-1)
export const delta = (state: RootState) => {
  const reports = state.analysis.reports
  return reports && reports.current.coveragePercent !== null && reports.base.coveragePercent !== null
    ? reports.current.coveragePercent - reports.base.coveragePercent
    : null
}
export function filtered(reports: Reports, status: string, priority: string) {
  return reports.current.matches
    .filter(
      (row) =>
        (!status || status === row.status) && (!priority || priority === row.requirement.priority),
    )
    .sort(
      (left, right) =>
        Number(right.status === 'missing') - Number(left.status === 'missing') ||
        right.possible - left.possible,
    )
}
export function createAppStore(
  client: AnalyticsClient = noop,
  compute = calculate,
  persistence = storage,
) {
  const listener = createListenerMiddleware<RootState>()
  let writes = Promise.resolve()
  listener.startListening({
    matcher: isAnyOf(
      saving,
      erase,
      language,
      compare,
      changed,
      undo,
      reset,
      saveBase,
      restart,
      edit,
      profile,
      text,
      jobText,
      example,
    ),
    effect: async (action, api) => {
      api.cancelActiveListeners()
      const state = api.getState()
      if (!state.preferences.save && !erase.match(action) && !saving.match(action)) return
      if (state.preferences.save && !saving.match(action)) await api.delay(180)
      writes = writes
        .then(() => (state.preferences.save ? persistence.write(snapshot(state)) : persistence.clear()))
        .catch(() => {
          api.dispatch(unavailable())
        })
      await writes
    },
  })
  const seen = new Set<string>()
  let opened = false
  const flags = { resume: false, vacancy: false, together: false }
  const order = new Set<'resume' | 'vacancy'>()
  function send(event: Metric) {
    const parsed = schema.safeParse(event)
    if (parsed.success)
      try {
        client.send(parsed.data)
      } catch {
        return
      }
  }
  function check(state: RootState, field: 'resume' | 'vacancy') {
    if (ready(state)[field]) return
    if (!flags[field]) {
      flags[field] = true
      if (field === 'resume') send({ name: 'resume_ready', props: { source: state.resume.source } })
      else send({ name: 'vacancy_entered', props: { method: state.vacancy.method } })
    }
    if (
      !flags.together &&
      flags.resume &&
      flags.vacancy &&
      !ready(state).resume &&
      !ready(state).vacancy
    ) {
      flags.together = true
      send({ name: 'inputs_ready', props: { first_input: order.values().next().value ?? 'together' } })
    }
  }
  listener.startListening({
    predicate: () => true,
    effect: (action, api) => {
      const state = api.getState()
      if (restore.match(action)) {
        flags.resume = !ready(state).resume
        flags.vacancy = !ready(state).vacancy
        flags.together = flags.resume && flags.vacancy
        if (flags.resume) order.add('resume')
        if (flags.vacancy) order.add('vacancy')
        return
      }
      if (erase.match(action)) {
        flags.resume = flags.vacancy = flags.together = false
        order.clear()
        seen.clear()
        client.stop()
        return
      }
      if (consent.match(action) && !action.payload) {
        client.stop()
        return
      }
      if (consent.match(action) && !api.getOriginalState().preferences.consent) {
        flags.resume = !ready(state).resume
        flags.vacancy = !ready(state).vacancy
        flags.together = flags.resume && flags.vacancy
        if (flags.resume) order.add('resume')
        if (flags.vacancy) order.add('vacancy')
      }
      if (!state.preferences.consent) return
      if (!opened) {
        opened = true
        send({ name: 'app_opened', props: {} })
      }
      if (example.match(action)) {
        order.clear()
        flags.resume = flags.vacancy = flags.together = false
      }
      if (state.resume.demo) return
      if (changed.match(action) && api.getOriginalState().resume.current !== state.resume.current)
        send({ name: 'recommendation_applied', props: { kind: action.payload.change.kind } })
      if (
        reject.match(action) &&
        state.editor.rejected.length !== api.getOriginalState().editor.rejected.length
      )
        send({ name: 'recommendation_rejected', props: { kind: action.payload.kind } })
      if (restart.match(action)) {
        flags.resume = flags.vacancy = flags.together = false
        order.clear()
        send({ name: 'new_application_started', props: {} })
        order.add('resume')
        check(state, 'resume')
      }
      if (metric.match(action)) {
        const key = action.payload.event.name + action.payload.id
        if (!seen.has(key)) {
          seen.add(key)
          send(action.payload.event)
        }
      }
      if (text.match(action) || jobText.match(action)) {
        const field = text.match(action) ? 'resume' : 'vacancy'
        if (!ready(state)[field]) order.add(field)
        else if (!flags[field]) order.delete(field)
        if (jobText.match(action) && action.payload.method === 'paste') {
          if (order.values().next().value === 'resume') check(state, 'resume')
          check(state, field)
        }
      }
      if (profile.match(action)) {
        order.add('resume')
        if (order.values().next().value === 'vacancy') check(state, 'vacancy')
        check(state, 'resume')
      }
      if (flush.match(action)) check(state, action.payload)
      if (compare.match(action) && !ready(state).resume && !ready(state).vacancy)
        for (const field of order) check(state, field)
    },
  })
  for (const field of ['resume', 'vacancy'] as const)
    listener.startListening({
      predicate: (action) => (field === 'resume' ? text.match(action) : jobText.match(action)),
      effect: async (_, api) => {
        api.cancelActiveListeners()
        await api.delay(800)
        const state = api.getState()
        if (state.preferences.consent && !state.resume.demo) check(state, field)
      },
    })
  listener.startListening({
    matcher: isAnyOf(
      text,
      jobText,
      compare,
      example,
      edit,
      profile,
      changed,
      undo,
      reset,
      saveBase,
      restart,
      erase,
    ),
    effect: async (action, api) => {
      api.cancelActiveListeners()
      const state = api.getState(),
        { active, version } = state.analysis
      if (!active || ready(state).resume || ready(state).vacancy) return
      const id = compare.match(action) ? action.payload : null
      function emit(event: Metric) {
        if (id) api.dispatch(metric({ id, event }))
      }
      if (id) emit({ name: 'analysis_started', props: {} })
      else await api.delay(300)
      const input = (doc: ResumeDocument) => ({ ...serialize(doc), vacancyText: state.vacancy.text })
      try {
        const reports = await compute(
          { current: input(state.resume.current), base: input(state.resume.base) },
          api.signal,
        )
        if (api.signal.aborted || version !== api.getState().analysis.version) return
        api.dispatch(analysis.actions.done({ reports, version }))
        emit({
          name: 'analysis_completed',
          props: { result: reports.current.coveragePercent === null ? 'insufficient_data' : 'scored' },
        })
      } catch (error) {
        if (!api.signal.aborted) {
          api.dispatch(analysis.actions.failed())
          emit({
            name: 'analysis_failed',
            props: {
              reason:
                error instanceof Error && error.message === 'invalid_result'
                  ? 'invalid_result'
                  : 'worker',
            },
          })
        }
      }
    },
  })
  return configureStore({
    reducer: (state: RootState | undefined, action) => {
      if (state && changed.match(action) && action.payload.change.version !== state.resume.version)
        return state
      if (state && compare.match(action) && (ready(state).resume || ready(state).vacancy)) return state
      if (state && erase.match(action)) {
        const cleared = reducer(undefined, action)
        return { ...cleared, resume: { ...cleared.resume, session: state.resume.session + 1 } }
      }
      return reducer(state, action)
    },
    devTools: import.meta.env.DEV,
    middleware: (getDefault) => getDefault().prepend(listener.middleware),
  })
}
export type AppDispatch = ReturnType<typeof createAppStore>['dispatch']
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
