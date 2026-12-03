// @vitest-environment jsdom
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyMove, createEmptyBoard } from '../engine/board.ts'
import type { Board, GameState, ScytheOptions, ScytheTarget, TurnRecord } from '../engine/types.ts'
import { BagPanel, unseenCounts, unseenScytheCount } from './BagPanel.tsx'
import { Board as BoardGrid } from './Board.tsx'
import { ExchangeDialog } from './ExchangeDialog.tsx'
import { GameOverDialog } from './GameOverDialog.tsx'
import { MoveLog } from './MoveLog.tsx'
import { NewGameDialog } from './NewGameDialog.tsx'
import { scytheBlockMessage } from './messages.ts'
import { ScorePanel } from './ScorePanel.tsx'
import { ScytheBar } from './ScytheBar.tsx'
import { ScytheDialog } from './ScytheDialog.tsx'
import { Tile } from './Tile.tsx'
import { useScytheMode } from './useScytheMode.ts'
import type { ScytheModeModel } from './useScytheMode.ts'

afterEach(() => {
  cleanup()
})

const haus: ScytheTarget = {
  targetIndex: 1,
  word: 'HAUS',
  cells: [
    { row: 7, col: 7 },
    { row: 7, col: 8 },
    { row: 7, col: 9 },
    { row: 7, col: 10 },
  ],
  removed: [
    { row: 7, col: 7 },
    { row: 7, col: 8 },
  ],
  kept: [{ row: 7, col: 9 }],
  penalty: 12,
}

const maus: ScytheTarget = {
  targetIndex: 2,
  word: 'MAUS',
  cells: [
    { row: 6, col: 8 },
    { row: 7, col: 8 },
    { row: 8, col: 8 },
  ],
  removed: [
    { row: 6, col: 8 },
    { row: 8, col: 8 },
  ],
  kept: [{ row: 7, col: 8 }],
  penalty: 20,
}

const tor: ScytheTarget = {
  targetIndex: 3,
  word: 'TOR',
  cells: [
    { row: 1, col: 1 },
    { row: 1, col: 2 },
  ],
  removed: [{ row: 1, col: 1 }],
  kept: [{ row: 1, col: 2 }],
  penalty: 4,
}

const ort: ScytheTarget = {
  targetIndex: 4,
  word: 'ORT',
  cells: [
    { row: 1, col: 2 },
    { row: 1, col: 3 },
  ],
  removed: [{ row: 1, col: 3 }],
  kept: [{ row: 1, col: 2 }],
  penalty: 15,
}

const low: ScytheTarget = {
  targetIndex: 5,
  word: 'AB',
  cells: [{ row: 2, col: 2 }],
  removed: [{ row: 2, col: 2 }],
  kept: [],
  penalty: 3,
}

const high: ScytheTarget = {
  targetIndex: 6,
  word: 'BA',
  cells: [{ row: 2, col: 2 }],
  removed: [{ row: 2, col: 2 }],
  kept: [],
  penalty: 9,
}

const options: ScytheOptions = {
  targets: [haus, maus, tor, ort, low, high],
  blocked: [
    { targetIndex: 9, word: 'ALT', cells: [{ row: 3, col: 0 }], why: 'ALREADY_CUT' },
    { targetIndex: 10, word: 'REST', cells: [{ row: 3, col: 1 }], why: 'NOTHING_TO_REMOVE' },
    { targetIndex: 11, word: 'BRUCH', cells: [{ row: 3, col: 2 }], why: 'BREAKS_BOARD' },
  ],
}

function gameWith(board: Board, patch: Partial<GameState> = {}): GameState {
  return {
    board,
    bag: [],
    players: {
      human: { rack: ['!'], score: 0 },
      computer: { rack: [], score: 10 },
    },
    turn: 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: 'easy',
    result: null,
    scythes: true,
    ...patch,
  }
}

function modelFor(board: Board, scytheOptions: ScytheOptions | null): {
  model: ScytheModeModel
  scythe: ReturnType<typeof vi.fn>
  recall: ReturnType<typeof vi.fn>
} {
  const scythe = vi.fn()
  const recall = vi.fn()
  return {
    scythe,
    recall,
    model: { scytheOptions, scythe, recall, game: gameWith(board) },
  }
}

function cell(row: number, col: number): HTMLElement {
  const element = document.querySelector(`[data-row="${row}"][data-col="${col}"]`)
  if (!(element instanceof HTMLElement)) throw new Error(`Feld ${row},${col} fehlt`)
  return element
}

