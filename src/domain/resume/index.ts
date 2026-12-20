import { jobDates, type Period } from './period'
import type { SkillGroup } from './skills'
export interface Item {
  id: string
  text: string
}
export interface Job {
  id: string
  company: string
  companyUrl: string
  position: string
  dates: string
  period?: Period
  bullets: Item[]
}
export interface ResumeDocument {
  name: string
  role: string
  location: string
  timezone: string
  languages: string
  contacts: string
  contactLinks: (Item & { url: string })[]
  summary: string
  skillMode: 'grouped' | 'list'
  skills: SkillGroup[]
  jobs: Job[]
  education: string
  extras: Item[]
  importedFromPdf?: boolean
  pdfFileName?: string
  raw: string
}
export const empty: ResumeDocument = {
  name: '',
  role: '',
  location: '',
  timezone: '',
  languages: '',
  contacts: '',
  contactLinks: [],
  summary: '',
  skillMode: 'grouped',
  skills: [],
  jobs: [],
  education: '',
  extras: [],
  raw: '',
}
export function serialize(doc: ResumeDocument) {
  let resumeText = ''
  const resumeFields: { fieldPath: string; start: number; end: number }[] = []
  function add(fieldPath: string, text: string) {
    if (!text) return
    if (resumeText) resumeText += '\n'
    const start = resumeText.length
    resumeText += text
    resumeFields.push({ fieldPath, start, end: resumeText.length })
  }
  add('name', doc.name)
  add('role', doc.role)
  add('location', doc.location)
  add('timezone', doc.timezone)
  add('contacts', doc.contacts)
  doc.contactLinks.forEach((link) => add('contactLinks.' + link.id, link.text))
  add('languages', doc.languages)
  add('summary', doc.summary)
  doc.skills.forEach((item) => {
    if (doc.skillMode === 'grouped' && item.text.trim() && item.title?.trim())
      add('skills.' + item.id + '.title', item.title)
    add('skills.' + item.id, item.text)
  })
  for (const job of doc.jobs) {
    const path = 'jobs.' + job.id + '.'
    add(path + 'company', job.company)
    add(path + 'position', job.position)
    add(path + 'dates', jobDates(job))
    job.bullets.forEach((item) => add(path + item.id, item.text))
  }
  add('education', doc.education)
  doc.extras.forEach((item) => add('extras.' + item.id, item.text))
  add('raw', doc.raw)
  return { resumeText, resumeFields }
}
