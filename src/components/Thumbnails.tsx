import { useRef } from 'react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import type { Item } from '../types'
import { Icon } from './Icons'
import PreviewCanvas from './PreviewCanvas'

interface Props {
  items: Item[]
  selectedId: string | null
  pending: number
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onFiles: (files: File[]) => void
}

const LABEL: Record<Item['status'], string> = {
  queued: 'en cola',
  processing: 'recortando',
  done: 'lista',
  error: 'con error',
}

function Badge({ status }: { status: Item['status'] }) {
  return (
    <span className={`badge badge--${status}`} aria-hidden="true">
      {status === 'done' ? <Icon name="check" size={11} /> : null}
      {status === 'error' ? <Icon name="alert" size={11} /> : null}
      {status === 'processing' ? <span className="badge__spin" /> : null}
    </span>
  )
}

export default function Thumbnails({ items, selectedId, pending, onSelect, onRemove, onFiles }: Props) {
  const listRef = useRef<HTMLUListElement>(null)

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    onFiles(Array.from(e.target.files ?? []))
    e.target.value = ''
  }

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[data-thumb]') ?? [])
    const i = buttons.findIndex((b) => b === document.activeElement)
    if (i < 0) return
    e.preventDefault()
    const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length]
    next.focus()
    onSelect(next.dataset.id ?? '')
  }

  return (
    <nav className="thumbs" aria-label="Tus imágenes">
      <ul ref={listRef} className="thumbs__list" onKeyDown={onKeyDown}>
        {items.map((item) => (
          <li key={item.id} className="thumb-wrap">
            <button
              type="button"
              data-thumb
              data-id={item.id}
              className={`thumb${item.id === selectedId ? ' is-selected' : ''}`}
              onClick={() => onSelect(item.id)}
              aria-current={item.id === selectedId ? 'true' : undefined}
              aria-label={`${item.name}, ${LABEL[item.status]}`}
            >
              <PreviewCanvas item={item} mode="result" className="thumb__img" />
              <Badge status={item.status} />
            </button>
            <button type="button" className="thumb__remove" onClick={() => onRemove(item.id)} aria-label={`Quitar ${item.name}`}>
              <Icon name="x" size={14} />
            </button>
          </li>
        ))}
        {Array.from({ length: pending }, (_, i) => (
          <li key={`pending-${i}`} className="thumb-wrap" aria-hidden="true">
            <span className="thumb thumb--skeleton" />
          </li>
        ))}
        <li className="thumb-wrap">
          <label className="thumb thumb--add">
            <input className="sr-only" type="file" accept="image/*" multiple onChange={onChange} />
            <Icon name="plus" size={22} />
            <span>Añadir más</span>
          </label>
        </li>
      </ul>
    </nav>
  )
}
