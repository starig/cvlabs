import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { CircleHelp, TriangleAlert } from 'lucide-react'

type Question = { title: string; description: string; action: string; destructive?: boolean }
type Ask = (question: Question) => Promise<boolean>
const Confirmation = createContext<Ask | null>(null)

export function useConfirmation() {
  const ask = useContext(Confirmation)
  if (!ask) throw new Error('ConfirmationProvider missing')
  return ask
}

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const [question, setQuestion] = useState<Question | null>(null)
  const pending = useRef<((accepted: boolean) => void) | null>(null)
  const ask = useCallback<Ask>(
    (next) =>
      new Promise<boolean>((resolve) => {
        if (pending.current) return resolve(false)
        pending.current = resolve
        setQuestion(next)
      }),
    [],
  )
  function finish(accepted: boolean) {
    dialog.current?.close()
    pending.current?.(accepted)
    pending.current = null
    setQuestion(null)
  }
  useEffect(() => {
    if (!question) return
    dialog.current?.showModal()
    cancelButton.current?.focus()
    const cancel = () => finish(false)
    window.addEventListener('popstate', cancel)
    return () => window.removeEventListener('popstate', cancel)
  }, [question])
  return (
    <Confirmation.Provider value={ask}>
      {children}
      {question && (
        <dialog
          ref={dialog}
          role="alertdialog"
          aria-labelledby="confirmation-title"
          aria-describedby="confirmation-description"
          onCancel={(event) => {
            event.preventDefault()
            finish(false)
          }}
          className="max-w-md p-0! shadow-2xl! backdrop:bg-slate-950/45! backdrop:backdrop-blur-xs"
        >
          <div className="flex items-start gap-4 p-5 sm:p-6">
            <span
              aria-hidden="true"
              className={
                'grid size-10 shrink-0 place-items-center rounded-full ' +
                (question.destructive ? 'bg-red-50 text-red-700' : 'bg-violet-50 text-violet-700')
              }
            >
              {question.destructive ? <TriangleAlert /> : <CircleHelp />}
            </span>
            <div className="min-w-0">
              <h2 id="confirmation-title" className="mb-2! text-lg! leading-snug!">
                {question.title}
              </h2>
              <p
                id="confirmation-description"
                className="max-h-[40dvh] overflow-y-auto whitespace-pre-wrap"
              >
                {question.description}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:px-6">
            <button ref={cancelButton} onClick={() => finish(false)}>
              Отмена
            </button>
            <button
              className={
                question.destructive
                  ? 'border-0! bg-red-700! text-white! hover:bg-red-800!'
                  : 'primary py-2! px-4!'
              }
              onClick={() => finish(true)}
            >
              {question.action}
            </button>
          </div>
        </dialog>
      )}
    </Confirmation.Provider>
  )
}
