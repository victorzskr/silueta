/**
 * Main-thread AI engine (singleton). Talks to src/ai/segment.worker.ts.
 *
 * Importing this module is free: the worker (and with it transformers.js /
 * onnxruntime-web) is only created inside `load()`.
 */
import type { Device, Engine, EngineStatus, MaskResult } from '../types'
import { MODEL_DOWNLOAD_MB, MODEL_ID } from './protocol'
import type { ModelInfo, WorkerErrorCode, WorkerRequest, WorkerResponse } from './protocol'

// ─── device detection ───────────────────────────────────────────────────────

interface GpuNavigator {
  gpu?: { requestAdapter(): Promise<unknown> }
}

let devicePromise: Promise<Device> | null = null

/** 'webgpu' if the browser exposes a usable WebGPU adapter, otherwise 'wasm'. Cached; never downloads anything. */
export function detectDevice(): Promise<Device> {
  devicePromise ??= (async (): Promise<Device> => {
    try {
      const gpu = (navigator as unknown as GpuNavigator).gpu
      if (!gpu) return 'wasm'
      const adapter = await gpu.requestAdapter()
      return adapter ? 'webgpu' : 'wasm'
    } catch {
      return 'wasm'
    }
  })()
  return devicePromise
}

// ─── model info (for UI copy) ───────────────────────────────────────────────

let detectedDevice: Device | null = null
void detectDevice().then((d) => {
  detectedDevice = d
})

/**
 * `approxSizeMB` is the one-off download for this device class: ~88 MB (fp16)
 * with WebGPU, ~44 MB (int8) with WASM. It reads 44 until detection settles
 * (a few ms after import); use `modelSizeMB(device)` for an explicit value.
 */
export const MODEL_INFO: ModelInfo = {
  id: MODEL_ID,
  label: 'RMBG 1.4',
  get approxSizeMB(): number {
    return MODEL_DOWNLOAD_MB[detectedDevice ?? 'wasm']
  },
}

export function modelSizeMB(device: Device): number {
  return MODEL_DOWNLOAD_MB[device]
}

// ─── user-facing (Spanish) errors ───────────────────────────────────────────

const MSG_DOWNLOAD = 'No se pudo descargar el modelo. Revisa tu conexión e inténtalo de nuevo.'
const MSG_INIT =
  'No se pudo iniciar el modelo de IA en este navegador. Recarga la página o prueba con otro navegador.'
const MSG_INFERENCE = 'No se pudo procesar esta imagen. Inténtalo de nuevo o prueba con otra foto.'
const MSG_CRASH = 'El motor de IA se detuvo de forma inesperada. Inténtalo de nuevo.'
const MSG_BAD_IMAGE = 'No se pudo leer la imagen. Prueba con otra foto.'

function userMessage(code: WorkerErrorCode): string {
  switch (code) {
    case 'download':
      return MSG_DOWNLOAD
    case 'init':
      return MSG_INIT
    case 'inference':
      return MSG_INFERENCE
    default:
      return MSG_CRASH
  }
}

// ─── engine ─────────────────────────────────────────────────────────────────

interface Pending {
  resolve: (r: MaskResult) => void
  reject: (e: Error) => void
}

interface LoadWaiter {
  resolve: () => void
  reject: (e: Error) => void
}

class SilhouetteEngine implements Engine {
  private status: EngineStatus = { state: 'idle' }
  private readonly listeners = new Set<(s: EngineStatus) => void>()

  private worker: Worker | null = null
  private loadPromise: Promise<void> | null = null
  private loadWaiter: LoadWaiter | null = null

  private nextId = 1
  private readonly pending = new Map<number, Pending>()
  /** Serialises removeBackground() calls. Never rejects. */
  private queue: Promise<unknown> = Promise.resolve()

  getStatus(): EngineStatus {
    return this.status
  }

  subscribe(fn: (s: EngineStatus) => void): () => void {
    this.listeners.add(fn)
    fn(this.status)
    return () => {
      this.listeners.delete(fn)
    }
  }

