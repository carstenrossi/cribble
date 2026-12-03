// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AiClient } from '../aiClient.ts'
import { createEmptyBoard } from '../engine/board.ts'
import { buildTrie } from '../engine/trie.ts'
import type { GameState, GeneratedMove, TurnRecord } from '../engine/types.ts'
import { Game, lastComputerCells } from './Game.tsx'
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

function renderGame(
  game: GameState,
  storage = memoryStorage(),
  hint: AiClient['hint'] = async () => null,
) {
  if (storage.getItem('cribble.tour.v1') === null) storage.setItem('cribble.tour.v1', '1')
  saveGame(storage, game)
  const createAi = (): AiClient => ({
    ready: Promise.resolve(),
    bestMove: async () => ({ type: 'pass' }),
    hint,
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
    for (const label of ['Legen', 'Zurücknehmen', 'Mischen', 'Tauschen', 'Passen']) {
      expect(actions?.textContent).toContain(label)
    }
    const confirm = screen.getByRole('button', { name: /^Legen/ })
    expect(confirm instanceof HTMLButtonElement && confirm.disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Neues Spiel' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Sense' })).toBeNull()
    expect(document.querySelector('.scythe-hint')).toBeNull()
    expect(document.querySelector('.unseen-scythe')).toBeNull()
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
    // Die Punkte stehen im Knopf, die Wörter darunter.
    expect(screen.getByRole('button', { name: /^Legen · \d+ Punkte?$/ })).toBeTruthy()
    expect(document.querySelector('.preview.is-valid')?.textContent).toBe('HAUS')
    expect(document.querySelector('.dock [data-tour="actions"]')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Legen/ }))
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
    storage.setItem('cribble.guide.v1', '0')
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

  it('erklärt Ablehnung und Wertung und legt einen Tipp über drei Stufen', async () => {
    const hintMove: GeneratedMove = {
      score: 10,
      move: {
        placements: [
          { row: 7, col: 6, letter: 'H', blank: false },
          { row: 7, col: 7, letter: 'A', blank: false },
          { row: 7, col: 8, letter: 'U', blank: false },
          { row: 7, col: 9, letter: 'S', blank: false },
        ],
      },
      words: [
        {
          text: 'HAUS',
          direction: 'across',
          cells: [
            { row: 7, col: 6, letter: 'H', blank: false, isNew: true },
            { row: 7, col: 7, letter: 'A', blank: false, isNew: true },
            { row: 7, col: 8, letter: 'U', blank: false, isNew: true },
            { row: 7, col: 9, letter: 'S', blank: false, isNew: true },
          ],
        },
      ],
    }
    renderGame(activeGame(), memoryStorage(), async () => hintMove)
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Stein H' }))
    fireEvent.click(cell(7, 6))
    fireEvent.click(screen.getByRole('button', { name: /^Legen/ }))
    expect(screen.getByRole('heading', { name: 'Die Mitte fehlt' })).toBeTruthy()
    expect(cell(7, 7).className).toContain('hl-error')
    expect(document.querySelector('.preview.is-alert')?.textContent).toContain(
      'Der erste Zug muss über das Mittelfeld gehen.',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Zurücknehmen' }))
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
    expect(screen.getByRole('heading', { name: 'So wird gerechnet' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Die Mitte fehlt' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Zurücknehmen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tipp' }))
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Wo' })).toBeTruthy()
    })
    expect(screen.getByText(/Schau dir die Gegend um/)).toBeTruthy()
    expect(cell(6, 5).className).toContain('hl-hint')
    expect(cell(0, 0).className).not.toContain('hl-hint')

    fireEvent.click(screen.getByRole('button', { name: 'Mehr verraten' }))
    expect(screen.getByRole('heading', { name: 'Womit' })).toBeTruthy()
    const mid = document.querySelector('.guide-tip')?.textContent ?? ''
    expect(mid).toContain('A, H, S und U')
    expect(mid).not.toContain('HAUS')

    fireEvent.click(screen.getByRole('button', { name: 'Mehr verraten' }))
    expect(screen.getByRole('button', { name: 'Für mich legen' })).toBeTruthy()
    expect(document.querySelector('.guide-tip')?.textContent).toContain(
      'Es gibt vielleicht noch bessere Züge.',
    )
    expect(cell(6, 5).className).not.toContain('hl-hint')
    expect(cell(7, 6).className).toContain('hl-hint')

    fireEvent.click(screen.getByRole('button', { name: 'Für mich legen' }))
    for (const [letter, row, col] of steps) {
      const label = cell(row, col).getAttribute('aria-label') ?? ''
      expect(cell(row, col).getAttribute('data-pending')).toBe('true')
      expect(label).toContain(`Stein ${letter}`)
    }
  })

  it('zeigt die Sense, sperrt die Aktionen und lässt sie nicht tauschen', async () => {
    const game = activeGame({ scythes: true })
    game.players.human.rack = ['H', 'A', 'U', 'S', 'E', 'N', '!']
    game.players.computer.score = -3
    renderGame(game)
    await ready()
    expect(document.querySelector('[data-player="computer"]')?.textContent).toBe('-3')
    expect(document.querySelector('[data-player="computer"]')?.classList.contains('is-negative')).toBe(
      true,
    )
    expect(screen.getByText('Du hast eine Sense. Sie gilt nur in diesem Zug — tippe sie an.')).toBeTruthy()
    expect(document.querySelector('[data-tour="bag"] .unseen-scythe')?.textContent).toContain('Sense')
    expect(document.querySelector('[data-tour="bag"] .unseen-scythe')?.textContent).toContain('0')

    fireEvent.click(screen.getByRole('button', { name: 'Sense' }))
    expect(screen.getByText('Gerade lässt sich kein Wort sensen.')).toBeTruthy()
    expect(screen.queryByText(/Du hast eine Sense/)).toBeNull()
    for (const label of ['Legen', 'Zurücknehmen', 'Mischen', 'Tauschen', 'Passen']) {
      const button = screen.getByRole('button', { name: label })
      expect(button instanceof HTMLButtonElement && button.disabled).toBe(true)
    }
    expect((screen.getByRole('button', { name: 'Stein H' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByText('Gerade lässt sich kein Wort sensen.')).toBeNull()
    expect(screen.getByText(/Du hast eine Sense/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tauschen' }))
    const exchange = screen.getByRole('dialog')
    const labels = [...exchange.querySelectorAll('button')].map(
      (button) => button.getAttribute('aria-label') ?? button.textContent,
    )
    expect(labels).not.toContain('Sense')
    expect(exchange.textContent).not.toContain('Sense')
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))

    fireEvent.click(screen.getByRole('button', { name: 'Neues Spiel' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('Mit Sensen')
    expect(dialog.textContent).toContain('Zwei Sensen-Steine im Beutel')
    // Ohne gespeicherte Wahl ist die Variante aus, auch wenn das laufende Spiel sie hat.
    const toggle = screen.getByRole('checkbox', { name: /Mit Sensen/ })
    expect(toggle instanceof HTMLInputElement && toggle.checked).toBe(false)
  })

  it('zeigt das Sensen-Zeichen in der Kopfzeile nur in Spielen mit Sensen', async () => {
    const plain = renderGame(activeGame())
    await ready()
    expect(screen.queryByRole('button', { name: /läuft mit Sensen/ })).toBeNull()
    plain.unmount()

    renderGame(activeGame({ scythes: true }))
    await ready()
    fireEvent.click(screen.getByRole('button', { name: /läuft mit Sensen/ }))
    expect(screen.getByRole('dialog').textContent).toContain('Mit Sensen')
  })
})

function computerPlay(row: number, col: number, scythed = false): TurnRecord {
  return {
    type: 'play',
    player: 'computer',
    move: { placements: [{ row, col, letter: 'H', blank: false }] },
    score: {
      words: [
        {
          text: 'HAUS',
          direction: 'across',
          cells: [],
          letterSum: 8,
          wordMultiplier: 1,
          total: 8,
        },
      ],
      bingoBonus: 0,
      total: 8,
    },
    ...(scythed ? { scythed: true } : {}),
  }
}

function scytheBy(player: 'human' | 'computer'): TurnRecord {
  return {
    type: 'scythe',
    player,
    targetIndex: 0,
    word: 'HAUS',
    removed: [{ row: 1, col: 1, letter: 'H', blank: false }],
    kept: [],
    penalty: 12,
  }
}

describe('lastComputerCells', () => {
  it('markiert den letzten Computerzug und lässt gesenste Züge aus', () => {
    expect(lastComputerCells(activeGame({ history: [computerPlay(4, 4)] }))).toEqual([
      { row: 4, col: 4 },
    ])
    expect(lastComputerCells(activeGame({ history: [computerPlay(4, 4, true)] }))).toEqual([])
    expect(
      lastComputerCells(activeGame({ history: [computerPlay(4, 4), scytheBy('computer')] })),
    ).toEqual([])
    expect(
      lastComputerCells(activeGame({ history: [computerPlay(4, 4), scytheBy('human')] })),
    ).toEqual([])
    expect(
      lastComputerCells(activeGame({ history: [computerPlay(4, 4, true), computerPlay(2, 2)] })),
    ).toEqual([{ row: 2, col: 2 }])
  })
})
