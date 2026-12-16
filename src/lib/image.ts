/**
 * Image utilities for Silueta: decoding, compositing, exporting and downloading.
 *
 * The pure helpers (`fitWithin`, `applyMask`, `outputName`, `gradientLine`,
 * `coverRect`, `blurDownscaleFactor`) never touch the DOM, so they can be unit
 * tested under Node. Everything that needs canvas / navigator lives below and is
 * only evaluated when called (nothing runs at import time).
 */
import type { Background, ExportFormat, MaskResult } from '../types'

/* -------------------------------------------------------------------------- */
/* Pure helpers                                                               */
/* -------------------------------------------------------------------------- */

/** Scales (w, h) down — never up — so that the longest side is ≤ maxSide. */
export function fitWithin(w: number, h: number, maxSide: number): { width: number; height: number } {
  if (!(w > 0) || !(h > 0)) return { width: 0, height: 0 }
  const longest = Math.max(w, h)
  if (!(maxSide > 0) || longest <= maxSide) return { width: Math.round(w), height: Math.round(h) }
  const k = maxSide / longest
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }
}

/**
 * Writes `mask` into the alpha channel of an RGBA buffer (in place) and returns it.
 * Existing alpha is respected: out = alpha × mask / 255 (so opaque pixels get exactly the mask).
 * `mask.length` must equal `rgba.length / 4`.
 */
export function applyMask(rgba: Uint8ClampedArray, mask: Uint8ClampedArray): Uint8ClampedArray {
  const pixels = rgba.length >> 2
  if (rgba.length % 4 !== 0 || mask.length !== pixels) {
    throw new Error(
      `applyMask: la máscara (${mask.length}) no coincide con los píxeles de la imagen (${rgba.length / 4}).`,
    )
  }
  for (let i = 0, a = 3; i < pixels; i++, a += 4) {
    const alpha = rgba[a]
    rgba[a] = alpha === 255 ? mask[i] : Math.round((alpha * mask[i]) / 255)
  }
  return rgba
}

const EXTENSIONS: Record<ExportFormat, string> = {
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
}

