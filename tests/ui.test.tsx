// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Provider } from 'react-redux'
import { App } from '../src/app/App'
import { createAppStore } from '../src/app/store'
it('пример заполняет поля', () => {
  render(
    <Provider store={createAppStore()}>
      <App />
    </Provider>,
  )
  const button = screen.getByText('Сравнить') as HTMLButtonElement
  expect(button.disabled).toBe(true)
  fireEvent.click(screen.getByText('Открыть пример'))
  expect(button.disabled).toBe(false)
})
