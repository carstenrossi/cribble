// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AiClient } from '../aiClient.ts'
import { newGame, playMove, scytheOptions } from '../engine/game.ts'
import { buildTrie } from '../engine/trie.ts'
import { BLANK, SCYTHE } from '../engine/types.ts'
import type { Dictionary, GameState, Placement, ScytheTarget, Trie } from '../engine/types.ts'
import { Game } from '../ui/Game.tsx'
import { saveGame } from '../ui/storage.ts'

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

function take(rack: readonly string[], count: number): { letter: string; blank: boolean }[] {
  const found: { letter: string; blank: boolean }[] = []
  for (const tile of rack) {
    if (tile === SCYTHE) continue
    found.push(tile === BLANK ? { letter: 'E', blank: true } : { letter: tile, blank: false })
    if (found.length === count) return found
  }
  throw new Error('zu wenig Steine auf der Bank')
}

function placeOf(row: number, col: number, tile: { letter: string; blank: boolean }): Placement {
  return { row, col, letter: tile.letter, blank: tile.blank }
}

function mustPlay(state: GameState, placements: Placement[], dict: Dictionary): GameState {
  const result = playMove(state, { placements }, dict)
  if (!result.ok) throw new Error(`Zug abgelehnt: ${JSON.stringify(result.reason)}`)
  return result.state
}

function scytheFixture(): { state: GameState; dict: Trie; target: ScytheTarget } {
  let state = newGame({ difficulty: 'easy', rng: () => 0, scythes: true })
  const human = take(state.players.human.rack, 2)
  const computer = take(state.players.computer.rack, 1)
  const opening = human.map((tile) => tile.letter).join('')
  const extended = `${opening}${computer[0]?.letter ?? ''}`
  const dict = buildTrie([opening, extended])
  const first = human[0]
  const second = human[1]
  const third = computer[0]
  if (!first || !second || !third) throw new Error('Steine fehlen')
  state = mustPlay(state, [placeOf(7, 7, first), placeOf(7, 8, second)], dict)
  state = mustPlay(state, [placeOf(7, 9, third)], dict)
  state = {
    ...state,
    players: {
      ...state.players,
      human: { ...state.players.human, rack: [...state.players.human.rack, SCYTHE] },
    },
  }
  const options = scytheOptions(state, dict)
  const target = options.targets[0]
  if (!target) throw new Error(`kein Ziel: ${JSON.stringify(options.blocked)}`)
  return { state, dict, target }
}

function cell(row: number, col: number): HTMLElement {
  const element = document.querySelector(`[data-row="${row}"][data-col="${col}"]`)
  if (!(element instanceof HTMLElement)) throw new Error(`Feld ${row},${col} fehlt`)
  return element
}

describe('Guide mit Sense', () => {
  it('zeigt Hinweis und Karte und senst den Computerzug', async () => {
    const { state, dict, target } = scytheFixture()
    expect(state.scythes).toBe(true)
    expect(state.turn).toBe('human')
    expect(state.players.human.rack).toContain(SCYTHE)

    const storage = memoryStorage()
    storage.setItem('cribble.tour.v1', '1')
    saveGame(storage, state)
    const createAi = (): AiClient => ({
      ready: Promise.resolve(),
      bestMove: async () => ({ type: 'pass' }),
      hint: async () => null,
      dispose() {},
    })
    render(
      <Game
        deps={{
          dictUrl: '/dict.txt.gz',
          loadDict: async () => dict,
          createAi,
          storage,
          rng: () => 0,
          computerDelayMs: 0,
        }}
      />,
    )
    await waitFor(() => {
      expect(screen.queryByText('Wortliste wird geladen …')).toBeNull()
    })

    expect(document.querySelector('.guide-hint-title')?.textContent).toBe('Du hast eine Sense')
    const before = Number(document.querySelector('[data-player="computer"]')?.textContent)
    expect(Number.isFinite(before)).toBe(true)

    const scytheButtons = screen.getAllByRole('button', { name: 'Sense' })
    const scytheButton = scytheButtons[0]
    if (!scytheButton) throw new Error('Sense fehlt')
    fireEvent.click(scytheButton)
    expect(screen.getByRole('heading', { name: 'So schneidet die Sense' })).toBeTruthy()

    const spot = target.removed[0] ?? target.cells[0]
    if (!spot) throw new Error('Ziel ohne Feld')
    fireEvent.click(cell(spot.row, spot.col))
    expect(screen.getByRole('heading', { name: 'So schneidet die Sense' })).toBeTruthy()
    expect(document.querySelector('.ex-card')?.textContent).toContain(target.word)

    fireEvent.click(screen.getByRole('button', { name: 'Sensen' }))
    await waitFor(() => {
      const after = Number(document.querySelector('[data-player="computer"]')?.textContent)
      expect(after).toBeLessThan(before)
    })
    expect(document.querySelector('.guide-panel')?.textContent).toContain(`${target.word} gesenst`)
    expect(document.querySelector('.guide-panel')?.textContent).toContain('wieder abgezogen')
  })
})
