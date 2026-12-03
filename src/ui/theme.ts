import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'cribble.theme.v1'

/** Farbe der Browser-Leiste je Design, passend zu --bg in index.css. */
const THEME_COLOR: Record<Theme, string> = { dark: '#0e1116', light: '#f4f1ea' }

/** Gespeicherte Wahl, sonst die Einstellung des Systems, sonst dunkel. */
export function loadTheme(storage: Storage | undefined): Theme {
  const saved = safeGet(storage)
  if (saved === 'dark' || saved === 'light') return saved
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-color-scheme: light)').matches) return 'light'
  }
  return 'dark'
}

export function saveTheme(storage: Storage | undefined, theme: Theme): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Ohne Speicher gilt die Wahl nur bis zum Neuladen.
  }
}

export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLOR[theme])
}

export function useTheme(storage: Storage | undefined): { theme: Theme; toggle(): void } {
  const [theme, setTheme] = useState<Theme>(() => loadTheme(storage))

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    saveTheme(storage, next)
    setTheme(next)
  }

  return { theme, toggle }
}

function safeGet(storage: Storage | undefined): string | null {
  try {
    return storage?.getItem(THEME_STORAGE_KEY) ?? null
  } catch {
    return null
  }
}
