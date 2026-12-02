// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AiClient } from '../aiClient.ts'
import { createEmptyBoard } from '../engine/board.ts'
import { buildTrie } from '../engine/trie.ts'
import type { GameState } from '../engine/types.ts'
import { Game } from './Game.tsx'
import { saveGame } from './storage.ts'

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

function activeGame(over: Partial<GameState> = {}): GameState {
  return {
    board: createEmptyBoard(),
    bag: ['E', 'E', 'E', 'E', 'E', 'N', 'N', 'N', 'Q', 'Y'],
    players: {
      human: { rack: ['H', 'A', 'U', 'S', 'E', 'R', 'N'], score: 12 },
      computer: { rack: ['T', 'I', 'L', 'O', 'D', 'M', 'B'], score: 7 },
    },
    turn: 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: 'easy',
    result: null,
    ...over,
  }
}

function renderGame(game: GameState, storage = memoryStorage()) {
  if (storage.getItem('scrabble.tour.v1') === null) storage.setItem('scrabble.tour.v1', '1')
  saveGame(storage, game)
  const createAi = (): AiClient => ({
    ready: Promise.resolve(),
    bestMove: async () => ({ type: 'pass' }),
    hint: async () => null,
    dispose() {},
  })
  return render(
    <Game
      deps={{
        dictUrl: '/dict.txt.gz',
        loadDict: async () => buildTrie(['HAUS', 'MAUS', 'EI']),
        createAi,
        storage,
        rng: () => 0,
        computerDelayMs: 0,
      }}
    />,
  )
}

async function ready() {
  await waitFor(() => {
    expect(screen.queryByText('Wortliste wird geladen …')).toBeNull()
  })
}

function cell(row: number, col: number): HTMLElement {
  const element = document.querySelector(`[data-row="${row}"][data-col="${col}"]`)
  if (!(element instanceof HTMLElement)) throw new Error(`Feld ${row},${col} fehlt`)
  return element
}

describe('Game', () => {
  it('zeigt Punktestand und Aktionsknöpfe', async () => {
    renderGame(activeGame())
    await ready()
    const score = document.querySelector('[data-tour="score"]')
    expect(score?.textContent).toContain('Du')
    expect(score?.textContent).toContain('Computer')
    expect(document.querySelector('[data-player="human"]')?.textContent).toBe('12')
    expect(document.querySelector('[data-player="computer"]')?.textContent).toBe('7')
    const actions = document.querySelector('[data-tour="actions"]')
    for (const label of ['Zug bestätigen', 'Zurücknehmen', 'Mischen', 'Tauschen', 'Passen']) {
      expect(actions?.textContent).toContain(label)
    }
    const confirm = screen.getByRole('button', { name: 'Zug bestätigen' })
    expect(confirm instanceof HTMLButtonElement && confirm.disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Neues Spiel' })).toBeTruthy()
  })

  it('schreibt einen Zug ins Protokoll', async () => {
    const game = activeGame()
    game.players.human.score = 0
    game.players.computer.score = 0
    renderGame(game)
    await ready()

    const steps = [
      ['H', 7, 6],
      ['A', 7, 7],
      ['U', 7, 8],
      ['S', 7, 9],
    ] as const
    for (const [letter, row, col] of steps) {
      fireEvent.click(screen.getByRole('button', { name: `Stein ${letter}` }))
      fireEvent.click(cell(row, col))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Zug bestätigen' }))
    await waitFor(() => {
      expect(document.querySelector('[data-tour="log"]')?.textContent).toContain('HAUS')
    })
    expect(document.querySelector('[data-tour="log"]')?.textContent).toMatch(/HAUS \(\+\d+\)/)
    expect(document.querySelector('[data-player="human"]')?.textContent).not.toBe('0')
  })

  it('öffnet den Tausch-Dialog', async () => {
    renderGame(activeGame())
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Tauschen' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Steine tauschen')
    expect(dialog.querySelectorAll('button').length).toBeGreaterThan(2)
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('zeigt das Spielende und lässt sich schließen', async () => {
    const game = activeGame({
      result: {
        reason: 'STALLED',
        adjustments: { human: -3, computer: -5 },
        winner: 'human',
      },
    })
    game.players.human.score = 40
    game.players.computer.score = 20
    renderGame(game)
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain('Du hast gewonnen')
    expect(dialog.textContent).toContain('40')
    expect(dialog.textContent).toContain('20')
    expect(dialog.textContent).toContain('Reststeine')
    expect(dialog.textContent).toContain('Neues Spiel')
    fireEvent.click(screen.getByRole('button', { name: 'Brett ansehen' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.querySelector('[data-tour="board"]')).not.toBeNull()
  })

  it('zeigt das Guide-Panel nur, wenn der Guide an ist', async () => {
    const storage = memoryStorage()
    storage.setItem('scrabble.guide.v1', '0')
    renderGame(activeGame(), storage)
    await ready()
    const toggle = screen.getByRole('switch', { name: 'Guide' })
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(document.querySelector('.guide-panel')).toBeNull()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(document.querySelector('.guide-panel')?.textContent).toContain('Regeln')
    fireEvent.click(toggle)
    expect(document.querySelector('.guide-panel')).toBeNull()
  })
})