function playRecord(scythed: boolean): TurnRecord {
  return {
    type: 'play',
    player: 'computer',
    move: { placements: [{ row: 7, col: 7, letter: 'H', blank: false }] },
    score: {
      words: [
        {
          text: 'HAUS',
          direction: 'across',
          cells: [],
          letterSum: 12,
          wordMultiplier: 1,
          total: 12,
        },
      ],
      bingoBonus: 0,
      total: 12,
    },
    ...(scythed ? { scythed: true } : {}),
  }
}

describe('useScytheMode', () => {
  it('wählt überlappende Ziele, bestätigt und bricht ab', () => {
    const { model, scythe, recall } = modelFor(createEmptyBoard(), options)
    const { result } = renderHook(() => useScytheMode(model))
    expect(result.current.active).toBe(false)
    expect(result.current.highlights).toEqual([])
    act(() => result.current.pick({ row: 7, col: 7 }))
    expect(result.current.chosen).toBeNull()
    expect(scythe).not.toHaveBeenCalled()

    act(() => result.current.start())
    expect(result.current.active).toBe(true)
    expect(recall).toHaveBeenCalledTimes(1)
    expect(result.current.highlights.map((item) => item.kind)).toEqual([
      'scythe-blocked',
      'scythe-blocked',
      'scythe-blocked',
      'scythe',
      'scythe',
      'scythe',
      'scythe',
      'scythe',
      'scythe',
    ])

    act(() => result.current.pick({ row: 7, col: 10 }))
    expect(result.current.chosen?.word).toBe('HAUS')
    act(() => result.current.pick({ row: 7, col: 8 }))
    expect(result.current.chosen?.targetIndex).toBe(haus.targetIndex)
    act(() => result.current.pick({ row: 6, col: 8 }))
    expect(result.current.chosen?.word).toBe('MAUS')
    act(() => result.current.pick({ row: 1, col: 2 }))
    expect(result.current.chosen?.word).toBe('ORT')
    act(() => result.current.pick({ row: 2, col: 2 }))
    expect(result.current.chosen?.word).toBe('BA')
    act(() => result.current.pick({ row: 3, col: 0 }))
    expect(result.current.chosen?.word).toBe('BA')

    const cut = result.current.highlights.find((item) => item.kind === 'scythe-cut')
    expect(cut?.cells).toEqual(high.removed)

    act(() => result.current.dismiss())
    expect(result.current.active).toBe(true)
    expect(result.current.chosen).toBeNull()

    act(() => result.current.pick({ row: 7, col: 7 }))
    expect(result.current.chosen?.word).toBe('HAUS')
    act(() => result.current.confirm())
    expect(scythe).toHaveBeenCalledTimes(1)
    expect(scythe).toHaveBeenCalledWith(haus.targetIndex)
    expect(result.current.active).toBe(false)
    expect(result.current.chosen).toBeNull()

    act(() => result.current.start())
    act(() => result.current.cancel())
    expect(result.current.active).toBe(false)
    expect(scythe).toHaveBeenCalledTimes(1)
  })

  it('beendet den Modus mit Escape, solange kein Wort gewählt ist', () => {
    const { model } = modelFor(createEmptyBoard(), options)
    const { result } = renderHook(() => useScytheMode(model))
    act(() => result.current.start())
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(result.current.active).toBe(false)

    act(() => result.current.start())
    act(() => result.current.pick({ row: 7, col: 7 }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(result.current.active).toBe(true)
    expect(result.current.chosen?.word).toBe('HAUS')
  })

  it('startet ohne Sense nicht und endet, wenn die Ziele verschwinden', () => {
    const recall = vi.fn()
    const scythe = vi.fn()
    const { result, rerender } = renderHook(
      (current: ScytheOptions | null) =>
        useScytheMode({
          scytheOptions: current,
          scythe,
          recall,
          game: gameWith(createEmptyBoard()),
        }),
      { initialProps: null as ScytheOptions | null },
    )
    act(() => result.current.start())
    expect(result.current.active).toBe(false)
    expect(recall).not.toHaveBeenCalled()

    rerender(options)
    act(() => result.current.start())
    expect(result.current.active).toBe(true)
    rerender(null)
    expect(result.current.active).toBe(false)
    expect(result.current.chosen).toBeNull()
  })

  it('blendet entfernte Steine aus und lässt das bei reduzierten Bewegungen', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [{ row: 7, col: 7, letter: 'H', blank: false }],
    })
    const { model } = modelFor(board, options)
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false
      },
    })) as typeof window.matchMedia
    vi.useFakeTimers()
    try {
      const reduced = renderHook(() => useScytheMode({ ...model, scythe: vi.fn(), recall: vi.fn() }))
      act(() => reduced.result.current.start())
      act(() => reduced.result.current.pick({ row: 7, col: 7 }))
      act(() => reduced.result.current.confirm())
      expect(reduced.result.current.departing).toEqual([])
      reduced.unmount()

      window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent() {
          return false
        },
      })) as typeof window.matchMedia
      const moving = renderHook(() => useScytheMode({ ...model, scythe: vi.fn(), recall: vi.fn() }))
      act(() => moving.result.current.start())
      act(() => moving.result.current.pick({ row: 7, col: 7 }))
      act(() => moving.result.current.confirm())
      expect(moving.result.current.departing).toEqual([
        { row: 7, col: 7, letter: 'H', blank: false },
      ])
      act(() => {
        vi.advanceTimersByTime(400)
      })
      expect(moving.result.current.departing).toEqual([])
      moving.unmount()
    } finally {
      vi.useRealTimers()
      window.matchMedia = original
    }
  })
})

