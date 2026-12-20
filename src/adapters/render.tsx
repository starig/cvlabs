import { jobDates } from '../domain/resume/period'
import { commaList } from '../domain/resume/skills'
import { safeHref } from '../domain/resume/links'
import { Document, Page, Text, Link, Font, pdf } from '@react-pdf/renderer'
import type { ResumeDocument } from '../domain/resume'
Font.register({
  family: 'Roboto',
  fonts: [
    { src: '/fonts/Roboto_400Regular.ttf' },
    { src: '/fonts/Roboto_700Bold.ttf', fontWeight: 700 },
  ],
})
Font.registerHyphenationCallback((word) => [word])
const lines = (value: string) => value.trim().replace(/(\S{40})(?=\S)/gu, '$1\n')
function linked(text: string, url: string, contact = false) {
  const href = safeHref(url, contact)
  return href ? (
    <Link src={href} style={{ color: '#3449a5', textDecoration: 'underline' }}>
      {lines(text)}
    </Link>
  ) : (
    lines(text)
  )
}
export function renderPdf(doc: ResumeDocument, language: 'ru' | 'en') {
  const languagesLabel = language === 'ru' ? 'Языки' : 'Languages'
  const place = [doc.location.trim(), doc.timezone.trim()].filter(Boolean).join(', ')
  const contacts = doc.contacts
    .split(/[\r\n]+/)
    .map((value) =>
      value
        .trim()
        .replace(/^,+|,+$/g, '')
        .trim(),
    )
    .filter(Boolean)
    .join(', ')
  const links = doc.contactLinks.filter((item) => item.text.trim())
  const headings =
    language === 'ru'
      ? ['О себе', 'Навыки', 'Опыт работы', 'Образование']
      : ['Summary', doc.skillMode === 'list' ? 'Skill' : 'Skills', 'Experience', 'Education']
  function section(index: number, filled: boolean) {
    return filled ? (
      <Text
        minPresenceAhead={36}
        style={{
          color: '#364583',
          fontWeight: 700,
          fontSize: 13,
          lineHeight: 1.4,
          marginTop: 12,
          marginBottom: 4,
        }}
      >
        {headings[index]}
      </Text>
    ) : null
  }
  const jobs = doc.jobs
    .map((job) => ({
      id: job.id,
      company: job.company.trim(),
      companyUrl: job.companyUrl,
      title: [job.position, jobDates(job, language)].filter((value) => value.trim()).join(' | '),
      bullets: job.bullets.filter((item) => item.text.trim()),
    }))
    .filter((job) => job.company || job.title || job.bullets.length)
  const skills = doc.skills.filter((item) => item.text.trim())
  return pdf(
    <Document>
      <Page
        size="A4"
        style={{ padding: 51, fontFamily: 'Roboto', fontSize: 10.5, lineHeight: 1.42, color: '#182032' }}
      >
        <Text style={{ fontSize: 21, lineHeight: 1.35, marginBottom: 4, fontWeight: 700 }}>
          {lines(doc.name)}
        </Text>
        {doc.role.trim() && (
          <Text style={{ fontSize: 13, lineHeight: 1.4, marginBottom: 4, fontWeight: 700 }}>
            {lines(doc.role)}
          </Text>
        )}
        {place && <Text>{lines(place)}</Text>}
        {(contacts || links.length > 0) && (
          <Text>
            {lines(contacts)}
            {links.map((link, index) => (
              <Text key={link.id}>
                {contacts || index > 0 ? ', ' : ''}
                {linked(link.text, link.url, true)}
              </Text>
            ))}
          </Text>
        )}
        {doc.languages.trim() && (
          <Text>
            {languagesLabel}: {lines(doc.languages)}
          </Text>
        )}
        {section(0, !!doc.summary.trim())}
        {doc.summary.trim() && <Text>{lines(doc.summary)}</Text>}
        {section(1, !!skills.length)}
        {doc.skillMode === 'list'
          ? skills.length > 0 && <Text>{lines(commaList(skills.map((item) => item.text)))}</Text>
          : skills.map((item) => (
              <Text key={item.id}>
                {item.title?.trim() && <Text style={{ fontWeight: 700 }}>{lines(item.title)}: </Text>}
                {lines(item.text)}
              </Text>
            ))}
        {section(2, !!jobs.length)}
        {jobs.flatMap((job) => [
          job.company || job.title ? (
            <Text
              key={job.id}
              minPresenceAhead={job.bullets.length ? 18 : 0}
              style={{ marginTop: 4, fontWeight: 700 }}
            >
              {job.company && linked(job.company, job.companyUrl)}
              {job.company && job.title ? ' | ' : ''}
              {lines(job.title)}
            </Text>
          ) : null,
          ...job.bullets.map((item) => <Text key={job.id + '-' + item.id}>• {lines(item.text)}</Text>),
        ])}
        {section(3, !!doc.education.trim())}
        {doc.education.trim() && <Text>{lines(doc.education)}</Text>}
        {doc.extras
          .concat({ id: 'raw', text: doc.raw })
          .filter((item) => item.text.trim())
          .map((item) => (
            <Text key={item.id} style={{ marginTop: 10 }}>
              {lines(item.text)}
            </Text>
          ))}
      </Page>
    </Document>,
  ).toBlob()
}
