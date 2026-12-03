// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { applyMove, createEmptyBoard } from '../engine/board.ts'
import { ALPHABET } from '../engine/types.ts'
import type { Board } from '../engine/types.ts'
import { PlayArea } from './PlayArea.tsx'
import { createPlacement } from './placement.ts'
import type { BoardHighlight } from './Board.tsx'
import type { PlacementState } from './placement.ts'

afterEach(() => {
  cleanup()
})

function Harness({
  disabled = false,
  highlights,
  board,
}: {
  disabled?: boolean
  highlights?: BoardHighlight[]
  board?: Board
}) {
  const [placement, setPlacement] = useState<PlacementState>(() => createPlacement(['E', '?']))
  const fixedBoard =
    board ??
    applyMove(createEmptyBoard(), {
      placements: [{ row: 0, col: 0, letter: 'H', blank: false }],
    })
  return (
    <PlayArea
      board={fixedBoard}
      placement={placement}
      onPlacementChange={setPlacement}
      highlights={highlights}
      disabled={disabled}
    />
  )
}

function cell(row: number, col: number): HTMLElement {
  const element = document.querySelector(`[data-row="${row}"][data-col="${col}"]`)
  if (!(element instanceof HTMLElement)) throw new Error(`Feld ${row},${col} fehlt`)
  return element
}

function rackButton(letter: string): HTMLButtonElement {
  const rack = document.querySelector('[data-tour="rack"]')
  const button = Array.from(rack?.querySelectorAll('button') ?? []).find((element) =>
    element.textContent?.includes(letter),
  )
  if (!(button instanceof HTMLButtonElement)) throw new Error(`Stein ${letter} nicht auf der Bank`)
  return button
}

