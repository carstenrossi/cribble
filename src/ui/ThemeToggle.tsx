import type { Theme } from './theme.ts'

/** Schaltet zwischen hellem und dunklem Design. Die Beschriftung nennt das Ziel. */
export function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle(): void }) {
  const toLight = theme === 'dark'
  return (
    <button
      type="button"
      className="button theme-toggle"
      title={toLight ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'}
      aria-label={toLight ? 'Helles Design' : 'Dunkles Design'}
      onClick={onToggle}
    >
      {toLight ? <SunIcon /> : <MoonIcon />}
      <span className="theme-toggle-label">{toLight ? 'Hell' : 'Dunkel'}</span>
    </button>
  )
}

function SunIcon() {
  return (
    <svg className="theme-toggle-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg className="theme-toggle-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
