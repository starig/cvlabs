import { parseSkillGroup } from '../domain/resume/skills'
import Dexie from 'dexie'
import { z } from 'zod'
import type { RootState } from '../app/store'
const text = z.string().max(100000),
  id = z.string().regex(/^[\w-]+$/)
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
        bullets: items,
      }),
    ),
    education: text,
    extras: items,
    raw: text,
  })
  .transform((doc) =>
    doc.skillMode === 'grouped' ? { ...doc, skills: doc.skills.map(parseSkillGroup) } : doc,
  )
export const saved = z.strictObject({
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
const table = database.table<Saved, string>('documents')
export const storage = {
  async load() {
    if (localStorage.getItem(key) !== 'yes') return
    const value = await table.get('active')
    return value ? saved.parse(value) : undefined
  },
  async write(value: Saved) {
    localStorage.setItem(key, 'yes')
    await table.put(saved.parse(value), 'active')
  },
  async clear() {
    try {
      localStorage.removeItem(key)
    } finally {
      await table.clear()
    }
  },
}