describe('ScytheDialog', () => {
  it('nennt entfernte und bleibende Steine und senst auf Knopfdruck', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [
        { row: 7, col: 7, letter: 'H', blank: false },
        { row: 7, col: 8, letter: 'A', blank: false },
        { row: 7, col: 9, letter: 'U', blank: false },
        { row: 7, col: 10, letter: 'S', blank: false },
      ],
    })
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(<ScytheDialog target={haus} board={board} onConfirm={onConfirm} onCancel={onCancel} />)
    const dialog = screen.getByRole('dialog')
    expect(screen.getByRole('heading', { name: 'HAUS sensen?' })).toBeTruthy()
    expect(dialog.textContent).toContain('Vom Brett gehen 2 Steine: H und A.')
    expect(dialog.textContent).toContain('U bleibt liegen und steckt auch in einem anderen Wort.')
    expect(dialog.textContent).toContain('Dem Computer werden 12 Punkte abgezogen.')
    expect(dialog.textContent).toContain('Das ist dein Zug. Die Sense ist danach weg.')
    fireEvent.click(screen.getByRole('button', { name: 'Sensen' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    cleanup()

    const single: ScytheTarget = {
      targetIndex: 4,
      word: 'EI',
      cells: [{ row: 0, col: 0 }],
      removed: [{ row: 0, col: 0 }],
      kept: [],
      penalty: 1,
    }
    const one = applyMove(createEmptyBoard(), {
      placements: [{ row: 0, col: 0, letter: 'E', blank: false }],
    })
    render(<ScytheDialog target={single} board={one} onConfirm={onConfirm} onCancel={onCancel} />)
    const again = screen.getByRole('dialog')
    expect(again.textContent).toContain('Vom Brett geht 1 Stein: E.')
    expect(again.textContent).not.toContain('bleibt liegen')
    expect(again.textContent).toContain('Dem Computer wird 1 Punkt abgezogen.')
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})

describe('ScytheBar', () => {
  it('nennt die Sperrgründe, wenn kein Wort wählbar ist', () => {
    const onCancel = vi.fn()
    render(
      <ScytheBar
        options={{ targets: [], blocked: options.blocked }}
        onCancel={onCancel}
      />,
    )
    expect(screen.getByText('Gerade lässt sich kein Wort sensen.')).toBeTruthy()
    const text = document.querySelector('.scythe-bar')?.textContent ?? ''
    expect(text).toContain(`ALT: ${scytheBlockMessage('ALREADY_CUT')}`)
    expect(text).toContain(`REST: ${scytheBlockMessage('NOTHING_TO_REMOVE')}`)
    expect(text).toContain(`BRUCH: ${scytheBlockMessage('BREAKS_BOARD')}`)
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('bittet um ein Wort, wenn eines wählbar ist', () => {
    render(<ScytheBar options={{ targets: [haus], blocked: options.blocked }} onCancel={() => {}} />)
    expect(screen.getByText('Sense: Wähle ein Wort des Computers.')).toBeTruthy()
    expect(document.querySelector('.scythe-blocked')).toBeNull()
  })
})

describe('Brett im Sensenmodus', () => {
  it('reicht Klicks auf feste Steine weiter und markiert die Ziele', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [
        { row: 7, col: 7, letter: 'H', blank: false },
        { row: 7, col: 8, letter: 'A', blank: false },
      ],
    })
    const onTileClick = vi.fn()
    const onCellClick = vi.fn()
    render(
      <BoardGrid
        board={board}
        pending={[]}
        disabled
        highlights={[
          { kind: 'scythe', cells: [{ row: 7, col: 7 }] },
          { kind: 'scythe-blocked', cells: [{ row: 7, col: 8 }] },
          { kind: 'scythe-cut', cells: [{ row: 7, col: 7 }] },
        ]}
        departing={[{ row: 1, col: 1, letter: 'X', blank: false }]}
        onCellClick={onCellClick}
        onTileClick={onTileClick}
      />,
    )
    expect(cell(7, 7).classList.contains('hl-scythe')).toBe(true)
    expect(cell(7, 7).classList.contains('hl-scythe-cut')).toBe(true)
    expect(cell(7, 8).classList.contains('hl-scythe-blocked')).toBe(true)
    expect((cell(7, 7) as HTMLButtonElement).disabled).toBe(false)
    expect((cell(0, 1) as HTMLButtonElement).disabled).toBe(true)
    expect(cell(7, 7).tagName).toBe('BUTTON')
    fireEvent.click(cell(7, 7))
    expect(onTileClick).toHaveBeenCalledWith({ row: 7, col: 7 })
    expect(onCellClick).not.toHaveBeenCalled()
    expect(cell(1, 1).querySelector('.is-departing')?.textContent).toContain('X')
    cleanup()

    render(<BoardGrid board={board} pending={[]} onCellClick={onCellClick} />)
    fireEvent.click(cell(7, 7))
    expect(onCellClick).toHaveBeenCalledWith({ row: 7, col: 7 })
  })

  it('wählt über das Brett und bestätigt im Dialog', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [
        { row: 7, col: 7, letter: 'H', blank: false },
        { row: 7, col: 8, letter: 'A', blank: false },
        { row: 7, col: 9, letter: 'U', blank: false },
      ],
    })
    const { model, scythe } = modelFor(board, { targets: [haus], blocked: [] })
    function Harness() {
      const mode = useScytheMode(model)
      return (
        <>
          <button type="button" onClick={mode.start}>
            Start
          </button>
          <BoardGrid
            board={board}
            pending={[]}
            disabled={mode.active}
            highlights={mode.highlights}
            onTileClick={mode.active ? mode.pick : undefined}
          />
          {mode.chosen ? (
            <ScytheDialog
              target={mode.chosen}
              board={board}
              onConfirm={mode.confirm}
              onCancel={mode.dismiss}
            />
          ) : null}
        </>
      )
    }
    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(cell(7, 7).classList.contains('hl-scythe')).toBe(true)
    fireEvent.click(cell(7, 7))
    expect(screen.getByRole('heading', { name: 'HAUS sensen?' })).toBeTruthy()
    expect(cell(7, 7).classList.contains('hl-scythe-cut')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Sensen' }))
    expect(scythe).toHaveBeenCalledWith(haus.targetIndex)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('Sense auf der Bank', () => {
  it('zeichnet den Stein ohne Buchstaben und ohne Punkte', () => {
    render(<Tile letter="!" />)
    const tile = screen.getByRole('img', { name: 'Sense' })
    expect(tile.querySelector('svg')).not.toBeNull()
    expect(tile.textContent).not.toContain('!')
    expect(tile.querySelector('.tile-value')).toBeNull()
    expect(tile.classList.contains('tile-scythe')).toBe(true)
  })
})

describe('NewGameDialog', () => {
  it('gibt den Schalter Mit Sensen an den Start weiter', () => {
    const onStart = vi.fn()
    render(
      <NewGameDialog
        initialDifficulty="easy"
        initialScythes
        warn={false}
        onStart={onStart}
        onClose={() => {}}
      />,
    )
    const toggle = screen.getByRole('checkbox', { name: /Mit Sensen/ })
    expect(toggle instanceof HTMLInputElement && toggle.checked).toBe(true)
    expect(screen.getByText(/Zwei Sensen-Steine im Beutel/)).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /Schwer/ }))
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: 'Spiel beginnen' }))
    expect(onStart).toHaveBeenCalledWith('hard', { scythes: false })
  })
})

