import { parseSkillGroup } from './skills'
import { empty, type ResumeDocument, type Job } from '.'
import { workEntry, workLabel, positionLabel, datesLabel } from './work'

const headings = {
  location: /^(location|basedin|местоположение|локация|город|местопроживания)$/i,
  timezone: /^(timezone|часовойпояс|часоваязона)$/i,
  languages:
    /^(languages|spokenlanguages|languagespoken|языкиобщения|языки|разговорныеязыки|знаниеязыков|иностранныеязыки)$/i,
  contacts: /^(contacts?|contactinformation|контакты|контактнаяинформация)$/i,
  summary: /^(summary|aboutme|profile|профиль|обомне|осебе)$/i,
  skills:
    /^(technicalskills|coreskills|skills?|skillset|techstack|навыки|ключевыенавыки|профессиональныенавыки|техническиенавыки|стектехнологий|технологии)$/i,
  jobs: /^(workexperience|workingexperience|jobexperience|professionalexperience|relevantexperience|employmenthistory|employmentexperience|careerhistory|workhistory|employment|experience|опытработы|опыт|профессиональныйопыт(?:работы)?|трудоваядеятельность|опытработывкомпаниях|мест[оа]работы|карьера)$/i,
  education: /^(education|образование|высшееобразование)$/i,
  extras: /^(projects|проекты)$/i,
}
function heading(line: string) {
  const title = line.split(/[:：]/, 1)[0].trim()
  if (title.length > 140) return
  const key = title.replace(/^[#•*–—-]+\s*/, '').replace(/[\s\u200b\u00ad]+/g, '')
  for (const [section, pattern] of Object.entries(headings)) {
    const normalized =
      section === 'jobs'
        ? key.replace(
            /(?:[-–—|,]?\d+\+?(?:лет|год|года|месяц|years?|yrs?|months?).*|[-–—]?\((?:местоработы|\d+[^)]*)\)|[-–—])$/i,
            '',
          )
        : key
    if (pattern.test(normalized))
      return { section, title, content: line.slice(title.length).replace(/^\s*[:：]\s*/, '') }
  }
}
function linesOf(value: string) {
  const lines = value
    .split(/\r\n?|\n|\f/)
    .map((line) => line.trim())
    .filter(Boolean)
  const result: string[] = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    if (
      /^(опыт|профессиональный|work|professional|employment|ключевые|technical)$/i.test(line) &&
      lines[index + 1] &&
      heading(line + ' ' + lines[index + 1])
    )
      result.push(line + ' ' + lines[++index])
    else result.push(line)
  }
  return result
}
export function parseResume(value: string) {
  const doc: ResumeDocument = { ...empty, skills: [], jobs: [], extras: [] }
  let section = 'header',
    counter = 0,
    job: Job | undefined
  const item = (text: string) => ({ text, id: String(++counter) })
  function append(field: 'summary' | 'education' | 'raw' | 'contacts' | 'languages', line: string) {
    doc[field] = [doc[field], line].filter(Boolean).join('\n')
  }
  function startJob(data: Partial<Job> = {}) {
    job = {
      id: String(++counter),
      company: '',
      companyUrl: '',
      position: '',
      dates: '',
      bullets: [],
      ...data,
    }
    doc.jobs.push(job)
    section = 'jobs'
    return job
  }
  const lines = linesOf(value)
  for (let index = 0; index < lines.length; index++) {
    let line = lines[index]
    const employer = workLabel.exec(line)?.[1]
    if (employer && section !== 'education' && section !== 'extras') {
      if (section === 'jobs' && job && !job.company && !job.bullets.length) job.company = employer
      else startJob({ company: employer })
      continue
    }
    const match = heading(line)
    const localStack = section === 'jobs' && match?.section === 'skills' && !!match.content
    const programmingLanguages =
      section === 'skills' &&
      match?.section === 'languages' &&
      /^(languages|языки)$/i.test(match.title) &&
      /(?:^|[\s,;/])(?:dart|kotlin|swift|java|javascript|typescript|js|ts|python|ruby|go|golang|rust|scala|php|sql|c\+\+|c#|c|r|objective-c)(?=$|[\s,;/])/i.test(
        match.content || lines[index + 1] || '',
      )
    if (match && !localStack && !programmingLanguages) {
      section = match.section
      line = match.content
      job = undefined
      if (section === 'skills' && /^skill$/i.test(match.title)) doc.skillMode = 'list'
      if (section === 'extras') doc.extras.push(item(match.title))
      if (!line) continue
    } else if (
      section !== 'jobs' &&
      (/^(awards|certifications|сертификаты|интересы|дополнительная информация)$/i.test(line) ||
        (section !== 'skills' && /^[^:]{2,45}:$/.test(line)))
    )
      section = 'raw'

    if (section === 'jobs' || section === 'skills') {
      const position = positionLabel.exec(line)?.[1],
        dates = datesLabel.exec(line)?.[1]
      if (position || dates) {
        const current = job ?? startJob()
        if (position && !current.position) current.position = position
        else if (dates && !current.dates) current.dates = dates
        else current.bullets.push(item(line))
        continue
      }
      if (!match || match.section === 'jobs') {
        const next = lines[index + 1] ?? ''
        const third = lines[index + 2] ?? ''
        const entry = workEntry(
          line,
          heading(next) ? '' : next,
          heading(third) ? '' : third,
          section === 'jobs',
        )
        if (entry) {
          if (job && !job.dates && !job.bullets.length && !entry.job.company && !entry.job.position)
            job.dates = entry.job.dates
          else startJob(entry.job)
          index += entry.count - 1
          continue
        }
      }
    }
    const place =
      section === 'header' &&
      /^(.+?),\s*((?:GMT|UTC)\s*[+−-]\d{1,2}(?::\d{2})?|[A-Za-z_]+\/[A-Za-z_]+)$/.exec(line)
    if (place && !doc.location && !doc.timezone) {
      doc.location = place[1]
      doc.timezone = place[2]
      continue
    }
    if (section === 'location' || section === 'timezone') {
      doc[section] = [doc[section], line].filter(Boolean).join(', ')
      section = 'header'
    } else if (section === 'languages' || section === 'contacts') append(section, line)
    else if (section === 'header') {
      if (/@|https?:|\+?\d[\d ()-]{6}/i.test(line)) append('contacts', line)
      else if (!doc.name && line.length < 70 && /^[\p{L} .'-]+$/u.test(line) && !line.includes(':'))
        doc.name = line
      else if (
        !doc.role &&
        /engineer|developer|manager|designer|аналитик|разработчик|инженер/i.test(line)
      )
        doc.role = line
      else append('raw', line)
    } else if (section === 'skills') {
      const previous = doc.skills.at(-1)
      if (previous && !match && !/^[^:：]{1,45}[:：]/.test(line)) previous.text += '\n' + line
      else doc.skills.push(item(line))
    } else if (section === 'jobs') {
      const current = job ?? startJob()
      current.bullets.push(item(line.replace(/^[-•*]\s+/, '')))
    } else if (section === 'extras') doc.extras.at(-1)!.text += '\n' + line
    else if (section === 'education' || section === 'summary') append(section, line)
    else append('raw', line)
  }
  if (doc.skillMode === 'grouped') doc.skills = doc.skills.map(parseSkillGroup)
  return doc
}
