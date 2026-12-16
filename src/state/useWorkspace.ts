import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { loadImage } from '../lib/image'
import type { Sample } from '../lib/sample'
import type { Background, ExportFormat, Item } from '../types'
import { getEngineModule, preloadModel } from './engineStore'
import { initialState, reducer } from './reducer'
import { useToast } from './toast'

let counter = 0
function newId(): string {
  counter += 1
  return `${Date.now().toString(36)}-${counter}`
}

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback
}

function isImageFile(f: Blob): boolean {
  // Some platforms report an empty type for HEIC & friends: let loadImage decide.
  return f.type === '' || f.type.startsWith('image/')
}

/**
 * Owns the whole workspace: item list (reducer), the sequential processing queue,
 * file intake and bitmap lifecycle.
 */
export function useWorkspace() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const [pending, setPending] = useState(0)
  const toast = useToast()
  const toastRef = useRef(toast)
  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  // ── Intake ───────────────────────────────────────────────────────────────
  const addFiles = useCallback(async (input: Iterable<File | Blob>) => {
    const files = Array.from(input)
    const images = files.filter(isImageFile)
    if (images.length === 0) {
      if (files.length > 0) toastRef.current.show('Solo se admiten imágenes (JPG, PNG, WebP…).', 'error')
      return
    }
    preloadModel() // overlap the model download with image decoding
    setPending((p) => p + images.length)
    for (const file of images) {
      const name = file instanceof File && file.name ? file.name : 'imagen.png'
      try {
        const bitmap = await loadImage(file)
        const item: Item = {
          id: newId(),
          name,
          bitmap,
          width: bitmap.width,
          height: bitmap.height,
          status: 'queued',
          background: { kind: 'transparent' }, // replaced by the reducer with the default
        }
        dispatch({ type: 'add', items: [item] })
      } catch (e) {
        toastRef.current.show(`${name}: ${errorMessage(e, 'no se pudo abrir la imagen.')}`, 'error')
      } finally {
        setPending((p) => p - 1)
      }
    }
  }, [])

  const addSample = useCallback(
    async (sample: Sample) => {
      try {
        const res = await fetch(sample.url)
        if (!res.ok) throw new Error(String(res.status))
        const blob = await res.blob()
        const ext = blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
        await addFiles([new File([blob], `${sample.label}.${ext}`, { type: blob.type })])
      } catch {
        toastRef.current.show('No se pudo cargar el ejemplo. Prueba con una foto tuya.', 'error')
      }
    },
    [addFiles],
  )

  // ── Sequential processing queue ──────────────────────────────────────────
  const busy = useRef(false)
  useEffect(() => {
    if (busy.current) return
    const next = state.items.find((i) => i.status === 'queued')
    if (!next) return
    busy.current = true
    dispatch({ type: 'processing', id: next.id })
    void (async () => {
      let copy: ImageBitmap | null = null
      try {
        const { engine } = await getEngineModule()
        // Hand the engine its own copy so it can never detach/close the displayed bitmap.
        copy = await createImageBitmap(next.bitmap)
        const mask = await engine.removeBackground(copy)
        busy.current = false
        dispatch({ type: 'done', id: next.id, mask })
      } catch (e) {
        busy.current = false
        dispatch({ type: 'fail', id: next.id, error: errorMessage(e, 'No se pudo recortar la imagen.') })
      } finally {
        copy?.close()
      }
    })()
  }, [state.items])

  // ── Free bitmaps of removed items (after React committed their removal) ──
  const known = useRef<Item[]>([])
  useEffect(() => {
    const ids = new Set(state.items.map((i) => i.id))
    for (const old of known.current) {
      if (!ids.has(old.id)) {
        try {
          old.bitmap.close()
        } catch {
          // already closed
        }
      }
    }
    known.current = state.items
  }, [state.items])

  // ── Public actions ───────────────────────────────────────────────────────
  const actions = useMemo(
    () => ({
      addFiles,
      addSample,
      select: (id: string) => dispatch({ type: 'select', id }),
      selectRelative: (delta: number) => dispatch({ type: 'selectRelative', delta }),
      remove: (id: string) => dispatch({ type: 'remove', id }),
      retry: (id: string) => dispatch({ type: 'retry', id }),
      setBackground: (id: string, background: Background) => dispatch({ type: 'background', id, background }),
      setBackgroundAll: (background: Background) => dispatch({ type: 'backgroundAll', background }),
      setFormat: (format: ExportFormat) => dispatch({ type: 'format', format }),
    }),
    [addFiles, addSample],
  )

  const selected = state.items.find((i) => i.id === state.selectedId) ?? null
  return { state, pending, selected, actions }
}
