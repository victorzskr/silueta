/**
 * Shared contracts between the AI engine (src/ai), image library (src/lib)
 * and UI (src/components, src/state). Owned by the orchestrator: do not change
 * signatures without coordination. Adding optional fields is OK.
 */

export type Device = 'webgpu' | 'wasm'

export type EngineStatus =
  | { state: 'idle' }
  /** progress 0..1 across all model files; bytes may be 0 if unknown */
  | { state: 'loading'; progress: number; loadedBytes: number; totalBytes: number; device: Device }
  | { state: 'ready'; device: Device }
  | { state: 'error'; message: string }

/** Single-channel alpha mask, same width/height as the image given to the engine. 255 = foreground. */
export interface MaskResult {
  mask: Uint8ClampedArray // length = width * height
  width: number
  height: number
  /** inference time in ms (excluding model load) */
  ms: number
}

export interface Engine {
  getStatus(): EngineStatus
  /** Calls fn immediately with the current status, then on every change. Returns unsubscribe. */
  subscribe(fn: (s: EngineStatus) => void): () => void
  /** Starts downloading/initialising the model. Idempotent; resolves when ready, rejects on error. */
  load(): Promise<void>
  /** Runs segmentation. Calls load() internally if needed. Requests are queued (one at a time). */
  removeBackground(image: ImageBitmap): Promise<MaskResult>
}

export type Background =
  | { kind: 'transparent' }
  | { kind: 'color'; color: string } // any CSS color
  | { kind: 'gradient'; from: string; to: string; angle: number } // angle in degrees, CSS semantics
  | { kind: 'blur'; radius: number } // blurred original photo behind the subject, px at full resolution
  | { kind: 'image'; image: ImageBitmap } // cover-fit custom image

export type ExportFormat = 'image/png' | 'image/webp' | 'image/jpeg'

export type ItemStatus = 'queued' | 'processing' | 'done' | 'error'

export interface Item {
  id: string
  name: string // original file name
  bitmap: ImageBitmap // decoded (possibly downscaled) source
  width: number
  height: number
  status: ItemStatus
  mask?: MaskResult
  error?: string
  background: Background
}
