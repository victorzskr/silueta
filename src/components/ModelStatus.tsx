import { retryModel, useEngineSnapshot } from '../state/engineStore'
import { Icon } from './Icons'

function mb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1).replace('.', ',')
}

export default function ModelStatus() {
  const { status, info } = useEngineSnapshot()
  const sizeMB = info?.approxSizeMB

  let body
  let variant: string = status.state
  let announce = ''

  if (status.state === 'idle') {
    announce = 'El modelo de IA se descargará al añadir tu primera foto.'
    body = (
      <>
        <span className="status__dot" aria-hidden="true" />
        <span>
          IA lista para cargarse{sizeMB ? <> · descarga única de ~{sizeMB} MB</> : null}
        </span>
      </>
    )
  } else if (status.state === 'loading') {
    const pct = Math.round(Math.min(1, Math.max(0, status.progress)) * 100)
    const total = status.totalBytes > 0 ? status.totalBytes : (sizeMB ?? 0) * 1024 * 1024
    const loaded = status.totalBytes > 0 ? status.loadedBytes : Math.round(status.progress * total)
    announce = `Descargando el modelo de IA, ${Math.floor(pct / 25) * 25}%. Es una descarga única que se guarda en tu navegador.`
    body = (
      <>
        <span className="status__spinner" aria-hidden="true" />
        <div className="status__col" aria-hidden="true">
          <span>
            Descargando el modelo… <strong>{pct}%</strong>
            {total > 0 ? (
              <span className="status__muted">
                {' '}
                · {mb(loaded)} / {mb(total)} MB
              </span>
            ) : null}
          </span>
          <span className="status__bar">
            <span className="status__fill" style={{ transform: `scaleX(${Math.max(0.02, pct / 100)})` }} />
          </span>
          <span className="status__hint">Descarga única: se guarda en tu navegador y no vuelve a hacer falta.</span>
        </div>
      </>
    )
  } else if (status.state === 'ready') {
    announce = status.device === 'webgpu' ? 'Modelo listo. Acelerado por GPU.' : 'Modelo listo. Modo compatibilidad.'
    body = (
      <>
        <span className="status__ok" aria-hidden="true">
          <Icon name="check" size={12} />
        </span>
        <span>
          Modelo listo · <strong>{status.device === 'webgpu' ? 'Acelerado por GPU' : 'Modo compatibilidad (CPU)'}</strong>
        </span>
      </>
    )
  } else {
    variant = 'error'
    announce = `No se pudo cargar el modelo. ${status.message}`
    body = (
      <>
        <span className="status__err" aria-hidden="true">
          <Icon name="alert" size={14} />
        </span>
        <span className="status__msg">No se pudo cargar el modelo. {status.message}</span>
        <button type="button" className="btn btn--small btn--secondary" onClick={retryModel}>
          <Icon name="retry" size={14} /> Reintentar
        </button>
      </>
    )
  }

  return (
    <div className="statusbar container">
      <div className={`status status--${variant}`} aria-live="polite" aria-atomic="true">
        {status.state === 'loading' ? <span className="sr-only">{announce}</span> : null}
        {body}
      </div>
    </div>
  )
}
