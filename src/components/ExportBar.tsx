import { useState } from 'react'
import { copyImageToClipboard, downloadAll, downloadBlob, outputName } from '../lib/image'
import { batchNames, nextPaint, renderItem } from '../state/exporting'
import { useToast } from '../state/toast'
import type { ExportFormat, Item } from '../types'
import { Icon } from './Icons'

interface Props {
  item: Item | null
  items: Item[]
  format: ExportFormat
  onFormat: (f: ExportFormat) => void
}

const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'image/png', label: 'PNG' },
  { value: 'image/webp', label: 'WebP' },
  { value: 'image/jpeg', label: 'JPG' },
]

const canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write

type Busy = 'download' | 'copy' | 'all' | null

export default function ExportBar({ item, items, format, onFormat }: Props) {
  const toast = useToast()
  const [busy, setBusy] = useState<Busy>(null)
  const ready = item?.status === 'done'
  const doneItems = items.filter((i) => i.status === 'done')

  const run = async (kind: Exclude<Busy, null>, job: () => Promise<void>, failure: string) => {
    if (busy) return
    setBusy(kind)
    try {
      await nextPaint()
      await job()
    } catch {
      toast.show(failure, 'error')
    } finally {
      setBusy(null)
    }
  }

  const download = () =>
    run(
      'download',
      async () => {
        if (!item) return
        downloadBlob(await renderItem(item, format), outputName(item.name, format))
        toast.show('Descargada', 'success')
      },
      'No se pudo exportar la imagen.',
    )

  const copy = () =>
    run(
      'copy',
      async () => {
        if (!item) return
        await copyImageToClipboard(await renderItem(item, 'image/png'))
        toast.show('Imagen copiada', 'success')
      },
      'No se pudo copiar al portapapeles.',
    )

  const all = () =>
    run(
      'all',
      async () => {
        const names = batchNames(doneItems, format)
        const files: { blob: Blob; name: string }[] = []
        for (const [i, it] of doneItems.entries()) {
          files.push({ blob: await renderItem(it, format), name: names[i] })
        }
        await downloadAll(files)
        toast.show(`${files.length} imágenes descargadas`, 'success')
      },
      'No se pudieron descargar todas las imágenes.',
    )

  const transparentJpeg = format === 'image/jpeg' && item?.background.kind === 'transparent'

  return (
    <section className="export" aria-label="Exportar">
      <div className="export__row">
        <label className="field">
          <span className="field__label">Formato</span>
          <select value={format} onChange={(e) => onFormat(e.target.value as ExportFormat)}>
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn--primary export__main" onClick={download} disabled={!ready || busy !== null}>
          {busy === 'download' ? <span className="spinner spinner--small" /> : <Icon name="download" size={18} />}
          Descargar
        </button>
        {canCopy ? (
          <button type="button" className="btn btn--secondary" onClick={copy} disabled={!ready || busy !== null}>
            {busy === 'copy' ? <span className="spinner spinner--small" /> : <Icon name="copy" size={18} />}
            Copiar
          </button>
        ) : null}
        {doneItems.length > 1 ? (
          <button type="button" className="btn btn--secondary" onClick={all} disabled={busy !== null}>
            {busy === 'all' ? <span className="spinner spinner--small" /> : <Icon name="download" size={18} />}
            Descargar todo ({doneItems.length})
          </button>
        ) : null}
      </div>
      {transparentJpeg ? <p className="export__note">JPG no admite transparencia: el fondo transparente se rellenará de blanco.</p> : null}
    </section>
  )
}
