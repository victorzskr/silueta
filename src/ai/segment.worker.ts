/**
 * Segmentation worker. The ONLY module that imports @huggingface/transformers,
 * so transformers.js + onnxruntime-web live in this worker's chunk and never in
 * the main bundle.
 *
 * Pipeline: transformers.js `background-removal` with briaai/RMBG-1.4.
 *  - input  : RawImage (RGBA) built from the transferred ImageBitmap
 *  - output : RawImage (RGBA, same size as input) whose alpha channel is the mask
 *  - we extract the alpha channel → single-channel Uint8ClampedArray and transfer it back.
 */
import { AutoConfig, env, pipeline, RawImage } from '@huggingface/transformers'
import type { ProgressInfo } from '@huggingface/transformers'
import type { Device } from '../types'
import { MODEL_ARCHITECTURE, MODEL_DTYPE, MODEL_ID } from './protocol'
import type { WorkerErrorCode, WorkerRequest, WorkerResponse } from './protocol'

// Models come from the HF Hub only; weights are kept in the browser Cache API,
// so the (one-off) download is not repeated on later visits.
env.allowLocalModels = false
env.allowRemoteModels = true
env.useBrowserCache = true

/** Minimal shape of the pipeline we use (the library's own generic type is far too broad). */
interface Segmenter {
  (input: RawImage): Promise<RawImage>
  dispose?: () => Promise<void> | void
}

// The tsconfig uses lib DOM (not WebWorker): type the worker global ourselves.
interface WorkerScope {
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void
}
const scope = self as unknown as WorkerScope

function post(msg: WorkerResponse, transfer: Transferable[] = []): void {
  scope.postMessage(msg, transfer)
}

// ─── errors ─────────────────────────────────────────────────────────────────

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** Heuristic: did a model load fail because of the network (as opposed to ORT/WebGPU init)? */
function looksLikeNetworkError(e: unknown): boolean {
  const m = errorMessage(e).toLowerCase()
  return (
    m.includes('failed to fetch') ||
    m.includes('networkerror') ||
    m.includes('network error') ||
    m.includes('load failed') ||
    m.includes('could not locate file') ||
    m.includes('unable to load') ||
    m.includes('quota') ||
    /\b(401|403|404|429|5\d\d)\b/.test(m)
  )
}

function codeFor(e: unknown, fallback: WorkerErrorCode): WorkerErrorCode {
  return looksLikeNetworkError(e) ? 'download' : fallback
}

// ─── progress ───────────────────────────────────────────────────────────────

const PROGRESS_INTERVAL_MS = 100 // ~10 messages / second
let lastProgressAt = 0
let lastProgress = 0 // monotonic, so the bar never goes backwards

function resetProgress(): void {
  lastProgressAt = 0
  lastProgress = 0
}

/**
 * transformers.js (v4) wraps our callback and emits a `progress_total` event
 * (aggregate loaded/total bytes across *all* model files) next to each per-file
 * `progress` event. Totals come from HEAD-style metadata fetched up-front, so
 * `total` is stable and progress is monotonic across files.
 */
function makeProgressCallback(device: Device): (info: ProgressInfo) => void {
  return (info) => {
    if (info.status !== 'progress_total') return
    const total = info.total > 0 ? info.total : 0
    const loaded = total > 0 ? Math.min(info.loaded, total) : info.loaded
    const progress = total > 0 ? Math.max(lastProgress, loaded / total) : 0
    lastProgress = progress
    const now = performance.now()
    if (progress < 1 && now - lastProgressAt < PROGRESS_INTERVAL_MS) return
    lastProgressAt = now
    post({ type: 'progress', progress, loadedBytes: loaded, totalBytes: total, device })
  }
}

// ─── model lifecycle ────────────────────────────────────────────────────────

let segmenter: Segmenter | null = null
let activeDevice: Device | null = null

async function disposeSegmenter(): Promise<void> {
  const s = segmenter
  segmenter = null
  try {
    await s?.dispose?.()
  } catch {
    /* ignore */
  }
}

/** Synthetic test image (bright disc on a dark gradient) used to warm up / sanity-check a backend. */
function makeWarmupImage(size = 256): RawImage {
  const data = new Uint8ClampedArray(size * size * 4)
  const c = size / 2
  const r = size * 0.28
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const inside = (x - c) ** 2 + (y - c) ** 2 < r * r
      data[i] = inside ? 250 : 20 + (x / size) * 40
      data[i + 1] = inside ? 140 : 30 + (y / size) * 40
      data[i + 2] = inside ? 90 : 70
      data[i + 3] = 255
    }
  }
  return new RawImage(data, size, size, 4)
}