  load(): Promise<void> {
    if (this.status.state === 'ready') return Promise.resolve()
    if (this.loadPromise) return this.loadPromise

    const promise = new Promise<void>((resolve, reject) => {
      this.loadWaiter = { resolve, reject }
    })
    this.loadPromise = promise
    // Don't surface "unhandled rejection" when the caller only watches status.
    promise.catch(() => undefined)
    void this.start()
    return promise
  }

  removeBackground(image: ImageBitmap): Promise<MaskResult> {
    const run = async (): Promise<MaskResult> => {
      await this.load()
      const worker = this.worker
      if (!worker) throw new Error(MSG_CRASH)

      // The worker takes ownership of what we transfer: send a copy so the
      // caller's bitmap (still needed for compositing) stays intact.
      let copy: ImageBitmap
      try {
        copy = await createImageBitmap(image)
      } catch {
        throw new Error(MSG_BAD_IMAGE)
      }

      const id = this.nextId++
      return new Promise<MaskResult>((resolve, reject) => {
        this.pending.set(id, { resolve, reject })
        const req: WorkerRequest = { type: 'run', id, image: copy }
        try {
          worker.postMessage(req, [copy])
        } catch {
          this.pending.delete(id)
          copy.close()
          reject(new Error(MSG_INFERENCE))
        }
      })
    }
    const result = this.queue.then(run, run)
    this.queue = result.catch(() => undefined)
    return result
  }

  // ── internals ────────────────────────────────────────────────────────────

  private setStatus(s: EngineStatus): void {
    this.status = s
    for (const fn of [...this.listeners]) fn(s)
  }

  private async start(): Promise<void> {
    const device = await detectDevice()
    this.setStatus({ state: 'loading', progress: 0, loadedBytes: 0, totalBytes: 0, device })
    try {
      const worker = new Worker(new URL('./segment.worker.ts', import.meta.url), { type: 'module' })
      this.worker = worker
      worker.onmessage = (e: MessageEvent<WorkerResponse>) => this.onMessage(worker, e.data)
      worker.onerror = (e) => {
        console.error('[silueta] error del worker:', e)
        e.preventDefault()
        this.fail(worker, MSG_CRASH)
      }
      worker.onmessageerror = () => this.fail(worker, MSG_CRASH)
      const req: WorkerRequest = { type: 'load', device }
      worker.postMessage(req)
    } catch (err) {
      console.error('[silueta] no se pudo crear el worker:', err)
      this.fail(this.worker, MSG_INIT)
    }
  }

  private onMessage(worker: Worker, msg: WorkerResponse): void {
    if (worker !== this.worker) return // stale worker (already torn down)
    switch (msg.type) {
      case 'progress': {
        // Keep a sliver of the bar for session creation / shader compile after the last byte.
        this.setStatus({
          state: 'loading',
          progress: Math.min(0.99, Math.max(0, msg.progress)),
          loadedBytes: msg.loadedBytes,
          totalBytes: msg.totalBytes,
          device: msg.device,
        })
        break
      }
      case 'ready': {
        this.setStatus({ state: 'ready', device: msg.device })
        const w = this.loadWaiter
        this.loadWaiter = null
        w?.resolve()
        break
      }
      case 'result': {
        const p = this.pending.get(msg.id)
        if (!p) break
        this.pending.delete(msg.id)
        p.resolve({ mask: msg.mask, width: msg.width, height: msg.height, ms: msg.ms })
        break
      }
      case 'error': {
        const message = userMessage(msg.code)
        if (msg.id !== undefined) {
          const p = this.pending.get(msg.id)
          this.pending.delete(msg.id)
          p?.reject(new Error(message))
        } else {
          this.fail(worker, message)
        }
        break
      }
    }
  }

  /** Fatal failure: tear the worker down, publish the error state, reject everything in flight. */
  private fail(worker: Worker | null, message: string): void {
    if (worker && worker !== this.worker) return
    this.worker?.terminate()
    this.worker = null
    this.loadPromise = null // allows load() to retry
    const waiter = this.loadWaiter
    this.loadWaiter = null
    const err = new Error(message)
    for (const p of this.pending.values()) p.reject(err)
    this.pending.clear()
    this.setStatus({ state: 'error', message })
    waiter?.reject(err)
  }
}

export const engine: Engine = new SilhouetteEngine()
