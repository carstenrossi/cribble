// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePwa } from './usePwa.ts'

afterEach(() => {
  cleanup()
})

function Probe() {
  const pwa = usePwa()
  return (
    <div>
      <span data-testid="can">{String(pwa.canInstall)}</span>
      <button type="button" onClick={() => void pwa.install()}>
        install
      </button>
    </div>
  )
}

function installPrompt(): Event & { prompt: ReturnType<typeof vi.fn> } {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>
    userChoice: Promise<{ outcome: 'accepted' }>
  }
  event.prompt = vi.fn(() => Promise.resolve())
  event.userChoice = Promise.resolve({ outcome: 'accepted' })
  return event
}

describe('usePwa', () => {
  it('bietet die Installation an, ruft prompt auf und setzt nach appinstalled zurück', async () => {
    render(<Probe />)
    expect(screen.getByTestId('can').textContent).toBe('false')

    const event = installPrompt()
    await act(async () => {
      window.dispatchEvent(event)
    })
    expect(event.defaultPrevented).toBe(true)
    expect(screen.getByTestId('can').textContent).toBe('true')

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'install' }))
    })
    expect(event.prompt).toHaveBeenCalledOnce()
    expect(screen.getByTestId('can').textContent).toBe('false')

    await act(async () => {
      window.dispatchEvent(installPrompt())
    })
    expect(screen.getByTestId('can').textContent).toBe('true')
    await act(async () => {
      window.dispatchEvent(new Event('appinstalled'))
    })
    expect(screen.getByTestId('can').textContent).toBe('false')
  })
})
