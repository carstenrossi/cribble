// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AiClient } from '../aiClient.ts'
import { createEmptyBoard } from '../engine/board.ts'
import { buildTrie } from '../engine/trie.ts'
import type { ComputerAction, GameState } from '../engine/types.ts'
import { placeTile } from './placement.ts'
import type { PlacementState } from './placement.ts'
import { loadDifficulty, loadGame, saveGame } from './storage.ts'
import { useGame } from './useGame.ts'
import type { GameDependencies } from './useGame.ts'

afterEach(() => {
  cleanup()
})

const DICT = buildTrie(['HAUS', 'MAUS', 'EI'])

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
      human: { rack: ['H', 'A', 'U', 'S', 'E', 'R', 'N'], score: 0 },
      computer: { rack: ['T', 'I', 'L', 'O', 'D', 'M', 'B'], score: 0 },
    },
    turn: 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: 'easy',
    result: null,
    ...over,
  }
}

function passingAi(): { create: (url: string) => AiClient; calls: { bestMove: number } } {
  const calls = { bestMove: 0 }
  return {
    calls,
    create: () => ({
      ready: Promise.resolve(),
      bestMove: async () => {
        calls.bestMove += 1
        return { type: 'pass' }
      },
      hint: async () => null,
      dispose() {},
    }),
  }
}

function depsFor(
  storage: Storage,
  createAi: (url: string) => AiClient = passingAi().create,
): GameDependencies {
  return {
    dictUrl: '/dict.txt.gz',
    loadDict: async () => DICT,
    createAi,
    storage,
    rng: () => 0,
    computerDelayMs: 0,
  }
}

function placeLetters(
  state: PlacementState,
  letters: { letter: string; row: number; col: number }[],
): PlacementState {
  let next = state
  for (const item of letters) {
    const slot = next.slots.find(
      (entry) => entry.tile === item.letter && !next.pending.some((tile) => tile.slotId === entry.id),
    )
    if (!slot) throw new Error(`Stein ${item.letter} fehlt`)
    next = placeTile(next, slot.id, { row: item.row, col: item.col })
  }
  return next
}

function StrictWrapper({ children }: { children: ReactNode }) {
  return <StrictMode>{children}</StrictMode>
}

