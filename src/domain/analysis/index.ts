import { suggest } from '../resume/changes'
import { skills } from '../../data/skills'
import { constraint, duties, ignore, negative, preferred, required, standard } from '../../data/rules'
import type {
  AnalysisInput,
  AnalysisResult,
  Priority,
  Requirement,
  RequirementMatch,
  TextEvidence,
} from './types'
export * from './types'
const weights = { required: 3, standard: 2, preferred: 1 }
const aliases = new Map(
  skills.flatMap((skill) => skill.aliases.map((alias) => [alias.toLowerCase(), skill] as const)),
)
const pattern = new RegExp(
  '(?<![\\p{L}\\p{N}_])(?:' +
    [...aliases.keys()]
      .sort((left, right) => right.length - left.length)
      .map((alias) => alias.replace(/[.+]/g, '\\$&').replaceAll(' ', '\\s+'))
      .join('|') +
    ')(?![\\p{L}\\p{N}_+#])',
  'giu',
)
function parse(
  text: string,
  source: TextEvidence['source'],
  fields: AnalysisInput['resumeFields'] = [],
) {
  const normalized = text.replace(/[Ａ-Ｚａ-ｚ０-９＋＃]/g, (char) => char.normalize('NFKC'))
  function evidence(start: number, end: number): TextEvidence {
    return {
      source,
      start,
      end,
      quote: text.slice(start, end),
      fieldPath: fields.find((field) => field.start <= start && start < field.end)?.fieldPath,
    }
  }
  const hits = Array.from(normalized.matchAll(pattern), (match) => {
    const alias = match[0].toLowerCase().replace(/\s+/g, ' ')
    return {
      alias,
      skill: aliases.get(alias)!,
      proof: evidence(match.index, match.index + match[0].length),
    }
  })
  let covered = 0
  let priority: Priority = 'standard',
    skip = false,
    inSkills = false,
    index = 0
  const rows = []
  for (const line of normalized.matchAll(/[^\r\n;•]+/g)) {
    if (line.index + line[0].length <= covered) continue
    const rawLine = line[0].slice(Math.max(0, covered - line.index))
    const body = rawLine.trim().replace(/^[-*–]\s*/, '')
    if (!body) continue
    const start = Math.max(line.index, covered) + rawLine.indexOf(body),
      end = start + body.length
    const terms = []
    while (index < hits.length && hits[index].proof.start < end) {
      const hit = hits[index++]
      covered = hit.proof.end
      const context = body
        .slice(0, hit.proof.start - start)
        .split(/,|\bbut\b| но /i)
        .at(-1)!
      if (
        negative.test(context) ||
        /^\s*(?:is )?(?:not required|не требуется)/i.test(normalized.slice(hit.proof.end, end))
      )
        continue
      if (
        /^(go|r|c|js|ts)$/.test(hit.alias) &&
        (/go (?:to|for|ahead|live|home|out|back|through)\b|vitamin c|plan c|grade c/i.test(body) ||
          !(
            hits.length > 1 ||
            required.test(text) ||
            /skills|навыки|stack|developer|programming|language|backend|разработ|опыт|код/i.test(text) ||
            (body.toLowerCase() === hit.alias && body !== 'go')
          ))
      )
        continue
      terms.push(hit)
    }
    const marker = (value: string) =>
      preferred.test(value)
        ? 'preferred'
        : required.test(value)
          ? 'required'
          : standard.test(value)
            ? 'standard'
            : undefined
    const heading = body.split(':')[0],
      section = marker(heading)
    if (source === 'vacancy') {
      if (ignore.test(body)) skip = true
      if (
        start === 0 &&
        /developer|engineer|разработчик|инженер/i.test(body) &&
        !section &&
        /\n/.test(text) &&
        !constraint.test(body)
      )
        continue
      if (
        section &&
        !terms.length &&
        !negative.test(body) &&
        /^(?:(?:technical|job|key|основные|обязательные) )?(?:requirements|must.have|mandatory|required|nice.to.have|preferred|optional|responsibilities|duties|what you.ll do|требования|обязательно|мы ожидаем|что нужно|необходимо|желательно|будет плюсом|преимуществом будет|приветствуется|обязанности|задачи|чем предстоит заниматься)[: ]*$/i.test(
          body,
        )
      ) {
        priority = section
        skip = false
        continue
      }
      if (section && body.includes(':')) skip = false
      if (skip && !section) continue
    }
    if (/^(skills|навыки|ключевые навыки)/i.test(body)) inSkills = true
    if (/^(experience|опыт|projects|проекты|образование|education|summary)/i.test(body)) inSkills = false
    const proof = evidence(start, Math.max(covered, end))
    const actions = duties.filter(
      ([, verb, object]) => !negative.test(body) && verb.test(body) && object.test(body),
    )
    rows.push({
      body,
      terms,
      proof,
      actions,
      priority: marker(body) ?? priority,
      inSkills: proof.fieldPath ? proof.fieldPath.startsWith('skills') : inSkills,
    })
  }
  return rows
}
export function analyzeResume(input: AnalysisInput): AnalysisResult {
  const resume = parse(input.resumeText, 'resume', input.resumeFields).filter(
    (row) =>
      !/^(?:location|timezone|languages|contacts|contactLinks)(?:\.|$)/.test(row.proof.fieldPath ?? ''),
  )
  const mentions = resume.flatMap((row) =>
    row.terms.map((term) => ({ ...term, inSkills: row.inSkills })),
  )
  const requirements = new Map<string, Requirement>()
  for (const row of parse(input.vacancyText, 'vacancy')) {
    const { priority, body, proof } = row
    function add(kind: Requirement['kind'], alternatives: string[]) {
      const requirementId = kind + ':' + [...alternatives].sort().join('|')
      const previous = requirements.get(requirementId)
      if (previous) {
        previous.evidence.push(proof)
        if (weights[priority] > weights[previous.priority]) previous.priority = priority
      } else
        requirements.set(requirementId, {
          kind,
          priority,
          requirementId,
          label: alternatives.join(' / '),
          alternatives,
          evidence: [proof],
        })
    }
    for (const [name] of row.actions) add('responsibility', [name])
    const terms = row.terms.filter(
      (term) => !row.actions.some((action) => action[3].some((key) => key === term.skill.key)),
    )
    const logic = terms
      .slice(1)
      .map((term, index) =>
        body.slice(terms[index].proof.end - proof.start, term.proof.start - proof.start).trim(),
      )
    const either = logic.some((separator) => /^(,?\s*or|или|либо|\/)$/i.test(separator))
    const ambiguous = either && logic.some((separator) => !/^,?\s*(or|или|либо|\/)?$/i.test(separator))
    const keys = [...new Set(terms.map((term) => term.skill.key))]
    if (!ambiguous) {
      if (either) add('skill', keys)
      else keys.forEach((key) => add('skill', [key]))
    }
    if (
      ambiguous ||
      (!negative.test(body) &&
        (constraint.test(body) ||
          (!terms.length && !row.actions.length && !/^(experience|skills|опыт)$/i.test(body))))
    )
      add('constraint', [proof.quote])
  }
  let total = 0,
    earned = 0,
    reviewCount = 0
  const matches: RequirementMatch[] = Array.from(requirements.values(), (requirement) => {
    const { kind, alternatives, priority } = requirement
    const direct =
      kind === 'skill' ? mentions.filter((term) => alternatives.includes(term.skill.key)) : []
    const related =
      kind === 'skill'
        ? mentions.filter((term) => term.skill.links.some((link) => alternatives.includes(link)))
        : []
    const found = direct.length ? direct : related
    const evidence =
      kind === 'skill'
        ? found.map((term) => term.proof)
        : kind === 'constraint'
          ? []
          : resume
              .filter(
                (row) => !row.inSkills && row.actions.some(([name]) => alternatives.includes(name)),
              )
              .map((row) => row.proof)
    const status =
      kind === 'constraint'
        ? 'review'
        : !evidence.length
          ? 'missing'
          : kind === 'skill' && !direct.length
            ? 'related'
            : 'matched'
    const reason = {
      review: 'Нужно проверить вручную',
      missing: 'В резюме нет подтверждения',
      matched:
        kind === 'skill' ? 'Совпадение термина или его варианта' : 'Действие и объект найдены вместе',
      related: related[0]?.skill.key + ' → ' + requirement.label + ' (смежный навык)',
    }[status]
    if (status === 'review') reviewCount++
    const possible = status === 'review' ? 0 : weights[priority],
      points = possible * { matched: 1, related: 0.5, missing: 0, review: 0 }[status]
    total += possible
    earned += points
    return {
      requirement,
      evidence,
      status,
      reason,
      points,
      possible,
      skillsOnly: kind === 'skill' && !!found.length && found.every((term) => term.inSkills),
    }
  })
  const evaluatedCount = matches.length - reviewCount
  return {
    matches,
    evaluatedCount,
    reviewCount,
    coveragePercent: total ? Math.round((100 * earned) / total) : null,
    recommendations: suggest(input, matches),
    warnings: evaluatedCount < 3 ? ['Мало требований. Сверьте с оригиналом вакансии.'] : [],
  }
}
