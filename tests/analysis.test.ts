import { it, expect } from 'vitest'
import { analyzeResume } from '../src/domain/analysis'
import { skills, validate } from '../src/data/skills'
import { demo } from '../src/data/demo'
import { pairs } from './fixtures/pairs'
it.each(pairs)('%s vs %s', (resumeText, vacancyText, status) => {
  const { matches } = analyzeResume({ resumeText, vacancyText })
  expect(matches).toHaveLength(1)
  expect(matches[0].status).toBe(status)
  for (const item of [...matches[0].requirement.evidence, ...matches[0].evidence])
    expect((item.source === 'vacancy' ? vacancyText : resumeText).slice(item.start, item.end)).toBe(
      item.quote,
    )
})
it('weights', () => {
  expect(analyzeResume(demo)).toMatchObject({ coveragePercent: 75, evaluatedCount: 4, reviewCount: 1 })
  expect(
    analyzeResume({ ...demo, resumeText: demo.resumeText + ' State management' }).coveragePercent,
  ).toBe(90)
})
it('markers', () => {
  const result = analyzeResume({
    ...demo,
    vacancyText:
      'Желательно\nDart\nТребования\nFlutter and Dart\nKotlin не требуется\nSwift not required\nБонусы\nJava',
  })
  expect(result.evaluatedCount).toBe(2)
  expect(result.matches[0].possible).toBe(3)
  expect(result.matches[0].requirement.evidence.length).toBe(2)
})
it('constraints', () => {
  expect(analyzeResume({ ...demo, vacancyText: '5+ years of Flutter' })).toMatchObject({
    reviewCount: 1,
    coveragePercent: 100,
  })
  expect(analyzeResume({ ...demo, vacancyText: 'Unknown' }).coveragePercent).toBeNull()
})
it('dictionary', () => {
  expect(skills.length).toBeGreaterThanOrEqual(80)
  expect(() => validate([...skills, skills[0]])).toThrow()
})
it('перенос слова, локальный приоритет и заголовок', () => {
  const result = analyzeResume({
    resumeText: 'React Native',
    vacancyText: 'Flutter Developer\nRequirements\nNice to have: Swift\nReact\nNative\nUnknown required',
  })
  expect(result.matches.map((row) => row.possible)).toEqual([1, 3, 0])
  expect(result.matches[1].requirement.evidence[0].quote).toBe('React\nNative')
})
