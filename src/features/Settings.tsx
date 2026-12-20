import { useConfirmation } from '../components/ui/confirmation'
import { mode, permission, remember } from '../adapters/analytics'
import { analyticsEnabled } from '../app/store'
import { useEffect, useState, useRef } from 'react'
import { Settings2 } from 'lucide-react'
import { useAppSelector, useAppDispatch, erase, saving } from '../app/store'
export function Settings() {
  const ask = useConfirmation()
  const dialog = useRef<HTMLDialogElement>(null)
  const { save, warning, clearing } = useAppSelector((state) => state.preferences),
    dispatch = useAppDispatch()
  const [decision, setDecision] = useState(() => (mode === 'vercel' ? permission() : null))
  const closingAfterErase = useRef(false)
  useEffect(() => {
    if (closingAfterErase.current && !clearing) {
      closingAfterErase.current = false
      dialog.current?.close()
    }
  }, [clearing])
  function choose(value: string) {
    remember(value)
    setDecision(value)
    dispatch(analyticsEnabled(value === 'yes'))
  }
  const controls = (
    <div className="my-3">
      <b>Добровольная статистика · Vercel</b>
      <p>
        С разрешения учитываем действия без текстов и файлов. Посещаемость считается по дням. Отзыв не
        удалит уже отправленные данные.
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
      {mode === 'vercel' && !decision && controls}
      {warning && (
        <p role="alert">
          Нет доступа к хранилищу. Работаем в памяти. Проверьте сохранённые данные браузера.
        </p>
      )}
      <dialog
        ref={dialog}
        onCancel={(event) => {
          if (clearing) event.preventDefault()
        }}
      >
        <fieldset disabled={clearing}>
          <h2>Настройки</h2>
          <label className="flex items-center gap-3">
            <input
              className="w-5"
              type="checkbox"
              checked={save}
              onChange={async () => {
                if (
                  !save ||
                  (await ask({
                    title: 'Отключить автосохранение?',
                    description:
                      'Автосохранённые черновик и вакансия будут удалены из хранилища. Сохранённые резюме останутся.',
                    action: 'Отключить',
                    destructive: true,
                  }))
                )
                  dispatch(saving(!save))
              }}
            />
            Автосохранение черновика и вакансии
          </label>
          <p>
            Резюме, сохранённые кнопкой «Сохранить резюме», хранятся отдельно. На общем устройстве другие
            пользователи этого профиля браузера смогут прочитать документы.
          </p>
          {mode === 'vercel' && controls}
          {mode === 'posthog' && (
            <div className="my-3">
              <b>Статистика · PostHog EU</b>
              <p>
                Автоматически учитываем действия в приложении без содержимого резюме, вакансий и файлов.
                При перезагрузке страницы идентификатор меняется.
              </p>
            </div>
          )}
          <div className="row mt-5">
            <button
              onClick={async () => {
                if (
                  await ask({
                    title: 'Удалить все данные?',
                    description:
                      'Из этого браузера будут удалены все резюме, черновик, вакансия и настройки cvlabs. Отменить удаление нельзя.',
                    action: 'Удалить всё',
                    destructive: true,
                  })
                ) {
                  closingAfterErase.current = true
                  remember('')
                  setDecision(null)
                  dispatch(erase())
                  if (mode === 'posthog') dispatch(analyticsEnabled(true))
                }
              }}
            >
              {clearing ? 'Удаляем данные…' : 'Удалить все данные'}
            </button>
            <button onClick={() => dialog.current?.close()}>Закрыть</button>
          </div>
        </fieldset>
      </dialog>
    </>
  )
}
