import type { Job } from '.'

type WorkFields = Pick<Job, 'company' | 'position' | 'dates'>
export const workLabel =
  /^(?:место работы|работодатель|компания|организация|company|employer)\s*[:：]\s*(.+)$/i
export const positionLabel = /^(?:должность|роль|position|role|job title)\s*[:：]\s*(.+)$/i
export const datesLabel = /^(?:даты|период(?: работы)?|dates|period)\s*[:：]\s*(.+)$/i
const role =
  /\b(?:developer|engineer|designer|architect|analyst|manager|lead|tester|consultant|intern|programmer|qa|devops)\b|разработчик|инженер|аналитик|менеджер|программист|дизайнер|тестировщик|руководитель|архитектор|тимлид/i
const period =
  /^(?:(?:\p{L}{3,12}\.?|[01]?\d[./])\s*)?(?:19|20)\d{2}(?:\s*г\.?)?\s*(?:[-–—−]|to|по)\s*(?:(?:(?:\p{L}{3,12}\.?|[01]?\d[./])\s*)?(?:19|20)\d{2}|present|current|now|today|настоящее время|н\.\s?в\.?|сейчас|сегодня|наст\.\s?время|по настоящее время)(?:\s.*)?$/iu
const separator = /\s*[|•]\s*|\s+[-–—]\s+/
const employerAndRole = /^(.+?)(?:\s*[|•]\s*|\s+[-–—]\s+)(.+?)(?:\s*[|•]\s*|\s+[-–—]\s+)(.*\d{4}.*)$/
const plausible = (value: string) =>
  value.length > 0 && value.length < 100 && !/^[-•*–]|[:：.!?]$|\d{4}|https?:|@/.test(value)
const isPeriod = (value: string) => period.test(value.replace(/\s+/g, ' '))
const isRole = (value: string) => plausible(value) && role.test(value)
function fields(first: string, second: string, dates: string): WorkFields {
  return isRole(first) && !isRole(second)
    ? { company: second, position: first, dates }
    : { company: first, position: second, dates }
}

// Read adjacent lines before assigning the possible employer to the skills list.
export function workEntry(line: string, next: string, third: string, inWork: boolean) {
  const combined = employerAndRole.exec(line)
  if (combined && !/^[-•*]/.test(line) && !isPeriod(line)) {
    return { count: 1, job: fields(combined[1], combined[2], combined[3]) }
  }
  const parts = line.split(separator)
  if (parts.length === 2 && isPeriod(next) && (inWork || parts.some(isRole))) {
    return { count: 2, job: fields(parts[0], parts[1], next) }
  }
  if (isPeriod(line)) {
    if (plausible(next) && plausible(third) && (isRole(next) || isRole(third))) {
      return { count: 3, job: fields(next, third, line) }
    }
    return { count: 1, job: fields('', '', line) }
  }
  if (!plausible(line)) return
  if (isPeriod(third) && plausible(next) && (isRole(next) || isRole(line))) {
    return { count: 3, job: fields(line, next, third) }
  }
  if (isPeriod(next) && isRole(third)) return { count: 3, job: fields(line, third, next) }
  if (isPeriod(next) && (isRole(line) || inWork)) {
    return { count: 2, job: fields(line, '', next) }
  }
  if (inWork && plausible(next) && isRole(next) && !isRole(line)) {
    return { count: 2, job: fields(line, next, '') }
  }
}
