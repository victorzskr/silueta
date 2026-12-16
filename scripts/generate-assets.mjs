// Generates the brand assets in public/ (favicon.svg, PNG icons, og-image.png)
// and the sample thumbnails. Run with: node scripts/generate-assets.mjs
// Uses @resvg/resvg-js (SVG → PNG, with bundled fonts so text always renders)
// and sharp (thumbnails). Output files are committed; this is not part of the build.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = path.join(root, 'public')
const fonts = ['Fraunces-Bold.ttf', 'Inter-Medium.ttf'].map((f) => path.join(root, 'scripts', 'fonts', f))

const VIOLET = '#6d4aff'
const VIOLET_DEEP = '#4b2fd6'
const CORAL = '#ff6a3d'

/** Brand mark: a head-and-shoulders silhouette with a dashed coral "selection" outline (see markSvg). */
function markSvg({ size = 64, rounded = true } = {}) {
  const rx = rounded ? 15 : 0
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
  <defs>
    <linearGradient id="bg" x1="8" y1="0" x2="56" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#8a6bff"/>
      <stop offset="1" stop-color="${VIOLET_DEEP}"/>
    </linearGradient>
    <clipPath id="tile"><rect width="64" height="64" rx="${rx}"/></clipPath>
    <mask id="m-head" maskUnits="userSpaceOnUse" x="-20" y="-20" width="104" height="104"><rect x="-20" y="-20" width="104" height="104" fill="#fff"/><path d="M6.5 80 L6.5 76 C6.5 46 18 35 32 35 C46 35 57.5 46 57.5 76 L57.5 80 Z" fill="#000"/></mask>
    <mask id="m-body" maskUnits="userSpaceOnUse" x="-20" y="-20" width="104" height="104"><rect x="-20" y="-20" width="104" height="104" fill="#fff"/><circle cx="32" cy="25" r="14.2" fill="#000"/></mask>
  </defs>
  <g clip-path="url(#tile)">
    <rect width="64" height="64" fill="url(#bg)"/>
    <g mask="url(#m-head)"><circle cx="32" cy="25" r="14.2" fill="none" stroke="${CORAL}" stroke-width="3" stroke-dasharray="6 5.5" stroke-linecap="round"/></g>
      <g mask="url(#m-body)"><path d="M6.5 76 C6.5 46 18 35 32 35 C46 35 57.5 46 57.5 76" fill="none" stroke="${CORAL}" stroke-width="3" stroke-dasharray="6 5.5" stroke-linecap="round"/></g>
    <g fill="#ffffff">
      <circle cx="32" cy="25" r="10.5"/>
      <path d="M10 72 C10 48 19 38.5 32 38.5 C45 38.5 54 48 54 72 Z"/>
    </g>
  </g>
</svg>`
}

function ogSvg() {
  const W = 1200
  const H = 630
  // checkerboard card on the right
  const cx = 770, cy = 95, cw = 360, ch = 440
  const sq = 24
  let checks = ''
  for (let y = 0; y < ch / sq; y++)
    for (let x = 0; x < cw / sq; x++)
      if ((x + y) % 2 === 0) checks += `<rect x="${cx + x * sq}" y="${cy + y * sq}" width="${sq}" height="${sq}" fill="#ffffff" fill-opacity="0.10"/>`
  // silhouette scaled into the card: mark space is 64×64 → card centre
  const s = 5.6
  const tx = cx + cw / 2 - 32 * s
  const ty = cy + 8
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#7a58ff"/>
      <stop offset="0.6" stop-color="#4b2fd6"/>
      <stop offset="1" stop-color="#2a1a8a"/>
    </linearGradient>
    <radialGradient id="glow" cx="1000" cy="560" r="520" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="${CORAL}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${CORAL}" stop-opacity="0"/>
    </radialGradient>
        <mask id="m-head" maskUnits="userSpaceOnUse" x="-20" y="-20" width="104" height="104"><rect x="-20" y="-20" width="104" height="104" fill="#fff"/><path d="M6.5 80 L6.5 76 C6.5 46 18 35 32 35 C46 35 57.5 46 57.5 76 L57.5 80 Z" fill="#000"/></mask>
    <mask id="m-body" maskUnits="userSpaceOnUse" x="-20" y="-20" width="104" height="104"><rect x="-20" y="-20" width="104" height="104" fill="#fff"/><circle cx="32" cy="25" r="14.2" fill="#000"/></mask>
    <clipPath id="card"><rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="34"/></clipPath>
    <linearGradient id="markbg" x1="8" y1="0" x2="56" y2="64" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#8a6bff"/><stop offset="1" stop-color="${VIOLET_DEEP}"/>
    </linearGradient>
    <clipPath id="tile"><rect width="64" height="64" rx="15"/></clipPath>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>

  <!-- brand lockup -->
  <g transform="translate(80 108) scale(1.5)">
    <g clip-path="url(#tile)">
      <rect width="64" height="64" fill="#ffffff"/>
      <g fill="${VIOLET}"><circle cx="32" cy="25" r="10.5"/><path d="M10 72 C10 48 19 38.5 32 38.5 C45 38.5 54 48 54 72 Z"/></g>
    </g>
  </g>
  <text x="196" y="190" font-family="Fraunces 72pt" font-weight="700" font-size="104" fill="#ffffff" letter-spacing="-2">Silueta</text>
  <text x="80" y="330" font-family="Fraunces 72pt" font-weight="700" font-size="58" fill="#ffffff" letter-spacing="-1">Quita el fondo de tus</text>
  <text x="80" y="398" font-family="Fraunces 72pt" font-weight="700" font-size="58" fill="#ffffff" letter-spacing="-1">fotos con IA —</text>
  <text x="80" y="466" font-family="Fraunces 72pt" font-weight="700" font-size="58" fill="${CORAL}" letter-spacing="-1">gratis y 100% privado</text>
  <text x="80" y="540" font-family="Inter" font-weight="500" font-size="28" fill="#ffffff" fill-opacity="0.78">Todo ocurre en tu navegador · Sin subir nada</text>

  <!-- before/after card -->
  <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="34" fill="#ffffff" fill-opacity="0.10"/>
  <g clip-path="url(#card)">
    ${checks}
    <g transform="translate(${tx} ${ty}) scale(${s})">
      <g mask="url(#m-head)"><circle cx="32" cy="25" r="14.2" fill="none" stroke="${CORAL}" stroke-width="2.4" stroke-dasharray="6 5.5" stroke-linecap="round"/></g>
      <g mask="url(#m-body)"><path d="M6.5 76 C6.5 46 18 35 32 35 C46 35 57.5 46 57.5 76" fill="none" stroke="${CORAL}" stroke-width="2.4" stroke-dasharray="6 5.5" stroke-linecap="round"/></g>
      <g fill="#ffffff"><circle cx="32" cy="25" r="10.5"/><path d="M10 72 C10 48 19 38.5 32 38.5 C45 38.5 54 48 54 72 Z"/></g>
    </g>
  </g>
  <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="34" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>
</svg>`
}

