import { useRef } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import type { Item } from '../types'
import CompareSlider from './CompareSlider'
import { Icon } from './Icons'

interface Props {
  item: Item
  index: number
  total: number
  onPrev: () => void
  onNext: () => void
  onRemove: () => void
  onRetry: () => void
}

function statusText(item: Item): string {
  switch (item.status) {
    case 'queued':
      return 'En cola'
    case 'processing':
      return 'Recortando…'
    case 'error':
      return 'No se pudo recortar'
    case 'done':
      return item.mask ? `Recortada en ${(item.mask.ms / 1000).toFixed(1).replace('.', ',')} s` : 'Lista'
  }
}

export default function Stage({ item, index, total, onPrev, onNext, onRemove, onRetry }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const busy = item.status === 'queued' || item.status === 'processing'
  const focusable = item.status !== 'done'

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (total < 2) return
    const fromViewport = e.target === viewportRef.current
    const arrow = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (fromViewport || e.altKey)
    if (e.key === 'PageUp' || (arrow && e.key === 'ArrowLeft')) {
      e.preventDefault()
      onPrev()
    } else if (e.key === 'PageDown' || (arrow && e.key === 'ArrowRight')) {
      e.preventDefault()
      onNext()
    }
  }

  return (
    <section className="stage card" aria-label="Vista previa" onKeyDown={onKeyDown}>
      <div className="stage__head">
        <div className="stage__title">
          <h2 className="stage__name" title={item.name}>
            {item.name}
          </h2>
          <p className="stage__meta">
            {item.width}×{item.height} px · <span className={`stage__state stage__state--${item.status}`}>{statusText(item)}</span>
          </p>
        </div>
        <div className="stage__nav">
          {total > 1 ? (
            <>
              <button type="button" className="icon-btn icon-btn--small" onClick={onPrev} aria-label="Imagen anterior">
                <Icon name="chevLeft" size={18} />
              </button>
              <span className="stage__count" aria-live="polite">
                {index + 1} / {total}
              </span>
              <button type="button" className="icon-btn icon-btn--small" onClick={onNext} aria-label="Imagen siguiente">
                <Icon name="chevRight" size={18} />
              </button>
            </>
          ) : null}
          <button type="button" className="icon-btn icon-btn--small" onClick={onRemove} aria-label={`Quitar ${item.name}`} title="Quitar (Supr)">
            <Icon name="trash" size={17} />
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className="stage__viewport"
        tabIndex={focusable && total > 1 ? 0 : undefined}
        aria-label={focusable && total > 1 ? 'Imagen en pantalla. Usa las flechas para cambiar de imagen.' : undefined}
        style={{ '--ratio': item.width / item.height } as CSSProperties}
      >
        <CompareSlider key={item.id} item={item}>
          {busy ? (
            <div className="scan" role="status">
              <span className="scan__chip">
                <span className="scan__dot" aria-hidden="true" />
                {item.status === 'queued' ? 'En cola…' : 'Recortando…'}
              </span>
            </div>
          ) : null}
          {item.status === 'error' ? (
            <div className="stage__error" role="alert">
              <span className="stage__error-icon">
                <Icon name="alert" size={22} />
              </span>
              <p>{item.error ?? 'No se pudo recortar esta imagen.'}</p>
              <button type="button" className="btn btn--primary btn--small" onClick={onRetry}>
                <Icon name="retry" size={16} /> Reintentar
              </button>
            </div>
          ) : null}
        </CompareSlider>
      </div>
    </section>
  )
}
