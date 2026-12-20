import { mode, permission, remember } from '../adapters/analytics'
import { consent } from '../app/store'
import { useState } from 'react'
import { useRef } from 'react'
import { Settings2 } from 'lucide-react'
import { useAppSelector, useAppDispatch, erase, saving } from '../app/store'
export function Settings() {
  const dialog = useRef<HTMLDialogElement>(null)
  const { save, warning } = useAppSelector((state) => state.preferences),
    dispatch = useAppDispatch()
  const [decision, setDecision] = useState(permission)
  function choose(value: string) {
    remember(value)
    setDecision(value)
    dispatch(consent(value === 'yes'))
  }
  const controls = (
    <div className="my-3">
      <b>Добровольная статистика · {mode === 'posthog' ? 'PostHog EU' : 'Vercel'}</b>
      <p>
        С разрешения учитываем действия без текстов и файлов.{' '}
        {mode === 'posthog'
          ? 'Сохраним случайный идентификатор браузера.'
          : 'Посещаемость считается по дням.'}{' '}
        Отзыв не удалит уже отправленные данные.
      </p>
      <div className="flex gap-2 mt-2">
        <button aria-pressed={decision === 'yes'} onClick={() => choose('yes')}>
          Разрешить
        </button>
        <button aria-pressed={decision === 'no'} onClick={() => choose('no')}>
          Отказаться
        </button>
      </div>
    </div>
  )
  return (
    <>
      <button aria-label="Настройки" onClick={() => dialog.current?.showModal()}>
        <Settings2 />
      </button>
      {mode !== 'off' && !decision && controls}
      {warning && (
        <p role="alert">
          Нет доступа к хранилищу. Работаем в памяти. Проверьте сохранённые данные браузера.
        </p>
      )}
      <dialog ref={dialog}>
        <h2>Настройки</h2>
        <label className="flex items-center gap-3">
          <input
            className="w-5"
            type="checkbox"
            checked={save}
            onChange={() => {
              if (!save || confirm('Удалить сохранённую копию? Вкладка останется открытой.'))
                dispatch(saving(!save))
            }}
          />
          Сохранять на этом устройстве
        </label>
        <p>На общем устройстве другие пользователи этого профиля браузера смогут прочитать документы.</p>
        {mode !== 'off' && controls}
        <div className="row mt-5">
          <button
            onClick={() => {
              if (confirm('Удалить все данные приложения с устройства и очистить вкладку?')) {
                dialog.current?.close()
                remember('')
                setDecision(null)
                dispatch(erase())
              }
            }}
          >
            Удалить все данные
          </button>
          <button onClick={() => dialog.current?.close()}>Закрыть</button>
        </div>
      </dialog>
    </>
  )
}