async function createSegmenter(device: Device): Promise<Segmenter> {
  resetProgress()
  // RMBG-1.4's config.json declares model_type "SegformerForSemanticSegmentation" (a copy-paste
  // leftover from its authors), which the v4 background-removal task rejects. The ONNX graph is
  // an ISNet-style single-input/single-output matting net, which transformers.js supports as
  // the generic "isnet" architecture - so we load the real config and correct only model_type.
  const config = await AutoConfig.from_pretrained(MODEL_ID)
  config.model_type = MODEL_ARCHITECTURE
  const seg = (await pipeline('background-removal', MODEL_ID, {
    config,
    device,
    dtype: MODEL_DTYPE[device],
    progress_callback: makeProgressCallback(device),
  })) as unknown as Segmenter
  return seg
}

/**
 * Loads the model on `preferred`, falling back to WASM if WebGPU fails to
 * initialise or produces a degenerate warm-up result (e.g. fp16 → NaN → all-zero mask).
 * Network failures are NOT retried on another backend (they'd fail again).
 */
async function loadModel(preferred: Device): Promise<Device> {
  if (preferred === 'webgpu') {
    try {
      const seg = await createSegmenter('webgpu')
      segmenter = seg
      const out = await seg(makeWarmupImage())
      let min = 255
      let max = 0
      for (let i = 3; i < out.data.length; i += 4) {
        const v = out.data[i]
        if (v < min) min = v
        if (v > max) max = v
      }
      if (max === min) throw new Error('WebGPU produjo una máscara plana en el calentamiento')
      activeDevice = 'webgpu'
      return 'webgpu'
    } catch (e) {
      await disposeSegmenter()
      if (looksLikeNetworkError(e)) throw e
      console.warn('[silueta] WebGPU no disponible, usando WASM:', e)
    }
  }
  segmenter = await createSegmenter('wasm')
  activeDevice = 'wasm'
  return 'wasm'
}

let loading: Promise<Device> | null = null

function ensureLoaded(preferred: Device): Promise<Device> {
  if (activeDevice && segmenter) return Promise.resolve(activeDevice)
  if (!loading) {
    loading = loadModel(preferred).finally(() => {
      loading = null
    })
  }
  return loading
}

// ─── inference ──────────────────────────────────────────────────────────────

function bitmapToRawImage(bitmap: ImageBitmap): RawImage {
  const { width, height } = bitmap
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('No se pudo crear el contexto 2D')
  // Flatten transparency onto white so the model never sees "black" transparent pixels.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(bitmap, 0, 0)
  const { data } = ctx.getImageData(0, 0, width, height)
  return new RawImage(data, width, height, 4)
}

async function segment(raw: RawImage): Promise<{ mask: Uint8ClampedArray; ms: number }> {
  if (!segmenter) throw new Error('Modelo no cargado')
  const { width, height } = raw
  const t0 = performance.now()
  const out = await segmenter(raw)
  if (out.width !== width || out.height !== height || out.channels !== 4) {
    throw new Error(`Salida inesperada del modelo: ${out.width}x${out.height}x${out.channels}`)
  }
  const n = width * height
  const mask = new Uint8ClampedArray(n)
  const d = out.data
  for (let i = 0; i < n; i++) mask[i] = d[i * 4 + 3]
  return { mask, ms: Math.round(performance.now() - t0) }
}

async function handleRun(id: number, bitmap: ImageBitmap): Promise<void> {
  let raw: RawImage
  try {
    raw = bitmapToRawImage(bitmap)
  } finally {
    bitmap.close()
  }
  try {
    let res: { mask: Uint8ClampedArray; ms: number }
    try {
      res = await segment(raw)
    } catch (e) {
      if (activeDevice !== 'webgpu') throw e
      // WebGPU failed at inference time → switch to WASM once and retry.
      console.warn('[silueta] Fallo de inferencia en WebGPU, cambiando a WASM:', e)
      await disposeSegmenter()
      activeDevice = null
      const device = await ensureLoaded('wasm')
      post({ type: 'ready', device })
      res = await segment(raw)
    }
    post(
      { type: 'result', id, mask: res.mask, width: raw.width, height: raw.height, ms: res.ms },
      [res.mask.buffer],
    )
  } catch (e) {
    console.error('[silueta] inferencia fallida:', e)
    post({ type: 'error', id, code: 'inference', message: errorMessage(e) })
  }
}

// ─── message loop (strictly sequential) ─────────────────────────────────────

let chain: Promise<void> = Promise.resolve()

scope.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data
  chain = chain.then(async () => {
    if (msg.type === 'load') {
      try {
        const device = await ensureLoaded(msg.device)
        post({ type: 'ready', device })
      } catch (err) {
        console.error('[silueta] carga del modelo fallida:', err)
        post({ type: 'error', code: codeFor(err, 'init'), message: errorMessage(err) })
      }
    } else if (msg.type === 'run') {
      if (!segmenter || !activeDevice) {
        msg.image.close()
        post({ type: 'error', id: msg.id, code: 'init', message: 'El modelo aún no está cargado' })
        return
      }
      await handleRun(msg.id, msg.image)
    }
  })
}
