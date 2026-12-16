import { composite, exportImage, outputName } from '../lib/image'
import type { ExportFormat, Item } from '../types'

/** Lets the browser paint a "busy" state before heavy synchronous canvas work. */
export function nextPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
}

/** Full-resolution render of an item with its current background. */
export async function renderItem(item: Item, format: ExportFormat): Promise<Blob> {
  if (!item.mask) throw new Error('La imagen aún no está procesada.')
  const canvas = composite(item.bitmap, item.mask, item.background)
  return exportImage(canvas, format)
}

/** Output names for a batch, de-duplicated ("a-silueta.png", "a-silueta-2.png"). */
export function batchNames(items: Item[], format: ExportFormat): string[] {
  const seen = new Map<string, number>()
  return items.map((item) => {
    const base = outputName(item.name, format)
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    if (n === 1) return base
    const dot = base.lastIndexOf('.')
    return `${base.slice(0, dot)}-${n}${base.slice(dot)}`
  })
}
