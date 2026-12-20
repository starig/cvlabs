// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { getVisitorId } from '../src/adapters/analytics'
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})
it('заменяет некорректное значение случайным UUID и повторно использует его', () => {
  localStorage.setItem('resume-tailor:visitor', 'private@example.org')
  const id = getVisitorId()
  expect(id).toMatch(/^[a-f0-9-]{36}$/)
  expect(getVisitorId()).toBe(id)
})
it('при блокировке хранилища выдаёт временный идентификатор', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new Error('blocked')
    },
  })
  expect(getVisitorId()).not.toBe(getVisitorId())
})