function render(svg, width) {
  const r = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Inter' },
  })
  return r.render().asPng()
}

await mkdir(pub, { recursive: true })

// --- brand mark ---
const mark = markSvg()
await writeFile(path.join(pub, 'favicon.svg'), mark)
for (const [name, size] of [
  ['favicon-32.png', 32],
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  // Apple/Android icons: keep the rounded tile for "any" icons; Apple masks it itself.
  const svg = name === 'apple-touch-icon.png' ? markSvg({ rounded: false }) : mark
  await writeFile(path.join(pub, name), render(svg, size))
  console.log('✔', name)
}

// --- social card ---
await writeFile(path.join(pub, 'og-image.png'), render(ogSvg(), 1200))
console.log('✔ og-image.png')

// --- sample thumbnails ---
const samples = path.join(pub, 'samples')
for (const id of ['retrato', 'mascota', 'producto']) {
  const input = path.join(samples, `${id}.jpg`)
  if (!existsSync(input)) continue
  const buf = await sharp(await readFile(input))
    .resize(240, 240, { fit: 'cover', position: id === 'retrato' ? 'attention' : 'centre' })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer()
  await writeFile(path.join(samples, `${id}-thumb.jpg`), buf)
  console.log('✔', `${id}-thumb.jpg`, buf.length, 'bytes')
}
