import { serialize, type ResumeDocument } from '.'
import { datesProblem } from './period'
import { linkProblem } from './links'
export function pdfIssues(doc: ResumeDocument) {
  const messages: string[] = []
  if (!doc.name.trim()) messages.push('Укажите имя.')
  const content = serialize({
    ...doc,
    name: '',
    role: '',
    contacts: '',
    contactLinks: [],
    location: '',
    timezone: '',
    languages: '',
  })
  if (!content.resumeText.trim())
    messages.push('Добавьте хотя бы один раздел, например «О себе», навыки, опыт или образование.')
  if (serialize(doc).resumeText.length > 100000) messages.push('Сократите резюме до 100 000 символов.')
  const link = linkProblem(doc)
  if (link) messages.push(link)
  const dates = datesProblem(doc)
  if (dates) messages.push(dates)
  return messages
}
