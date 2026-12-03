// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Tour, placeTourCard } from './Tour.tsx'
import { tourSteps, tourStepsFor } from './texts.ts'
import { TOUR_STORAGE_KEY, useGuide } from './useGuide.ts'

afterEach(() => {
  cleanup()
})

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

function Harness({ storage, scythes = false }: { storage: Storage; scythes?: boolean }) {
  const guide = useGuide(storage, { scythes })
  return (
    <div>
      <button type="button" onClick={guide.startTour}>
        auf
      </button>
      {guide.tourStep === null ? (
        <p>geschlossen</p>
      ) : (
        <Tour
          step={guide.tourStep}
          scythes={scythes}
          onNext={guide.nextStep}
          onPrev={guide.prevStep}
          onEnd={guide.endTour}
        />
      )}
    </div>
  )
}

describe('Tour', () => {
  it('blättert und lässt sich überspringen', () => {
    const storage = memoryStorage()
    render(<Harness storage={storage} />)
    fireEvent.click(screen.getByRole('button', { name: 'auf' }))
    expect(screen.getByRole('dialog').textContent).toContain('Worum es geht')
    expect(screen.getByText('Schritt 1 von 10')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Zurück' }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }))
    expect(screen.getByRole('heading', { name: 'Das Brett' })).toBeTruthy()
    expect(screen.getByText('Schritt 2 von 10')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }))
    expect(screen.getByRole('heading', { name: 'Worum es geht' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Überspringen' }))
    expect(screen.getByText('geschlossen')).toBeTruthy()
    expect(storage.getItem(TOUR_STORAGE_KEY)).toBe('1')
  })

  it('schließt mit Escape und blättert mit den Pfeiltasten', () => {
    const storage = memoryStorage()
    render(<Harness storage={storage} />)
    fireEvent.click(screen.getByRole('button', { name: 'auf' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' })
    expect(screen.getByRole('heading', { name: 'Das Brett' })).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowLeft' })
    expect(screen.getByRole('heading', { name: 'Worum es geht' })).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.getByText('geschlossen')).toBeTruthy()
    expect(storage.getItem(TOUR_STORAGE_KEY)).toBe('1')
  })

  it('zählt mit und ohne Sensen und beendet den letzten Schritt', () => {
    for (const scythes of [false, true]) {
      const storage = memoryStorage()
      const steps = tourStepsFor({ scythes })
      const { unmount } = render(<Harness storage={storage} scythes={scythes} />)
      fireEvent.click(screen.getByRole('button', { name: 'auf' }))
      for (let step = 0; step < steps.length; step += 1) {
        expect(screen.getByText(`Schritt ${step + 1} von ${steps.length}`)).toBeTruthy()
        expect(screen.getByRole('heading', { name: steps[step]?.title })).toBeTruthy()
        const name = step === steps.length - 1 ? "Los geht's" : 'Weiter'
        fireEvent.click(screen.getByRole('button', { name: name }))
      }
      expect(screen.getByText('geschlossen')).toBeTruthy()
      expect(storage.getItem(TOUR_STORAGE_KEY)).toBe('1')
      unmount()
    }
  })

  it('zeigt die Sense vor dem Guide und hebt die Bank hervor', () => {
    const steps = tourStepsFor({ scythes: true })
    const sense = steps.length - 2
    expect(steps[sense]?.title).toBe('Die Sense')
    expect(steps[sense]?.target).toBe('rack')
    expect(steps[steps.length - 1]?.title).toBe('Der Guide')
    expect(tourStepsFor({ scythes: false }).map((step) => step.title)).not.toContain('Die Sense')

    const rack = document.createElement('div')
    rack.dataset.tour = 'rack'
    document.body.append(rack)
    rack.getBoundingClientRect = () => ({
      x: 20,
      y: 400,
      top: 400,
      left: 20,
      bottom: 460,
      right: 280,
      width: 260,
      height: 60,
      toJSON() {
        return {}
      },
    })
    render(<Tour step={sense} scythes onNext={() => {}} onPrev={() => {}} onEnd={() => {}} />)
    expect(screen.getByText(`Schritt ${sense + 1} von ${steps.length}`)).toBeTruthy()
    expect(document.querySelector('[data-tour-spot="rack"]')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Die Sense' }).parentElement?.textContent).toContain(
      'Sonderstein',
    )
    rack.remove()
  })

  it('beendet die Tour beim letzten Schritt', () => {
    let ended = false
    render(
      <Tour
        step={tourSteps.length - 1}
        onNext={() => {
          throw new Error('Weiter darf den letzten Schritt nicht nur umblättern')
        }}
        onPrev={() => {}}
        onEnd={() => {
          ended = true
        }}
      />,
    )
    expect(screen.getByText(`Schritt ${tourSteps.length} von ${tourSteps.length}`)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: "Los geht's" }))
    expect(ended).toBe(true)
  })

  it('beendet den letzten Schritt auch mit der rechten Pfeiltaste', () => {
    let ended = false
    render(
      <Tour
        step={tourSteps.length - 1}
        onNext={() => {}}
        onPrev={() => {}}
        onEnd={() => {
          ended = true
        }}
      />,
    )
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' })
    expect(ended).toBe(true)
  })

  it('setzt den Spotlight auf das Zielelement', () => {
    const board = document.createElement('div')
    board.dataset.tour = 'board'
    document.body.append(board)
    board.getBoundingClientRect = () => ({
      x: 40,
      y: 100,
      top: 100,
      left: 40,
      bottom: 300,
      right: 340,
      width: 300,
      height: 200,
      toJSON() {
        return {}
      },
    })
    render(<Tour step={1} onNext={() => {}} onPrev={() => {}} onEnd={() => {}} />)
    const spot = document.querySelector('[data-tour-spot="board"]')
    expect(spot).toBeTruthy()
    const style = (spot as HTMLElement).style
    expect(Number.parseFloat(style.top)).toBeLessThan(100)
    expect(Number.parseFloat(style.left)).toBeLessThan(40)
    expect(Number.parseFloat(style.width)).toBeGreaterThan(300)
    expect(Number.parseFloat(style.height)).toBeGreaterThan(200)
    expect(document.querySelector('.tour-card')?.textContent).toContain('Das Brett')
    board.remove()
  })

  it('zeigt ohne Ziel die Karte in der Mitte und ohne Spotlight', () => {
    render(<Tour step={0} onNext={() => {}} onPrev={() => {}} onEnd={() => {}} />)
    expect(document.querySelector('.tour-spot')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Worum es geht' })).toBeTruthy()
  })
})

describe('placeTourCard', () => {
  it('stellt die Karte unter ein kleines Ziel und hält sie im schmalen Fenster', () => {
    const pos = placeTourCard(
      { top: 20, left: 16, width: 48, height: 36 },
      { width: 340, height: 160 },
      { width: 380, height: 700 },
    )
    expect(pos.top).toBe(68)
    expect(pos.left).toBe(16)
    expect(pos.left + 340).toBeLessThanOrEqual(370)
    expect(pos.top + 160).toBeLessThanOrEqual(690)
  })

  it('hält die Karte im Fenster, wenn das Ziel fast alles füllt', () => {
    const card = { width: 340, height: 180 }
    const viewport = { width: 380, height: 700 }
    const pos = placeTourCard({ top: 0, left: 0, width: 360, height: 640 }, card, viewport)
    expect(pos.left).toBeGreaterThanOrEqual(10)
    expect(pos.top).toBeGreaterThanOrEqual(10)
    expect(pos.left + card.width).toBeLessThanOrEqual(viewport.width - 10)
    expect(pos.top + card.height).toBeLessThanOrEqual(viewport.height - 10)
  })

  it('setzt die Karte ohne Ziel in die Mitte', () => {
    const pos = placeTourCard(null, { width: 200, height: 120 }, { width: 380, height: 700 })
    expect(pos.top).toBe(290)
    expect(pos.left).toBe(90)
  })
})
