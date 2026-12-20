import type { Entry } from '../app/library'
import { parseSkillGroup } from '../domain/resume/skills'
import Dexie from 'dexie'
import { z } from 'zod'
import type { RootState } from '../app/store'
const text = z.string().max(100000),
  id = z.string().regex(/^[\w-]+$/)
const month = z.string().regex(/^(?:(?:19|20)\d{2}(?:-(?:0[1-9]|1[0-2]))?)?$/)
const items = z.array(z.strictObject({ id, text }))
const documentSchema = z
  .strictObject({
    name: text,
    role: text,
    location: text.default(''),
    timezone: text.default(''),
    languages: text.default(''),
    contacts: text,
    contactLinks: z.array(z.strictObject({ id, text, url: text })).default([]),
    summary: text,
    skillMode: z.enum(['grouped', 'list']).default('grouped'),
    skills: z.array(z.strictObject({ id, text, title: text.optional() })),
    jobs: z.array(
      z.strictObject({
        id,
        company: text,
        companyUrl: text.default(''),
        position: text,
        dates: text,
        period: z.strictObject({ start: month, end: month, current: z.boolean() }).optional(),
        bullets: items,
      }),
    ),
    education: text,
    extras: items,
    importedFromPdf: z.boolean().optional(),
    pdfFileName: text.optional(),
    raw: text,
  })
  .transform((doc) =>
    doc.skillMode === 'grouped' ? { ...doc, skills: doc.skills.map(parseSkillGroup) } : doc,
  )
const entries = z.array(z.strictObject({ id, label: text, doc: documentSchema, demo: z.boolean() }))
export const saved = z.strictObject({
  editingId: id.optional(),
  base: documentSchema,
  current: documentSchema,
  structured: z.boolean(),
  vacancy: text,
  language: z.enum(['ru', 'en']),
  demo: z.boolean(),
})
export type Saved = z.infer<typeof saved>
export function snapshot(state: RootState): Saved {
  const { base, current, structured, demo } = state.resume
  return {
    ...(state.resume.editingId ? { editingId: state.resume.editingId } : {}),
    base,
    current,
    structured,
    demo,
    vacancy: state.vacancy.text,
    language: state.preferences.language,
  }
}
const key = 'resume-tailor:save'
const database = new Dexie('resume-tailor')
database.version(1).stores({ documents: '' })
function documents() {
  if (!globalThis.indexedDB) throw new Error('IndexedDB unavailable')
  return database.table<Saved | Entry[], string>('documents')
}
export const storage = {
  async library() {
    return entries.parse((await documents().get('library')) ?? [])
  },
  async saveLibrary(items: Entry[]) {
    await documents().put(entries.parse(items), 'library')
  },
  async load() {
    if (localStorage.getItem(key) === 'no') return { enabled: false }
    const value = await documents().get('active')
    return { enabled: true, draft: value ? saved.parse(value) : undefined }
  },
  enableAutosave() {
    localStorage.setItem(key, 'yes')
  },
  async write(value: Saved) {
    await documents().put(saved.parse(value), 'active')
  },
  async clear(all = false) {
    try {
      if (all) localStorage.removeItem(key)
      else localStorage.setItem(key, 'no')
    } finally {
      if (all) await documents().clear()
      else await documents().delete('active')
    }
  },
}
