import { useEngineSnapshot } from '../state/engineStore'
import { REPO_URL } from './Header'

export default function Footer() {
  const { info } = useEngineSnapshot()
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p>
          Hecho con{' '}
          <a href="https://huggingface.co/docs/transformers.js" target="_blank" rel="noopener noreferrer">
            Transformers.js
          </a>
          {info ? <> · Modelo: {info.label}</> : null} ·{' '}
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            Código abierto
          </a>
        </p>
        <p className="footer__privacy">Tus fotos se procesan en tu dispositivo y nunca se suben a ningún servidor.</p>
      </div>
    </footer>
  )
}
