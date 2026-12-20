import { holdout } from './fixtures/holdout'
import { it, expect } from 'vitest'
import { analyzeResume } from '../src/domain/analysis'
it('отложенная синтетическая разметка', () => {
  let correct = 0,
    total = 0,
    expected = 0,
    falseMatches = 0
  for (const [resumeText, vacancyText, labels, positive] of holdout) {
    const { matches } = analyzeResume({ resumeText, vacancyText })
    expected += labels.length
    for (const row of matches) {
      const { priority, label, kind } = row.requirement
      if (row.status === 'matched' && !positive.includes(label)) falseMatches++
      if (priority !== 'required' || kind !== 'skill') continue
      total++
      if (labels.includes(label)) correct++
    }
  }
  expect({ correct, total, expected, falseMatches }).toEqual({
    correct: 22,
    total: 22,
    expected: 24,
    falseMatches: 0,
  })
})
