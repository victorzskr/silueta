import type { ThemeMode } from '../state/theme'
import { Icon } from './Icons'

export const REPO_URL = 'https://github.com/victorzskr/silueta'

export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="logo__mark" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="10" className="logo__bg" />
      <path
        className="logo__figure"
        d="M16 7.5a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2zM7.6 25.2c.6-4.5 4-7.1 8.4-7.1s7.8 2.6 8.4 7.1c.1.7-.4 1.3-1.1 1.3H8.7c-.7 0-1.2-.6-1.1-1.3z"
      />
      <path
        className="logo__edge"
        d="M16 5.2a6.9 6.9 0 0 1 6.9 6.9c0 2-.8 3.8-2.2 5.1 3.2 1.2 5.3 3.8 5.7 7.2.2 1.4-.9 2.6-2.3 2.6H9.9c-1.4 0-2.5-1.2-2.3-2.6.4-3.4 2.5-6 5.7-7.2a6.9 6.9 0 0 1-2.2-5.1A6.9 6.9 0 0 1 16 5.2z"
      />
    </svg>
  )
}

const THEME_LABEL: Record<ThemeMode, string> = {
  system: 'automático',
  light: 'claro',
  dark: 'oscuro',
}
const THEME_NEXT: Record<ThemeMode, string> = {
  system: 'claro',
  light: 'oscuro',
  dark: 'automático',
}
const THEME_ICON = { system: 'monitor', light: 'sun', dark: 'moon' } as const

interface Props {
  theme: ThemeMode
  onToggleTheme: () => void
}

export default function Header({ theme, onToggleTheme }: Props) {
  return (
    <header className="header">
      <div className="container header__inner">
        <a className="logo" href="./" aria-label="Silueta, inicio">
          <LogoMark />
          <span className="logo__word">Silueta</span>
        </a>
        <nav className="header__actions" aria-label="Opciones">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={`Tema ${THEME_LABEL[theme]}. Cambiar a ${THEME_NEXT[theme]}`}
            title={`Tema: ${THEME_LABEL[theme]}`}
          >
            <Icon name={THEME_ICON[theme]} />
          </button>
          <a className="icon-btn" href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="Código en GitHub" title="Código en GitHub">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false">
              <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
            </svg>
          </a>
        </nav>
      </div>
    </header>
  )
}
