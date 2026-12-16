import { useSyncExternalStore } from 'react'
import type { EngineStatus } from '../types'

/**
 * Lazy bridge to the AI engine. The engine module (and, behind it, the worker and
 * transformers.js) is never part of the entry bundle: it is pulled in with a dynamic
 * import. Importing it does not download the model — only `engine.load()` does.
 */
type EngineModule = typeof import('../ai/engine')

export interface ModelInfo {
  id: string
  label: string
  approxSizeMB: number
}

interface Snapshot {
  status: EngineStatus
  info: ModelInfo | null
}

let snapshot: Snapshot = { status: { state: 'idle' }, info: null }
const listeners = new Set<() => void>()

function publish(next: Snapshot) {
  snapshot = next
  listeners.forEach((l) => l())
}

let modulePromise: Promise<EngineModule> | null = null

export function getEngineModule(): Promise<EngineModule> {
  if (!modulePromise) {
    modulePromise = import('../ai/engine')
    modulePromise
      .then((m) => {
        publish({ ...snapshot, info: m.MODEL_INFO })
        m.engine.subscribe((status) => publish({ ...snapshot, status }))
      })
      .catch(() => {
        modulePromise = null // allow a retry (e.g. chunk failed to load while offline)
        publish({ ...snapshot, status: { state: 'error', message: 'No se pudo cargar el motor de IA.' } })
      })
  }
  return modulePromise
}

let requested = false

/** Start downloading the model (idempotent, never throws). */
export function preloadModel(): void {
  requested = true
  getEngineModule()
    .then((m) => m.engine.load())
    .catch(() => {
      // the error is surfaced through the engine status
    })
}

/** Cheap intent signals (hover, focus, drag) call this: only the first one does anything. */
export function preloadModelOnce(): void {
  if (!requested) preloadModel()
}

export function retryModel(): void {
  preloadModel()
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function useEngineSnapshot(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot)
}
