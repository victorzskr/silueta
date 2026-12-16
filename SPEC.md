# Silueta — shared spec

**Product:** "Silueta" — quita el fondo de tus fotos con IA, 100% en tu navegador (privado: las imágenes nunca salen del dispositivo).
User flow: drop / paste / pick one or many images → model segments subject → before/after comparison slider →
pick a background (transparente, color sólido, degradado, desenfoque de la foto original, imagen propia) →
download (PNG/WebP/JPEG) or copy to clipboard. Multiple images = a strip/gallery to switch between; "Descargar todo".
All user-facing copy in **Spanish** (es-ES neutral, tú).

**Stack:** Vite 8 + React 19 + TypeScript 7 (strict-ish, see tsconfig.app.json: noUnusedLocals etc.), plain CSS with
tokens (`src/styles/tokens.css`), `@huggingface/transformers` v4 (WebGPU, WASM fallback) in a Web Worker. Vitest for unit tests.
No other runtime deps unless essential (no UI kits, no CSS frameworks). Deployed to GitHub Pages at
`https://victorzskr.github.io/silueta/` (vite `base: '/silueta/'` — always reference public assets via
`import.meta.env.BASE_URL` or relative paths, never absolute `/foo`).

## File ownership (do NOT edit files you don't own; create new files only inside your area)
| Area | Owner | Files |
|---|---|---|
| Contracts, tokens, config | Orchestrator | `src/types.ts`, `src/styles/tokens.css`, `src/main.tsx`, `vite.config.ts`, `tsconfig*.json`, `package.json` deps, `SPEC.md` |
| AI engine | Worker A | `src/ai/**` |
| UI | Worker B | `src/App.tsx`, `src/components/**`, `src/state/**`, `src/styles/app.css` |
| Image lib, tests, site & infra | Worker C | `src/lib/**`, `index.html`, `public/**`, `README.md`, `.github/**`, `scripts/**`, `LICENSE` |

If you need a contract change in `src/types.ts`, don't edit it — note it in your final report.
Need an npm package? Only Worker C may add devDependencies (report it). Don't run `git commit` — the orchestrator commits.

## Module interfaces (see `src/types.ts` for types)
- `src/ai/engine.ts` (A): `export const engine: Engine` (singleton, lazy: importing it must NOT download the model;
  the worker + transformers.js are only created on `load()`), plus `export function detectDevice(): Promise<Device>`.
- `src/lib/image.ts` (C):
  - `loadImage(file: Blob, maxSide = 2560): Promise<ImageBitmap>` — decodes (respecting EXIF orientation), downscales so max side ≤ maxSide. Throws `Error` with Spanish message for unsupported files.
  - `composite(source: ImageBitmap, mask: MaskResult, bg: Background, opts?: { scale?: number }): HTMLCanvasElement` — returns a canvas with the subject over the background (scale < 1 renders a smaller preview, e.g. for thumbnails).
  - `cutout(source: ImageBitmap, mask: MaskResult): HTMLCanvasElement` — subject with transparent background (same as composite with transparent).
  - `exportImage(canvas: HTMLCanvasElement, format: ExportFormat, quality = 0.92): Promise<Blob>` (JPEG flattens transparency onto white).
  - `outputName(originalName: string, format: ExportFormat): string` → e.g. `foto.jpg` → `foto-silueta.png`.
  - `downloadBlob(blob: Blob, filename: string): void`, `copyImageToClipboard(blob: Blob): Promise<void>` (PNG), `downloadAll(items: {blob: Blob; name: string}[]): Promise<void>` (sequential downloads, no zip dep).
  - pure helpers (unit tested): `fitWithin(w, h, maxSide)`, `applyMask(rgba: Uint8ClampedArray, mask: Uint8ClampedArray)`, `outputName`.
  - `src/lib/sample.ts`: `SAMPLES: { id: string; label: string; url: string }[]` — 3 small royalty-free sample photos placed in `public/samples/` (so users can try without their own photo).
- UI (B) consumes only the above. Theme: `document.documentElement.dataset.theme = 'light' | 'dark'` (absent = system), persisted in localStorage (try/catch).

## Design direction
Warm off-white / deep-ink dark, violet accent `--accent`, coral highlight `--accent-2`. Display font Fraunces (headings),
Inter (UI) — loaded from Google Fonts in index.html (C). Generous whitespace, rounded cards (`--radius-lg`), soft shadows,
checkerboard (`--checker-a/b`) behind transparent images. Micro-interactions with `--ease-out`/`--ease-spring`,
respect `prefers-reduced-motion`. Mobile-first, works from 360px wide. Keyboard + screen-reader accessible (labels,
focus rings via `--ring`, aria-live for status).
