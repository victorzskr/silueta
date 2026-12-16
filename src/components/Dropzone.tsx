import { useState } from 'react'
import type { ChangeEvent, DragEvent } from 'react'
import { Icon } from './Icons'

interface Props {
  onFiles: (files: File[]) => void
  /** True while a file is being dragged anywhere over the window. */
  hot: boolean
  busy: boolean
  /** Cheap intent signal (hover / focus / drag) used to pre-warm the model. */
  onIntent: () => void
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.userAgent)

export default function Dropzone({ onFiles, hot, busy, onIntent }: Props) {
  const [over, setOver] = useState(false)

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    onFiles(Array.from(e.target.files ?? []))
    e.target.value = ''
  }
  const onDragLeave = (e: DragEvent<HTMLLabelElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
  }

  return (
    <label
      className={`dropzone${over ? ' is-over' : ''}${hot ? ' is-hot' : ''}${busy ? ' is-busy' : ''}`}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      onDragEnter={() => {
        setOver(true)
        onIntent()
      }}
      onDragLeave={onDragLeave}
      onDrop={() => setOver(false)}
    >
      <input className="sr-only" type="file" accept="image/*" multiple onChange={onChange} />
      <span className="dropzone__icon" aria-hidden="true">
        {busy ? <span className="spinner" /> : <Icon name="upload" size={28} />}
      </span>
      <span className="dropzone__title">{busy ? 'Preparando tus fotos…' : 'Suelta tus fotos aquí'}</span>
      <span className="dropzone__sub">
        o <span className="dropzone__link">elige archivos</span> de tu dispositivo
      </span>
      <span className="dropzone__hint">
        También puedes pegarlas con <kbd>{isMac ? '⌘' : 'Ctrl'}</kbd> + <kbd>V</kbd> · JPG, PNG, WebP · varias a la vez
      </span>
    </label>
  )
}