/** `foto.jpg` + png → `foto-silueta.png`. Strips folders, the old extension and illegal characters. */
export function outputName(originalName: string, format: ExportFormat): string {
  const file = (originalName ?? '').split(/[\\/]/).pop() ?? ''
  const dot = file.lastIndexOf('.')
  let base = dot > 0 ? file.slice(0, dot) : file
  base = base
    .replace(/[<>:"|?*]/g, '_')
    .replace(/\p{Cc}/gu, '_')
    .trim()
    .replace(/^\.+/, '')
  if (!base) base = 'imagen'
  if (!/-silueta$/i.test(base)) base += '-silueta'
  return `${base}.${EXTENSIONS[format] ?? 'png'}`
}

/**
 * Start/end points of a CSS-style linear gradient (0deg = to top, 90deg = to right)
 * that fully covers a w×h box: the gradient line length is |w·sin a| + |h·cos a|.
 */
export function gradientLine(
  w: number,
  h: number,
  angleDeg: number,
): { x0: number; y0: number; x1: number; y1: number } {
  const a = (angleDeg * Math.PI) / 180
  const dx = Math.sin(a)
  const dy = -Math.cos(a)
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
  const cx = w / 2
  const cy = h / 2
  return { x0: cx - dx * half, y0: cy - dy * half, x1: cx + dx * half, y1: cy + dy * half }
}

/** Destination rect for drawing a sw×sh image so that it covers (cover-fit) a dw×dh box, centred. */
export function coverRect(
  sw: number,
  sh: number,
  dw: number,
  dh: number,
): { x: number; y: number; w: number; h: number } {
  if (!(sw > 0) || !(sh > 0)) return { x: 0, y: 0, w: dw, h: dh }
  const k = Math.max(dw / sw, dh / sh)
  const w = sw * k
  const h = sh * k
  return { x: (dw - w) / 2, y: (dh - h) / 2, w, h }
}

/**
 * Fallback blur (no `ctx.filter`): downscale by this factor, then upscale again.
 * Approximates a Gaussian blur of the given radius (CSS px = standard deviation).
 */
export function blurDownscaleFactor(radiusPx: number): number {
  return Math.max(1, radiusPx * 1.8)
}

/* -------------------------------------------------------------------------- */
/* Canvas helpers (browser only)                                              */
/* -------------------------------------------------------------------------- */

type Ctx2D = CanvasRenderingContext2D

function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: Ctx2D } {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const ctx = canvas.getContext('2d', { willReadFrequently: false })
  if (!ctx) throw new Error('Tu navegador no pudo crear el lienzo de edición.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  return { canvas, ctx }
}

let filterSupport: boolean | undefined
function supportsCanvasFilter(): boolean {
  if (filterSupport === undefined) {
    try {
      filterSupport = typeof makeCanvas(1, 1).ctx.filter === 'string'
    } catch {
      filterSupport = false
    }
  }
  return filterSupport
}

/* -------------------------------------------------------------------------- */
/* Decoding                                                                   */
/* -------------------------------------------------------------------------- */

const MSG_NOT_IMAGE = 'Este archivo no parece una imagen compatible.'
const MSG_HEIC =
  'Los archivos HEIC/HEIF no se pueden abrir en el navegador. Conviértelo a JPG o PNG (en iPhone: Ajustes › Cámara › Formatos › Más compatible) e inténtalo de nuevo.'

function isHeic(file: Blob): boolean {
  const type = (file.type || '').toLowerCase()
  const name = ((file as File).name || '').toLowerCase()
  return /image\/hei[cf]/.test(type) || /\.(heic|heif)$/.test(name)
}

/**
 * Decodes an image honouring EXIF orientation and downsizes it so its longest side ≤ maxSide.
 * Rejects with a Spanish `Error` for unsupported / corrupt files.
 */
export async function loadImage(file: Blob, maxSide = 2560): Promise<ImageBitmap> {
  if (isHeic(file)) throw new Error(MSG_HEIC)
  if (file.size === 0) throw new Error('El archivo está vacío.')
  const type = (file.type || '').toLowerCase()
  if (type && !type.startsWith('image/')) throw new Error(MSG_NOT_IMAGE)

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(MSG_NOT_IMAGE)
  }

  const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide)
  if (width === bitmap.width && height === bitmap.height) return bitmap

  try {
    const resized = await createImageBitmap(bitmap, {
      resizeWidth: width,
      resizeHeight: height,
      resizeQuality: 'high',
    })
    bitmap.close()
    return resized
  } catch {
    // Some browsers can't resize from an ImageBitmap: fall back to a canvas.
    try {
      const { canvas, ctx } = makeCanvas(width, height)
      ctx.drawImage(bitmap, 0, 0, width, height)
      const resized = await createImageBitmap(canvas)
      bitmap.close()
      return resized
    } catch {
      return bitmap // keep full-size rather than failing
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Compositing                                                                */
/* -------------------------------------------------------------------------- */

/** Mask → alpha-only canvas (rgb = 0, a = mask), cached per mask object. */
const maskCanvases = new WeakMap<MaskResult, HTMLCanvasElement>()

function maskToCanvas(mask: MaskResult): HTMLCanvasElement {
  const cached = maskCanvases.get(mask)
  if (cached) return cached
  const { width, height } = mask
  if (mask.mask.length !== width * height) {
    throw new Error('La máscara no coincide con sus dimensiones.')
  }
  const { canvas, ctx } = makeCanvas(width, height)
  const data = ctx.createImageData(width, height)
  const out = data.data
  const src = mask.mask
  for (let i = 0, a = 3; i < src.length; i++, a += 4) out[a] = src[i]
  ctx.putImageData(data, 0, 0)
  maskCanvases.set(mask, canvas)
  return canvas
}

/**
 * Subject layer (source pixels with alpha = mask) at W×H, cached per (source, mask, size)
 * so changing the background colour / radius doesn't redo the masking. Keep at most 3 sizes.
 */
const subjectCache = new WeakMap<ImageBitmap, WeakMap<MaskResult, Map<string, HTMLCanvasElement>>>()

function subjectLayer(source: ImageBitmap, mask: MaskResult, W: number, H: number): HTMLCanvasElement {
  let byMask = subjectCache.get(source)
  if (!byMask) subjectCache.set(source, (byMask = new WeakMap()))
  let bySize = byMask.get(mask)
  if (!bySize) byMask.set(mask, (bySize = new Map()))
  const key = `${W}x${H}`
  const hit = bySize.get(key)
  if (hit) return hit

  const { canvas, ctx } = makeCanvas(W, H)
  ctx.drawImage(source, 0, 0, W, H)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(maskToCanvas(mask), 0, 0, W, H)
  ctx.globalCompositeOperation = 'source-over'

  if (bySize.size >= 3) bySize.delete(bySize.keys().next().value as string)
  bySize.set(key, canvas)
  return canvas
}

function drawBlurredBackground(ctx: Ctx2D, source: ImageBitmap, W: number, H: number, radiusPx: number): void {
  if (radiusPx < 0.5) {
    ctx.drawImage(source, 0, 0, W, H)
    return
  }
  // Overscale so the blur doesn't fade to transparent at the borders.
  const m = Math.ceil(radiusPx * 2)
  if (supportsCanvasFilter()) {
    ctx.filter = `blur(${radiusPx}px)`
    ctx.drawImage(source, -m, -m, W + 2 * m, H + 2 * m)
    ctx.filter = 'none'
    return
  }
  // Fallback (e.g. Safari): repeatedly halve down to W/k × H/k, then scale back up in ≤2× steps.
  const k = blurDownscaleFactor(radiusPx)
  const tw = Math.max(1, Math.round(W / k))
  const th = Math.max(1, Math.round(H / k))
  let cur: CanvasImageSource = source
  let cw = source.width
  let ch = source.height
  while (cw > tw || ch > th) {
    const nw = Math.max(tw, Math.ceil(cw / 2))
    const nh = Math.max(th, Math.ceil(ch / 2))
    const step = makeCanvas(nw, nh)
    step.ctx.drawImage(cur, 0, 0, nw, nh)
    cur = step.canvas
    cw = nw
    ch = nh
  }
  while (cw < W || ch < H) {
    const nw = Math.min(W, cw * 2)
    const nh = Math.min(H, ch * 2)
    const step = makeCanvas(nw, nh)
    step.ctx.drawImage(cur, 0, 0, nw, nh)
    cur = step.canvas
    cw = nw
    ch = nh
  }
  ctx.drawImage(cur, -m, -m, W + 2 * m, H + 2 * m)
}

/**
 * Subject over background. `scale` < 1 renders a smaller preview (size = round(source × scale)).
 */
export function composite(
  source: ImageBitmap,
  mask: MaskResult,
  bg: Background,
  opts: { scale?: number } = {},
): HTMLCanvasElement {
  const scale = opts.scale && opts.scale > 0 ? opts.scale : 1
  const W = Math.max(1, Math.round(source.width * scale))
  const H = Math.max(1, Math.round(source.height * scale))
  const subject = subjectLayer(source, mask, W, H)
  const { canvas, ctx } = makeCanvas(W, H)

  switch (bg.kind) {
    case 'transparent':
      break
    case 'color':
      ctx.fillStyle = bg.color
      ctx.fillRect(0, 0, W, H)
      break
    case 'gradient': {
      const { x0, y0, x1, y1 } = gradientLine(W, H, bg.angle)
      const g = ctx.createLinearGradient(x0, y0, x1, y1)
      g.addColorStop(0, bg.from)
      g.addColorStop(1, bg.to)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
      break
    }
    case 'blur':
      drawBlurredBackground(ctx, source, W, H, bg.radius * scale)
      break
    case 'image': {
      const r = coverRect(bg.image.width, bg.image.height, W, H)
      ctx.drawImage(bg.image, r.x, r.y, r.w, r.h)
      break
    }
  }

  ctx.drawImage(subject, 0, 0)
  return canvas
}

/** Subject with a transparent background. */
export function cutout(source: ImageBitmap, mask: MaskResult): HTMLCanvasElement {
  return composite(source, mask, { kind: 'transparent' })
}

/* -------------------------------------------------------------------------- */
/* Export / download / clipboard                                              */
/* -------------------------------------------------------------------------- */

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/** Encodes the canvas. JPEG is flattened onto white (it has no alpha). */
export async function exportImage(canvas: HTMLCanvasElement, format: ExportFormat, quality = 0.92): Promise<Blob> {
  let source = canvas
  if (format === 'image/jpeg') {
    const flat = makeCanvas(canvas.width, canvas.height)
    flat.ctx.fillStyle = '#ffffff'
    flat.ctx.fillRect(0, 0, canvas.width, canvas.height)
    flat.ctx.drawImage(canvas, 0, 0)
    source = flat.canvas
  }
  const blob = await canvasToBlob(source, format, format === 'image/png' ? undefined : quality)
  if (!blob) throw new Error('No se pudo generar la imagen. Prueba con un tamaño o formato distinto.')
  if (blob.type !== format) {
    // Browsers silently fall back to PNG for formats they can't encode (e.g. WebP on Safari).
    const label = format === 'image/webp' ? 'WebP' : format === 'image/jpeg' ? 'JPEG' : 'este formato'
    throw new Error(`Tu navegador no puede exportar a ${label}. Prueba con PNG.`)
  }
  return blob
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

async function toPngBlob(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') return blob
  const bitmap = await createImageBitmap(blob)
  try {
    const { canvas, ctx } = makeCanvas(bitmap.width, bitmap.height)
    ctx.drawImage(bitmap, 0, 0)
    const png = await canvasToBlob(canvas, 'image/png')
    if (!png) throw new Error('No se pudo convertir la imagen a PNG.')
    return png
  } finally {
    bitmap.close()
  }
}

/** Copies the image to the system clipboard as PNG. */
export async function copyImageToClipboard(blob: Blob): Promise<void> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    throw new Error('Tu navegador no permite copiar imágenes al portapapeles. Usa «Descargar» en su lugar.')
  }
  try {
    // Passing a promise keeps the user-gesture alive in Safari while we convert.
    const item = new ClipboardItem({ 'image/png': blob.type === 'image/png' ? blob : toPngBlob(blob) })
    await navigator.clipboard.write([item])
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      throw new Error('No tengo permiso para usar el portapapeles. Revisa los permisos del navegador.')
    }
    throw new Error('No se pudo copiar la imagen al portapapeles. Usa «Descargar» en su lugar.')
  }
}

/** Sequential downloads (browsers block bursts), ~250 ms apart. */
export async function downloadAll(items: { blob: Blob; name: string }[]): Promise<void> {
  for (let i = 0; i < items.length; i++) {
    downloadBlob(items[i].blob, items[i].name)
    if (i < items.length - 1) await new Promise((r) => setTimeout(r, 250))
  }
}