describe('ExchangeDialog', () => {
  it('zeigt die Sense nicht an', () => {
    render(
      <ExchangeDialog
        slots={[
          { id: 0, tile: 'E' },
          { id: 1, tile: '!' },
          { id: 2, tile: '?' },
        ]}
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    )
    const dialog = screen.getByRole('dialog')
    expect(screen.queryByRole('button', { name: 'Sense' })).toBeNull()
    expect(dialog.textContent).not.toContain('!')
    expect(screen.getByRole('button', { name: 'Stein E' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Blanko' })).toBeTruthy()
  })
})

describe('MoveLog', () => {
  it('streicht gesenste Züge und zeigt die Sense', () => {
    render(
      <MoveLog
        history={[
          playRecord(true),
          {
            type: 'scythe',
            player: 'human',
            targetIndex: 0,
            word: 'HAUS',
            removed: [{ row: 7, col: 7, letter: 'H', blank: false }],
            kept: [],
            penalty: 12,
          },
          {
            type: 'scythe',
            player: 'computer',
            targetIndex: 0,
            word: 'HAUS',
            removed: [{ row: 7, col: 7, letter: 'H', blank: false }],
            kept: [{ row: 7, col: 8 }],
            penalty: 12,
          },
        ]}
      />,
    )
    const items = [...document.querySelectorAll('.log-list li')]
    expect(items[0]?.classList.contains('is-scythed')).toBe(true)
    expect(items[0]?.querySelector('.log-cut')?.textContent).toBe('Computer: HAUS (+12)')
    expect(items[0]?.querySelector('.log-scythed-note')?.textContent).toBe('gesenst')
    expect(items[1]?.textContent).toContain('Du senst HAUS (Computer −12)')
    expect(items[1]?.querySelector('svg')).not.toBeNull()
    expect(items[2]?.textContent).toContain('Computer senst HAUS (Du −12)')
    expect(items[2]?.classList.contains('is-scythed')).toBe(false)
  })
})

describe('BagPanel', () => {
  it('zählt Sensen aus Beutel und Computerbank und lässt ! die Buchstaben in Ruhe', () => {
    const board = createEmptyBoard()
    const plain = unseenCounts(board, ['A', 'E'])
    const withScythe = unseenCounts(board, ['A', 'E', '!', '!'])
    expect(withScythe).toEqual(plain)
    expect(withScythe.every((entry) => Number.isFinite(entry.count) && entry.tile !== '!')).toBe(true)

    const game = gameWith(board, {
      bag: ['!', 'E'],
      players: {
        human: { rack: ['!', 'A'], score: -4 },
        computer: { rack: ['!', 'B'], score: 3 },
      },
    })
    expect(unseenScytheCount(game)).toBe(2)
    render(<BagPanel game={game} />)
    const row = document.querySelector('.unseen-scythe')
    expect(row?.textContent).toContain('Sense')
    expect(row?.textContent).toContain('2')
    cleanup()

    render(<BagPanel game={gameWith(board, { scythes: false, bag: ['!'] })} />)
    expect(document.querySelector('.unseen-scythe')).toBeNull()
    cleanup()

    render(
      <BagPanel
        game={gameWith(board, {
          bag: ['E'],
          players: {
            human: { rack: ['A'], score: 0 },
            computer: { rack: ['B'], score: 0 },
          },
        })}
      />,
    )
    expect(document.querySelector('.unseen-scythe')?.textContent).toContain('0')
  })
})

describe('Punktestand', () => {
  it('zeigt negative Punkte im Panel und im Spielende', () => {
    const game = gameWith(createEmptyBoard(), {
      players: {
        human: { rack: [], score: -4 },
        computer: { rack: [], score: 3 },
      },
      result: {
        reason: 'STALLED',
        adjustments: { human: -2, computer: 5 },
        winner: 'computer',
      },
    })
    render(<ScorePanel game={game} thinking={false} />)
    expect(document.querySelector('[data-player="human"]')?.textContent).toBe('-4')
    expect(document.querySelector('[data-player="human"]')?.classList.contains('is-negative')).toBe(
      true,
    )
    expect(document.querySelector('[data-player="computer"]')?.textContent).toBe('3')
    cleanup()
    render(<GameOverDialog game={game} onNewGame={() => {}} onClose={() => {}} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Endstand: Du -4, Computer 3')
    expect(dialog.textContent).toContain('Du -2')
    expect(dialog.textContent).toContain('Computer +5')
  })
})
