import { Icon } from './Icons'

export default function DropOverlay({ visible }: { visible: boolean }) {
  return (
    <div className={`drop-overlay${visible ? ' is-visible' : ''}`} aria-hidden="true">
      <div className="drop-overlay__box">
        <span className="drop-overlay__icon">
          <Icon name="upload" size={34} />
        </span>
        <p>Suelta para añadir tus fotos</p>
      </div>
    </div>
  )
}
