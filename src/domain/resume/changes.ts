import type { AnalysisInput, Recommendation, RequirementMatch } from '../analysis/types'
import type { ResumeDocument, Item } from '.'
export function suggest(input: AnalysisInput, matches: RequirementMatch[]) {
  const fields = input.resumeFields ?? []
  const byPath = new Map(fields.map((field) => [field.fieldPath, field]))
  const value = (path: string) => {
    const field = byPath.get(path)
    return field ? input.resumeText.slice(field.start, field.end) : ''
  }
  const results: Recommendation[] = []
  const ids = new Set<string>()
  for (const row of matches) {
    const { requirementId, label, kind, alternatives } = row.requirement
    function add(
      action: Recommendation['kind'],
      reason: string,
      target: string,
      after: string,
      confirmation: Recommendation['confirmation'] = 'apply',
      before = value(target),
    ) {
      const id = [requirementId, action, target].join(':')
      if (ids.has(id)) return
      ids.add(id)
      results.push({ id, kind: action, reason, target, before, after, confirmation, requirementId })
    }
    if (row.status === 'review') {
      add('review', row.reason, '', '', 'edit')
      continue
    }
    if (row.status === 'missing' || row.status === 'related') {
      if (kind === 'skill') {
        const target =
          fields.find(
            (field) => field.fieldPath.startsWith('skills.') && !field.fieldPath.endsWith('.title'),
          )?.fieldPath ?? 'skills.new'
        add(
          'skill',
          'Добавьте навык, только если владеете им.',
          target,
          [value(target), alternatives.length === 1 ? label : ''].filter(Boolean).join(', '),
          'skill',
        )
      } else add('experience', 'Уточните свой вклад в проект.', 'jobs', '', 'edit')
    }
    for (const proof of row.evidence) {
      const target = proof.fieldPath ?? '',
        before = value(target)
      if (
        target.startsWith('skills.') &&
        !target.endsWith('.title') &&
        row.status === 'matched' &&
        alternatives.length === 1 &&
        /^(js|ts|flutter_bloc|k8s)$/i.test(proof.quote)
      )
        add(
          'alias',
          'Раскройте сокращение из списка навыков.',
          target,
          before.slice(0, proof.start - byPath.get(target)!.start) +
            label +
            before.slice(proof.end - byPath.get(target)!.start),
        )
      if (!target.startsWith('jobs.')) continue
      const [, job] = target.split('.')
      const bullets = fields.filter(
        (field) =>
          field.fieldPath.startsWith('jobs.' + job + '.') &&
          !/\.(company|position|dates)$/.test(field.fieldPath),
      )
      if (!bullets.some((field) => field.fieldPath === target)) continue
      if (/^Managed application state with BLoC\.?$/i.test(before))
        add(
          'experience',
          'Уточните термин в описании проекта.',
          target,
          before.replace(/Managed application state/i, 'Implemented state management'),
        )
      if (bullets[0].fieldPath !== target)
        add(
          'reorder',
          'Поднимите достижение на первое место в этой компании.',
          target,
          before,
          'apply',
          before,
        )
    }
  }
  return results
}
export interface DocumentChange {
  id: string
  target: string
  before: string
  after: string
  version: number
  kind: Exclude<Recommendation['kind'], 'review'>
}
export function readValue(doc: ResumeDocument, change: DocumentChange) {
  const [group, parent, id] = change.target.split('.')
  if (group === 'summary') return doc.summary
  if (group === 'skills') return doc.skills.find((item) => item.id === parent)?.text ?? ''
  const bullets = doc.jobs.find((job) => job.id === parent)?.bullets
  return change.kind === 'reorder'
    ? (bullets?.map((item) => item.id).join(',') ?? '')
    : (bullets?.find((item) => item.id === id)?.text ?? '')
}
export function apply(doc: ResumeDocument, change: DocumentChange, reverse = false, force = false) {
  const current = readValue(doc, change),
    expected = reverse ? change.after : change.before,
    next = reverse ? change.before : change.after
  if (current === next || (!force && current !== expected)) return doc
  const [group, parent, id] = change.target.split('.')
  if (group === 'summary') return { ...doc, summary: next }
  function update(items: Item[], itemId: string) {
    if (!items.some((item) => item.id === itemId))
      return next ? [...items, { id: itemId, text: next }] : items
    if (!next && reverse && !change.before && itemId.startsWith('added-'))
      return items.filter((item) => item.id !== itemId)
    return items.map((item) => (item.id === itemId ? { ...item, text: next } : item))
  }
  if (group === 'skills') return { ...doc, skills: update(doc.skills, parent) }
  if (!doc.jobs.some((job) => job.id === parent)) return doc
  return {
    ...doc,
    jobs: doc.jobs.map((job) => {
      if (job.id !== parent) return job
      if (change.kind !== 'reorder') return { ...job, bullets: update(job.bullets, id) }
      const order = next.split(',')
      const bullets = [
        ...order.flatMap((key) => job.bullets.filter((item) => item.id === key)),
        ...job.bullets.filter((item) => !order.includes(item.id)),
      ]
      return { ...job, bullets }
    }),
  }
}
export function makeChange(
  doc: ResumeDocument,
  proposal: Recommendation,
  version: number,
  after: string,
  company: string,
): DocumentChange | null {
  if (proposal.kind === 'review' || !after.trim()) return null
  const change = {
    id: proposal.id,
    target: proposal.target,
    kind: proposal.kind,
    version,
    before: proposal.before,
    after,
  }
  if (change.target === 'skills.new') change.target = 'skills.added-' + version
  if (change.target === 'jobs') {
    const job = doc.jobs.find((job) => job.id === company)
    if (!job || job.bullets.some((item) => item.text.trim() === after.trim())) return null
    change.target = 'jobs.' + company + '.added-' + version
  }
  if (change.kind === 'reorder') {
    const bullet = change.target.split('.')[2]
    change.before = readValue(doc, change)
    change.after = [bullet, ...change.before.split(',').filter((key) => key !== bullet)].join(',')
  }
  return change
}
