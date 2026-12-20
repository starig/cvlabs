// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Provider } from 'react-redux'
import { App } from '../src/app/App'
import { createAppStore } from '../src/app/store'
it('редактор открывается по умолчанию', () => {
  render(
    <Provider store={createAppStore()}>
      <App />
    </Provider>,
  )
  expect(screen.queryByLabelText('Текст резюме')).toBeNull()
  expect(screen.queryByLabelText('Описание вакансии')).toBeNull()
  const name = screen.getByRole('textbox', { name: 'Имя' })
  expect(name.getAttribute('aria-invalid')).toBe('true')
  fireEvent.change(name, { target: { value: 'Alex' } })
  expect(name.getAttribute('aria-invalid')).toBe('false')
  expect(screen.getByText('Сохранить резюме').hasAttribute('disabled')).toBe(false)
})
