import { describe, expect, it } from 'vitest'
import { createEmptyBoard } from '../engine/board.ts'
import { playMove } from '../engine/game.ts'
import { buildTrie } from '../engine/trie.ts'
import type { GameState } from '../engine/types.ts'
import {
  DIFFICULTY_STORAGE_KEY,
  GAME_STORAGE_KEY,
  clearGame,
  loadDifficulty,
  loadGame,
  saveDifficulty,
  saveGame,
} from './storage.ts'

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

function sampleGame(): GameState {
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
  }
}

describe('saveGame / loadGame', () => {
  it('speichert und lädt ein Spiel', () => {
    const storage = memoryStorage()
    const start = sampleGame()
    const played = playMove(
      start,
      {
        placements: [
          { row: 7, col: 6, letter: 'H', blank: false },
          { row: 7, col: 7, letter: 'A', blank: false },
          { row: 7, col: 8, letter: 'U', blank: false },
          { row: 7, col: 9, letter: 'S', blank: false },
        ],
      },
      buildTrie(['HAUS']),
    )
    expect(played.ok).toBe(true)
    if (!played.ok) return
    saveGame(storage, played.state)
    expect(loadGame(storage)).toEqual(played.state)
  })

  it('gibt null zurück, wenn nichts gespeichert ist', () => {
    expect(loadGame(memoryStorage())).toBeNull()
  })

  it('gibt bei kaputten Daten null zurück', () => {
    const storage = memoryStorage()
    storage.setItem(GAME_STORAGE_KEY, '{')
    expect(loadGame(storage)).toBeNull()

    storage.setItem(GAME_STORAGE_KEY, JSON.stringify({ board: [], bag: [], turn: 'human' }))
    expect(loadGame(storage)).toBeNull()

    const game = sampleGame()
    saveGame(storage, game)
    const parsed = JSON.parse(storage.getItem(GAME_STORAGE_KEY) ?? '{}') as { board: unknown[] }
    parsed.board = parsed.board.slice(0, 10)
    storage.setItem(GAME_STORAGE_KEY, JSON.stringify(parsed))
    expect(loadGame(storage)).toBeNull()

    saveGame(storage, game)
    const bagBroken = JSON.parse(storage.getItem(GAME_STORAGE_KEY) ?? '{}') as { bag: unknown }
    bagBroken.bag = { not: 'an array' }
    storage.setItem(GAME_STORAGE_KEY, JSON.stringify(bagBroken))
    expect(loadGame(storage)).toBeNull()

    saveGame(storage, game)
    const turnBroken = JSON.parse(storage.getItem(GAME_STORAGE_KEY) ?? '{}') as { turn: string }
    turnBroken.turn = 'mouse'
    storage.setItem(GAME_STORAGE_KEY, JSON.stringify(turnBroken))
    expect(loadGame(storage)).toBeNull()
  })

  it('löscht den Spielstand', () => {
    const storage = memoryStorage()
    saveGame(storage, sampleGame())
    clearGame(storage)
    expect(loadGame(storage)).toBeNull()
  })
})

describe('difficulty', () => {
  it('speichert die Stärke und fällt sonst auf leicht zurück', () => {
    const storage = memoryStorage()
    expect(loadDifficulty(storage)).toBe('easy')
    saveDifficulty(storage, 'hard')
    expect(loadDifficulty(storage)).toBe('hard')
    storage.setItem(DIFFICULTY_STORAGE_KEY, 'unsinn')
    expect(loadDifficulty(storage)).toBe('easy')
  })
})
