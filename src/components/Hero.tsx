import { SAMPLES } from '../lib/sample'
import type { Sample } from '../lib/sample'
import Dropzone from './Dropzone'
import { Icon } from './Icons'
import type { IconName } from './Icons'

interface Props {
  onFiles: (files: File[]) => void
  onSample: (sample: Sample) => void
  onIntent: () => void
  dragging: boolean
  busy: boolean
}

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'lock', title: 'Privado', text: 'La IA corre en tu dispositivo. Tus fotos no se suben a ningún sitio.' },
  { icon: 'gift', title: 'Gratis y sin registro', text: 'Sin cuentas, sin marcas de agua y sin límites de uso.' },
  { icon: 'download', title: 'Calidad completa', text: 'Descarga en PNG, WebP o JPG en alta resolución. El modelo queda en caché para la próxima vez.' },
]

export default function Hero({ onFiles, onSample, onIntent, dragging, busy }: Props) {
  return (
    <section className="hero container" aria-labelledby="hero-title">
      <p className="hero__eyebrow">
        <Icon name="sparkles" size={14} /> IA en tu navegador
      </p>
      <h1 id="hero-title" className="hero__title">
        Quita el fondo de tus fotos <em>en segundos</em>
      </h1>
      <p className="hero__sub">Todo ocurre en tu navegador: tus fotos nunca salen de tu dispositivo.</p>

      <div className="hero__drop">
        <Dropzone onFiles={onFiles} hot={dragging} busy={busy} onIntent={onIntent} />
      </div>

      {SAMPLES.length > 0 ? (
        <div className="samples">
          <p className="samples__label">o prueba con un ejemplo</p>
          <ul className="samples__list">
            {SAMPLES.map((s) => (
              <li key={s.id}>
                <button type="button" className="sample" onClick={() => onSample(s)} disabled={busy} aria-label={`Probar con el ejemplo: ${s.label}`} title={s.label}>
                  <img src={s.thumb} alt="" loading="lazy" decoding="async" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ul className="features">
        {FEATURES.map((f) => (
          <li key={f.title} className="feature">
            <span className="feature__icon">
              <Icon name={f.icon} size={20} />
            </span>
            <div>
              <h2 className="feature__title">{f.title}</h2>
              <p className="feature__text">{f.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
