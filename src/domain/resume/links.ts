import type { ResumeDocument } from '.'

export function safeHref(value: string, contact = false): string | undefined {
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 2048 || /[\s\\]|\p{Cc}/u.test(trimmed)) return
  if (contact && /^mailto:[^@?&#:]+@[^@?&#:]+\.[^@?&#:]+$/i.test(trimmed)) return trimmed
  if (contact && /^tel:\+?[\d().-]+$/i.test(trimmed)) return trimmed
  const address = /^https?:\/\//i.test(trimmed) ? trimmed : 'https://' + trimmed
  if (!/^https?:\/\/[^/:?#]/i.test(address)) return
  try {
    const url = new URL(address)
    if (
      !url.hostname.includes('.') ||
      url.username ||
      url.password ||
      url.hostname.startsWith('.') ||
      url.hostname.endsWith('.')
    )
      return
    return url.href
  } catch {
    return
  }
}

export function linkProblem(doc: ResumeDocument) {
  for (const link of doc.contactLinks) {
    if (!link.text.trim() || !safeHref(link.url, true))
      return 'Укажите подпись и корректный адрес контактной ссылки или удалите её.'
  }
  for (const job of doc.jobs) {
    if (job.companyUrl.trim() && (!job.company.trim() || !safeHref(job.companyUrl)))
      return 'Проверьте название и адрес сайта компании.'
  }
  return ''
}
