import { useDeferredValue, useEffect, useRef } from 'react'
import { composite } from '../lib/image'
import { useElementWidth } from '../state/useElementWidth'
import type { Item } from '../types'

/** Backing-store widths are rounded up to this step so resizing doesn't recomposite per pixel. */
const BUCKET = 192

interface Props {
  item: Item
  /** 'original' draws the source photo; 'result' draws the subject over the item's background. */
  mode: 'original' | 'result'
  className?: string
}

/**
 * Draws a preview sized to its displayed size (devicePixelRatio aware). It only redraws when the
 * bitmap, mask, background or bucketed size change — never because a slider moved.
 */
export default function PreviewCanvas({ item, mode, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const cssWidth = useElementWidth(ref)
  const deferredBackground = useDeferredValue(item.background)
  const { bitmap, width } = item
  const resultMask = mode === 'result' ? item.mask : undefined
  const background = resultMask ? deferredBackground : null

  const target = cssWidth * (window.devicePixelRatio || 1)
  const scale = target > 0 ? Math.min(1, (Math.ceil(target / BUCKET) * BUCKET) / width) : 0

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || scale <= 0) return
    const raf = requestAnimationFrame(() => {
      try {
        let source: CanvasImageSource
        let w: number
        let h: number
        if (resultMask && background) {
          const out = composite(bitmap, resultMask, background, { scale })
          source = out
          w = out.width
          h = out.height
        } else {
          w = Math.max(1, Math.round(bitmap.width * scale))
          h = Math.max(1, Math.round(bitmap.height * scale))
          source = bitmap
        }
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w
          canvas.height = h
        }
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, w, h)
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(source, 0, 0, w, h)
      } catch {
        // the bitmap was closed because its item was removed meanwhile
      }
    })
    return () => cancelAnimationFrame(raf)
  }, [bitmap, resultMask, background, scale])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
