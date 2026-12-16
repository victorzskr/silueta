import { useCallback, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ToastContext } from '../state/toast'
import type { ToastApi, ToastKind } from '../state/toast'
import { Icon } from './Icons'

interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

const MAX_TOASTS = 3
const DURATION = 3800

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(0)

  const show = useCallback<ToastApi['show']>((message, kind = 'info') => {
    const id = (nextId.current += 1)
    setToasts((list) => [...list.slice(-(MAX_TOASTS - 1)), { id, message, kind }])
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === 'error' ? DURATION + 2200 : DURATION)
  }, [])

  const api = useMemo<ToastApi>(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="region" aria-label="Notificaciones">
        <ul aria-live="polite" aria-relevant="additions text">
          {toasts.map((t) => (
            <li key={t.id} className={`toast toast--${t.kind}`}>
              <span className="toast__icon">
                <Icon name={t.kind === 'success' ? 'check' : t.kind === 'error' ? 'alert' : 'sparkles'} size={18} />
              </span>
              <span>{t.message}</span>
            </li>
          ))}
        </ul>
      </div>
    </ToastContext.Provider>
  )
}
