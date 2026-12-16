/**
 * Message protocol between the main thread (engine.ts) and the segmentation
 * worker (segment.worker.ts). Types + a few constants only: this file must stay
 * free of transformers.js imports so the main bundle can import it.
 */
import type { Device } from '../types'

/** Model served from the Hugging Face Hub (ONNX weights, not gated). */
export const MODEL_ID = 'briaai/RMBG-1.4'

/** transformers.js architecture to load RMBG-1.4 as (its config.json declares an unsupported type). */
export const MODEL_ARCHITECTURE = 'isnet'

/** Weights used per device. WebGPU: fp16 (~88 MB). WASM: int8-quantized (~44 MB). */
export const MODEL_DTYPE: Record<Device, 'fp16' | 'q8'> = {
  webgpu: 'fp16',
  wasm: 'q8',
}

/** Approximate one-off download per device, in MB (for UI copy). */
export const MODEL_DOWNLOAD_MB: Record<Device, number> = {
  webgpu: 88,
  wasm: 44,
}

export interface ModelInfo {
  id: string
  /** Human-readable name for the UI. */
  label: string
  /** Approximate one-off download in MB for the *current* device class (see MODEL_DOWNLOAD_MB). */
  approxSizeMB: number
}

// ─── main → worker ──────────────────────────────────────────────────────────

export type WorkerRequest =
  /** Download + initialise the model. `device` is the preferred device; the worker may fall back to wasm. */
  | { type: 'load'; device: Device }
  /** Segment one image. `image` is transferred (the worker closes it). */
  | { type: 'run'; id: number; image: ImageBitmap }

// ─── worker → main ──────────────────────────────────────────────────────────

export type WorkerResponse =
  /** Aggregate download progress (0..1 across all model files). Throttled to ~10/s. */
  | { type: 'progress'; progress: number; loadedBytes: number; totalBytes: number; device: Device }
  /** Model is loaded and warmed up on `device` (may differ from the requested one after a fallback). */
  | { type: 'ready'; device: Device }
  /** Mask for request `id`. `mask.buffer` is transferred. length = width * height, 255 = foreground. */
  | { type: 'result'; id: number; mask: Uint8ClampedArray; width: number; height: number; ms: number }
  /** `id` is set when the failure belongs to a `run` request, absent for `load` failures. */
  | { type: 'error'; id?: number; code: WorkerErrorCode; message: string }

export type WorkerErrorCode = 'download' | 'init' | 'inference' | 'unknown'
