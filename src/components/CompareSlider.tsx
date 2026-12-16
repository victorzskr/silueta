import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'
import type { Item } from '../types'
import PreviewCanvas from './PreviewCanvas'

interface Props {
  item: Item
  /** Overlays (scanner, error…) rendered above the picture while there is no result. */
  children?: ReactNode
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * The stage picture. Without a result it shows the original; once `item.status === 'done'`
 * it becomes a before/after slider. The divider position lives in a CSS variable written
 * straight to the DOM, so dragging never re-renders React nor recomposites any canvas.
 */
export default function CompareSlider({ item, children }: Props) {
  const done = item.status === 'done'
  const rootRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  const [initialPos] = useState(done ? 50 : 100)
  const posRef = useRef(initialPos)
  const dragging = useRef(false)
  const mountedDone = useRef(done)
  const takenOver = useRef(false)

  const setPos = useCallback((p: number) => {
    const v = Math.min(100, Math.max(0, p))
    posRef.current = v
    rootRef.current?.style.setProperty('--pos', `${v}%`)
    handleRef.current?.setAttribute('aria-valuenow', String(Math.round(v)))
  }, [])

  // Reveal animation when the result arrives while this item is on stage.
  useLayoutEffect(() => {
    if (!done) {
      setPos(100)
      return
    }
    if (mountedDone.current || prefersReducedMotion()) {
      setPos(50)
      return
    }
    takenOver.current = false
    setPos(100)
    const start = performance.now()
    const duration = 1000
    let raf = 0
    const tick = (now: number) => {
      if (takenOver.current) return
      const k = Math.min(1, (now - start) / duration)
      setPos(100 - 50 * (1 - Math.pow(1 - k, 4)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [done, setPos])

  const posFromPointer = (e: PointerEvent) => {
    const rect = rootRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return posRef.current
    return ((e.clientX - rect.left) / rect.width) * 100
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!done || e.button !== 0) return
    e.preventDefault()
    takenOver.current = true
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.dragging = 'true'
    setPos(posFromPointer(e))
    handleRef.current?.focus({ preventScroll: true })
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) setPos(posFromPointer(e))
  }
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    dragging.current = false
    delete e.currentTarget.dataset.dragging
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const step = e.shiftKey ? 10 : 2
    let next: number | null = null
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = posRef.current - step
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = posRef.current + step
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 100
    if (next === null) return
    e.preventDefault()
    e.stopPropagation()
    takenOver.current = true
    setPos(next)
  }

  const style = { '--ratio': item.width / item.height, '--pos': `${initialPos}%` } as CSSProperties

  return (
    <div
      ref={rootRef}
      className={`compare${done ? ' compare--done' : ''}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div className="compare__checker" />
      {done ? <PreviewCanvas item={item} mode="result" className="compare__layer compare__after" /> : null}
      <div className="compare__before">
        <PreviewCanvas item={item} mode="original" className="compare__layer" />
      </div>
      {done ? (
        <>
          <span className="chip chip--before" aria-hidden="true">
            Antes
          </span>
          <span className="chip chip--after" aria-hidden="true">
            Después
          </span>
          <div
            ref={handleRef}
            className="compare__handle"
            role="slider"
            tabIndex={0}
            aria-label="Comparar antes y después"
            aria-orientation="horizontal"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={50}
            onKeyDown={onKeyDown}
          >
            <span className="compare__line" />
            <span className="compare__grip" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 7l-5 5 5 5M15 7l5 5-5 5" />
              </svg>
            </span>
          </div>
        </>
      ) : null}
      {children}
    </div>
  )
}