describe('PlayArea', () => {
  it('legt einen Stein durch Antippen und holt ihn zurück', () => {
    render(<Harness />)
    expect(document.querySelectorAll('[data-tour="board"] [data-row]')).toHaveLength(225)
    expect(document.querySelector('[data-tour="center"]')?.getAttribute('data-row')).toBe('7')
    expect(document.querySelector('[data-tour="center"]')?.getAttribute('data-col')).toBe('7')

    fireEvent.click(rackButton('E'))
    fireEvent.click(cell(0, 1))
    expect(cell(0, 1).textContent).toContain('E')
    expect(cell(0, 1).querySelector('.is-pending')).not.toBeNull()
    expect(cell(0, 1).getAttribute('data-pending')).toBe('true')
    expect(() => rackButton('E')).toThrow()

    fireEvent.click(cell(0, 1))
    expect(cell(0, 1).querySelector('.tile')).toBeNull()
    expect(rackButton('E').textContent).toContain('E')
  })

  it('nimmt auf einem festen Feld nichts an', () => {
    render(<Harness />)
    expect(cell(0, 0).textContent).toContain('H')
    fireEvent.click(rackButton('E'))
    fireEvent.click(cell(0, 0))
    expect(cell(0, 0).textContent).toContain('H')
    expect(cell(0, 0).textContent).not.toContain('E')
    expect(cell(0, 0).querySelector('.is-pending')).toBeNull()
    expect(rackButton('E')).toBeTruthy()
  })

  it('öffnet für einen Blanko den Dialog und legt den gewählten Buchstaben', () => {
    render(<Harness />)
    fireEvent.click(rackButton('?'))
    fireEvent.click(cell(0, 1))
    const dialog = document.querySelector('[role="dialog"]')
    if (!(dialog instanceof HTMLElement)) throw new Error('Dialog fehlt')
    expect(dialog.textContent).toContain('Welcher Buchstabe soll der Blanko sein?')
    const letters = Array.from(dialog.querySelectorAll('button')).map((button) => button.textContent)
    for (const letter of ALPHABET) expect(letters).toContain(letter)
    expect(letters).toContain('Abbrechen')
    expect(cell(0, 1).querySelector('.tile')).toBeNull()

    const ae = Array.from(dialog.querySelectorAll('button')).find((button) => button.textContent === 'Ä')
    if (!(ae instanceof HTMLButtonElement)) throw new Error('Buchstabe Ä fehlt')
    fireEvent.click(ae)

    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(cell(0, 1).textContent).toContain('Ä')
    expect(cell(0, 1).querySelector('.is-blank')).not.toBeNull()
    expect(cell(0, 1).querySelector('.is-assigned')).not.toBeNull()
    expect(cell(0, 1).querySelector('.tile-value')).toBeNull()
    expect(() => rackButton('?')).toThrow()
  })

  it('legt bei Abbruch nichts', () => {
    render(<Harness />)
    fireEvent.click(rackButton('?'))
    fireEvent.click(cell(0, 1))
    const dialog = document.querySelector('[role="dialog"]')
    const cancel = Array.from(dialog?.querySelectorAll('button') ?? []).find(
      (button) => button.textContent === 'Abbrechen',
    )
    if (!(cancel instanceof HTMLButtonElement)) throw new Error('Abbrechen fehlt')
    fireEvent.click(cancel)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(cell(0, 1).querySelector('.tile')).toBeNull()
    expect(rackButton('?')).toBeTruthy()

    fireEvent.click(cell(0, 2))
    const again = document.querySelector('[role="dialog"]')
    if (!(again instanceof HTMLElement)) throw new Error('Dialog fehlt')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(cell(0, 2).querySelector('.tile')).toBeNull()
  })

  it('sperrt die Fläche, wenn disabled gesetzt ist', () => {
    render(<Harness disabled />)
    expect(rackButton('E').disabled).toBe(true)
    expect(rackButton('?').disabled).toBe(true)
    expect((cell(0, 1) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(rackButton('E'))
    fireEvent.click(cell(0, 1))
    expect(cell(0, 1).querySelector('.tile')).toBeNull()
    expect(rackButton('E')).toBeTruthy()
    fireEvent.click(rackButton('?'))
    fireEvent.click(cell(0, 2))
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('beschriftet Prämienfelder und setzt Highlight-Klassen', () => {
    render(
      <Harness
        board={createEmptyBoard()}
        highlights={[
          { cells: [{ row: 1, col: 2 }], kind: 'error' },
          { cells: [{ row: 3, col: 3 }], kind: 'hint' },
          { cells: [{ row: 4, col: 4 }], kind: 'last' },
        ]}
      />,
    )
    expect(cell(0, 7).textContent).toContain('3W')
    expect(cell(0, 7).getAttribute('title')).toBe('dreifacher Wortwert')
    expect(cell(0, 7).getAttribute('aria-label')).toContain('dreifacher Wortwert')
    expect(cell(1, 1).textContent).toContain('2W')
    expect(cell(1, 1).getAttribute('title')).toBe('doppelter Wortwert')
    expect(cell(1, 5).textContent).toContain('3B')
    expect(cell(1, 5).getAttribute('aria-label')).toContain('dreifacher Buchstabenwert')
    expect(cell(0, 3).textContent).toContain('2B')
    expect(cell(0, 3).getAttribute('title')).toBe('doppelter Buchstabenwert')

    const center = document.querySelector('[data-tour="center"]')
    expect(center?.textContent).toContain('★')
    expect(center?.getAttribute('title')).toContain('doppelter Wortwert')
    expect(center?.getAttribute('aria-label')).toContain('Mittelfeld')

    const columns = document.querySelectorAll('.coord-cols span')
    expect(columns[0]?.textContent).toBe('A')
    expect(columns[14]?.textContent).toBe('O')
    const rows = document.querySelectorAll('.coord-rows span')
    expect(rows[0]?.textContent).toBe('1')
    expect(rows[14]?.textContent).toBe('15')

    expect(cell(1, 2).classList.contains('hl-error')).toBe(true)
    expect(cell(3, 3).classList.contains('hl-hint')).toBe(true)
    expect(cell(4, 4).classList.contains('hl-last')).toBe(true)
  })

  it('legt eine Sense nicht aufs Brett, auch nicht per Ablegen', () => {
    const taps: number[] = []
    function Box() {
      const [placement, setPlacement] = useState(() => createPlacement(['E', '!']))
      return (
        <PlayArea
          board={createEmptyBoard()}
          placement={placement}
          onPlacementChange={setPlacement}
          onScytheTap={(slotId) => taps.push(slotId)}
        />
      )
    }
    render(<Box />)
    const scythe = screen.getByRole('button', { name: 'Sense' })
    expect(scythe.getAttribute('draggable')).toBe('false')
    expect(scythe.classList.contains('is-selected')).toBe(false)
    fireEvent.click(scythe)
    expect(taps).toEqual([1])
    expect(scythe.classList.contains('is-selected')).toBe(false)
    fireEvent.click(cell(7, 7))
    expect(cell(7, 7).querySelector('.tile')).toBeNull()

    fireEvent.drop(cell(7, 7), {
      dataTransfer: { getData: () => '1' },
    })
    expect(cell(7, 7).querySelector('.tile')).toBeNull()
    expect(screen.getByRole('button', { name: 'Sense' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Stein E' }))
    fireEvent.click(cell(7, 7))
    expect(cell(7, 7).textContent).toContain('E')
  })

  it('lässt im Sensenmodus nur die Sense und feste Steine zu', () => {
    const picks: { row: number; col: number }[] = []
    const taps: number[] = []
    function Box() {
      const [placement, setPlacement] = useState(() => createPlacement(['E', '!']))
      const board = applyMove(createEmptyBoard(), {
        placements: [{ row: 0, col: 0, letter: 'H', blank: false }],
      })
      return (
        <PlayArea
          board={board}
          placement={placement}
          onPlacementChange={setPlacement}
          disabled
          onTileClick={(cell) => picks.push(cell)}
          onScytheTap={(slotId) => taps.push(slotId)}
        />
      )
    }
    render(<Box />)
    const scythe = screen.getByRole('button', { name: 'Sense' })
    expect((scythe as HTMLButtonElement).disabled).toBe(false)
    expect((screen.getByRole('button', { name: 'Stein E' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(scythe)
    expect(taps).toEqual([1])
    expect((cell(0, 1) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(cell(0, 1))
    expect(cell(0, 1).querySelector('.tile')).toBeNull()
    expect((cell(0, 0) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(cell(0, 0))
    expect(picks).toEqual([{ row: 0, col: 0 }])
    expect(cell(0, 0).textContent).toContain('H')
  })
})
