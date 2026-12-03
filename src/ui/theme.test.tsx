// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { THEME_STORAGE_KEY, applyTheme, loadTheme, saveTheme } from './theme.ts'
import { ThemeToggle } from './ThemeToggle.tsx'

function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear() {
      items.clear()
    },
    getItem(key: string) {
      return items.get(key) ?? null
    },
    key(index: number) {
      return [...items.keys()][index] ?? null
    },
    removeItem(key: string) {
      items.delete(key)
    },
    setItem(key: string, value: string) {
      items.set(key, value)
    },
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Design hell und dunkel', () => {
  it('ist ohne gespeicherte Wahl und ohne Systemvorgabe dunkel', () => {
    expect(loadTheme(memoryStorage())).toBe('dark')
  })

  it('bleibt ohne gespeicherte Wahl dunkel, auch wenn das System hell ist', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('light') }))
    expect(loadTheme(memoryStorage())).toBe('dark')
  })

  it('merkt sich die Wahl', () => {
    const storage = memoryStorage()
    saveTheme(storage, 'light')
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(loadTheme(storage)).toBe('light')
  })

  it('ignoriert unbekannte Werte', () => {
    const storage = memoryStorage()
    storage.setItem(THEME_STORAGE_KEY, 'neon')
    expect(loadTheme(storage)).toBe('dark')
  })

  it('setzt das Design am Dokument', () => {
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('nennt im Knopf das Ziel und meldet den Klick', () => {
    const onToggle = vi.fn()
    render(<ThemeToggle theme="dark" onToggle={onToggle} />)
    const button = screen.getByRole('button', { name: 'Helles Design' })
    expect(button.textContent).toContain('Hell')
    fireEvent.click(button)
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