describe('useGame', () => {
  it('lädt und wird bereit', async () => {
    const storage = memoryStorage()
    const deps = depsFor(storage)
    const { result } = renderHook(() => useGame(deps))
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.game.turn).toBe('human')
    expect(result.current.placement.slots).toHaveLength(7)
    expect(result.current.dict).not.toBeNull()
    expect(result.current.ai).not.toBeNull()
    expect(loadGame(storage)).toBeNull()
  })

  it('lädt ein gespeichertes Spiel', async () => {
    const storage = memoryStorage()
    const saved = activeGame()
    saved.players.human.score = 42
    saved.difficulty = 'medium'
    saveGame(storage, saved)
    const deps = depsFor(storage)
    const { result } = renderHook(() => useGame(deps))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.resumed).toBe(true)
    expect(result.current.game.players.human.score).toBe(42)
    expect(result.current.game.difficulty).toBe('medium')
    expect(result.current.game.players.human.rack).toEqual(['H', 'A', 'U', 'S', 'E', 'R', 'N'])
  })

  it('bestätigt einen gültigen Zug und lässt den Computer passen', async () => {
    const storage = memoryStorage()
    saveGame(storage, activeGame())
    const deps = depsFor(storage)
    const { result } = renderHook(() => useGame(deps))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    const placed = placeLetters(result.current.placement, [
      { letter: 'H', row: 7, col: 6 },
      { letter: 'A', row: 7, col: 7 },
      { letter: 'U', row: 7, col: 8 },
      { letter: 'S', row: 7, col: 9 },
    ])
    act(() => result.current.setPlacement(placed))
    expect(loadGame(storage)?.board.every((cell) => cell === null)).toBe(true)
    expect(result.current.preview.kind).toBe('valid')
    const total = result.current.preview.kind === 'valid' ? result.current.preview.score.total : -1

    act(() => result.current.confirmMove())
    expect(result.current.game.players.human.score).toBe(total)
    expect(result.current.lastRejection).toBeNull()
    expect(result.current.placement.pending).toEqual([])
    expect(total).toBeGreaterThan(0)

    await waitFor(() => expect(result.current.game.history).toHaveLength(2))
    expect(result.current.game.history[0]).toMatchObject({ type: 'play', player: 'human' })
    expect(result.current.game.history[1]).toMatchObject({ type: 'pass', player: 'computer' })
    expect(result.current.game.turn).toBe('human')
    expect(result.current.thinking).toBe(false)
    expect(loadGame(storage)?.players.human.score).toBe(total)
  })

  it('setzt lastRejection und lässt das Spiel unverändert', async () => {
    const storage = memoryStorage()
    saveGame(storage, activeGame())
    const deps = depsFor(storage)
    const { result } = renderHook(() => useGame(deps))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const before = result.current.game

    act(() => {
      result.current.setPlacement(
        placeLetters(result.current.placement, [{ letter: 'H', row: 7, col: 7 }]),
      )
    })
    act(() => result.current.confirmMove())

    expect(result.current.lastRejection?.code).toBe('SINGLE_TILE_FIRST_MOVE')
    expect(result.current.game).toBe(before)
    expect(result.current.game.history).toEqual([])
    expect(result.current.game.players.human.score).toBe(0)
    expect(result.current.placement.pending).toHaveLength(1)
  })

  it('tauscht und passt', async () => {
    const storage = memoryStorage()
    saveGame(storage, activeGame())
    const deps = depsFor(storage)
    const { result } = renderHook(() => useGame(deps))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    const ids = result.current.placement.slots.slice(0, 2).map((slot) => slot.id)
    act(() => result.current.exchange(ids))
    await waitFor(() => expect(result.current.game.turn).toBe('human'))
    expect(result.current.game.history[0]).toMatchObject({
      type: 'exchange',
      player: 'human',
      count: 2,
    })
    expect(result.current.game.history[1]).toMatchObject({ type: 'pass', player: 'computer' })
    expect(result.current.game.players.human.rack).toHaveLength(7)

    act(() => result.current.pass())
    await waitFor(() => expect(result.current.game.history).toHaveLength(4))
    expect(result.current.game.history[2]).toMatchObject({ type: 'pass', player: 'human' })
    expect(result.current.game.history[3]).toMatchObject({ type: 'pass', player: 'computer' })
  })

  it('beginnt ein neues Spiel', async () => {
    const storage = memoryStorage()
    const saved = activeGame()
    saved.players.human.score = 15
    saved.history = [{ type: 'pass', player: 'human' }]
    saveGame(storage, saved)
    const deps = depsFor(storage)
    const { result } = renderHook(() => useGame(deps))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    act(() => result.current.newGame('hard'))
    expect(result.current.game.history).toEqual([])
    expect(result.current.game.players.human.score).toBe(0)
    expect(result.current.game.players.computer.score).toBe(0)
    expect(result.current.game.difficulty).toBe('hard')
    expect(result.current.game.turn).toBe('human')
    expect(result.current.game.board.every((cell) => cell === null)).toBe(true)
    expect(loadDifficulty(storage)).toBe('hard')
    expect(result.current.placement.pending).toEqual([])
  })

  it('zieht im StrictMode nur einmal für den Computer', async () => {
    const storage = memoryStorage()
    saveGame(storage, activeGame({ turn: 'computer' }))
    const deps = depsFor(storage)
    const { result } = renderHook(() => useGame(deps), { wrapper: StrictWrapper })
    await waitFor(() => expect(result.current.game.history).toHaveLength(1))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40))
    })
    expect(result.current.game.history).toHaveLength(1)
    expect(result.current.game.history[0]).toMatchObject({ type: 'pass', player: 'computer' })
    expect(result.current.game.scorelessTurns).toBe(1)
    expect(result.current.game.turn).toBe('human')
  })

  it('verwirft eine veraltete Computerantwort nach Neues Spiel', async () => {
    const storage = memoryStorage()
    const saved = activeGame({ turn: 'computer' })
    saved.players.human.score = 80
    saveGame(storage, saved)
    let resolveMove: (action: ComputerAction) => void = () => {}
    const pending = new Promise<ComputerAction>((resolve) => {
      resolveMove = resolve
    })
    const calls = { n: 0 }
    const { result } = renderHook(() =>
      useGame({
        dictUrl: '/dict.txt.gz',
        loadDict: async () => DICT,
        createAi: () => ({
          ready: Promise.resolve(),
          bestMove: () => {
            calls.n += 1
            return pending
          },
          hint: async () => null,
          dispose() {},
        }),
        storage,
        rng: () => 0,
        computerDelayMs: 0,
      }),
    )
    await waitFor(() => expect(calls.n).toBeGreaterThan(0))
    act(() => result.current.newGame('hard'))
    await act(async () => {
      resolveMove({ type: 'pass' })
      await new Promise((resolve) => setTimeout(resolve, 40))
    })
    expect(result.current.game.history).toEqual([])
    expect(result.current.game.difficulty).toBe('hard')
    expect(result.current.game.turn).toBe('human')
    expect(result.current.game.players.human.score).toBe(0)
  })
})
