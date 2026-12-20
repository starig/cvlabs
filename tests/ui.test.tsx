// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Provider } from 'react-redux'
import { Form } from '../src/features/Form'
import { empty } from '../src/domain/resume'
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
  expect(screen.queryByLabelText('Неразобранный текст')).toBeNull()
  const name = screen.getByRole('textbox', { name: 'Имя' })
  expect(name.getAttribute('aria-invalid')).toBe('true')
  fireEvent.change(name, { target: { value: 'Alex' } })
  expect(name.getAttribute('aria-invalid')).toBe('false')
  expect(screen.getByText('Сохранить резюме').hasAttribute('disabled')).toBe(false)
})

it('оставляет старый текст доступным в дополнениях без поля импорта', () => {
  const doc = { ...empty, raw: 'Старый текст' }
  let updated = doc
  const form = render(
    <Form
      doc={doc}
      change={(next) => {
        updated = next
      }}
    />,
  )
  expect(form.queryByLabelText('Неразобранный текст')).toBeNull()
  fireEvent.change(form.getByDisplayValue('Старый текст'), { target: { value: 'Правка' } })
  expect(updated.raw).toBe('')
  expect(updated.extras.map((item) => item.text)).toEqual(['Правка'])
})
