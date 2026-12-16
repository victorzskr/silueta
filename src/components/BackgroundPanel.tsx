import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, CSSProperties } from 'react'
import { loadImage } from '../lib/image'
import { DEFAULT_BLUR, GRADIENTS, RAINBOW, SWATCHES } from '../state/backgrounds'
import type { GradientPreset } from '../state/backgrounds'
import { useToast } from '../state/toast'
import type { Background } from '../types'
import { Icon } from './Icons'

type Kind = Background['kind']

interface Props {
  background: Background
  itemCount: number
  onChange: (bg: Background) => void
  onApplyAll: (bg: Background) => void
}

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'transparent', label: 'Transparente' },
  { kind: 'color', label: 'Color' },
  { kind: 'gradient', label: 'Degradado' },
  { kind: 'blur', label: 'Desenfoque' },
  { kind: 'image', label: 'Tu imagen' },
]

const css = (vars: Record<string, string>) => vars as CSSProperties
const gradientCss = (g: Pick<GradientPreset, 'from' | 'to' | 'angle'>) => `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`

function BitmapPreview({ bitmap }: { bitmap: ImageBitmap }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx) return
    const s = Math.max(c.width / bitmap.width, c.height / bitmap.height)
    const w = bitmap.width * s
    const h = bitmap.height * s
    ctx.clearRect(0, 0, c.width, c.height)
    try {
      ctx.drawImage(bitmap, (c.width - w) / 2, (c.height - h) / 2, w, h)
    } catch {
      // closed bitmap
    }
  }, [bitmap])
  return <canvas ref={ref} width={96} height={96} className="kind__canvas" aria-hidden="true" />
}

export default function BackgroundPanel({ background, itemCount, onChange, onApplyAll }: Props) {
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  // What the user last picked for each kind, so switching kinds doesn't lose it.
  const [memo, setMemo] = useState({
    color: SWATCHES[1].color,
    gradient: GRADIENTS[0] as Pick<GradientPreset, 'from' | 'to' | 'angle'>,
    radius: DEFAULT_BLUR,
    image: null as ImageBitmap | null,
  })

  const kind = background.kind
  const color = background.kind === 'color' ? background.color : memo.color
  const gradient = background.kind === 'gradient' ? background : memo.gradient
  const radius = background.kind === 'blur' ? background.radius : memo.radius
  const image = background.kind === 'image' ? background.image : memo.image

  const apply = (bg: Background) => {
    if (bg.kind === 'color') setMemo((m) => ({ ...m, color: bg.color }))
    else if (bg.kind === 'gradient') setMemo((m) => ({ ...m, gradient: bg }))
    else if (bg.kind === 'blur') setMemo((m) => ({ ...m, radius: bg.radius }))
    else if (bg.kind === 'image') setMemo((m) => ({ ...m, image: bg.image }))
    onChange(bg)
  }

  const pickKind = (k: Kind) => {
    if (k === kind) return
    if (k === 'transparent') apply({ kind: 'transparent' })
    else if (k === 'color') apply({ kind: 'color', color: memo.color })
    else if (k === 'gradient') apply({ kind: 'gradient', ...memo.gradient })
    else if (k === 'blur') apply({ kind: 'blur', radius: memo.radius })
    else if (memo.image) apply({ kind: 'image', image: memo.image })
    else fileRef.current?.click()
  }

  const onImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      apply({ kind: 'image', image: await loadImage(file, 2048) })
    } catch (err) {
      toast.show(err instanceof Error ? err.message : 'No se pudo abrir esa imagen.', 'error')
    }
  }

  const kindPreview = (k: Kind) => {
    switch (k) {
      case 'transparent':
        return <span className="kind__preview kind__preview--checker" />
      case 'color':
        return <span className="kind__preview" style={css({ '--c': color })} />
      case 'gradient':
        return <span className="kind__preview" style={css({ '--c': gradientCss(gradient) })} />
      case 'blur':
        return (
          <span className="kind__preview kind__preview--blur">
            <Icon name="drop" size={20} />
          </span>
        )
      case 'image':
        return (
          <span className="kind__preview kind__preview--image">
            {image ? <BitmapPreview bitmap={image} /> : <Icon name="image" size={20} />}
          </span>
        )
    }
  }

  return (
    <section className="panel card" aria-labelledby="bg-title">
      <h2 id="bg-title" className="panel__title">
        Fondo
      </h2>

      <div className="kinds" role="radiogroup" aria-label="Tipo de fondo">
        {KINDS.map(({ kind: k, label }) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} className={`kind${kind === k ? ' is-active' : ''}`} onClick={() => pickKind(k)}>
            {kindPreview(k)}
            <span className="kind__label">{label}</span>
          </button>
        ))}
      </div>

      <input ref={fileRef} className="sr-only" type="file" accept="image/*" onChange={onImageFile} tabIndex={-1} aria-label="Elegir imagen de fondo" />

      {kind === 'transparent' ? <p className="panel__hint">El fondo se elimina y la imagen queda con transparencia (mejor en PNG o WebP).</p> : null}

      {kind === 'color' ? (
        <div className="options" role="group" aria-label="Color de fondo">
          <ul className="swatches">
            {SWATCHES.map((s) => (
              <li key={s.color}>
                <button
                  type="button"
                  className={`swatch${color.toLowerCase() === s.color ? ' is-active' : ''}`}
                  style={css({ '--c': s.color })}
                  aria-label={s.name}
                  aria-pressed={color.toLowerCase() === s.color}
                  title={s.name}
                  onClick={() => apply({ kind: 'color', color: s.color })}
                />
              </li>
            ))}
            <li>
              <label className="swatch swatch--custom" style={css({ '--c': RAINBOW })} title="Elegir otro color">
                <span className="sr-only">Elegir otro color</span>
                <input type="color" value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#ffffff'} onChange={(e) => apply({ kind: 'color', color: e.target.value })} />
                <Icon name="plus" size={16} />
              </label>
            </li>
          </ul>
        </div>
      ) : null}

      {kind === 'gradient' ? (
        <ul className="gradients" role="group" aria-label="Degradados">
          {GRADIENTS.map((g) => {
            const active = gradient.from === g.from && gradient.to === g.to
            return (
              <li key={g.name}>
                <button
                  type="button"
                  className={`gradient${active ? ' is-active' : ''}`}
                  style={css({ '--c': gradientCss(g) })}
                  aria-label={g.name}
                  aria-pressed={active}
                  title={g.name}
                  onClick={() => apply({ kind: 'gradient', from: g.from, to: g.to, angle: g.angle })}
                />
              </li>
            )
          })}
        </ul>
      ) : null}

      {kind === 'blur' ? (
        <div className="options">
          <label className="range">
            <span className="range__head">
              <span>Desenfocar foto</span>
              <output>{radius} px</output>
            </span>
            <input type="range" min={2} max={80} step={1} value={radius} onChange={(e) => apply({ kind: 'blur', radius: Number(e.target.value) })} />
          </label>
        </div>
      ) : null}

      {kind === 'image' ? (
        <div className="options">
          <button type="button" className="btn btn--secondary btn--small" onClick={() => fileRef.current?.click()}>
            <Icon name="image" size={16} /> {image ? 'Cambiar imagen' : 'Elegir imagen'}
          </button>
        </div>
      ) : null}

      {itemCount > 1 ? (
        <button type="button" className="btn btn--ghost btn--small panel__all" onClick={() => onApplyAll(background)}>
          Aplicar a todas ({itemCount})
        </button>
      ) : null}
    </section>
  )
}
