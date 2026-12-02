/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { beforeAll, describe, expect, it } from 'vitest'
import { createEmptyBoard } from './board.ts'
import { exchangeTiles, newGame, passTurn, playMove } from './game.ts'
import { generateMoves } from './movegen.ts'
import { scoreMove } from './score.ts'
import { buildTrie, parseWordList } from './trie.ts'
import { ALPHABET, BLANK, BOARD_SIZE, MIN_BAG_FOR_EXCHANGE } from './types.ts'
import type { Board, Dictionary, GameState, Move, Placement, Rng, Tile, Trie } from './types.ts'
import { validateMove } from './validate.ts'

function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function moveKey(move: Move): string {
  return move.placements
    .map((p) => `${p.row},${p.col},${p.letter},${p.blank ? 1 : 0}`)
    .sort()
    .join('|')
}

/** Probiert jede Anordnung von Banksteinen auf jeder Linie und fragt validateMove. */
function bruteForce(board: Board, rack: readonly Tile[], dict: Dictionary): Set<string> {
  const keys = new Set<string>()
  for (const across of [true, false]) {
    for (let line = 0; line < BOARD_SIZE; line++) {
      for (let start = 0; start < BOARD_SIZE; start++) {
        const cells: number[] = []
        for (let pos = start; pos < BOARD_SIZE; pos++) {
          const index = across ? line * BOARD_SIZE + pos : pos * BOARD_SIZE + line
          if (board[index] === null) cells.push(pos)
        }
        if (cells[0] !== start) continue
        const used = new Array<boolean>(rack.length).fill(false)
        const placements: Placement[] = []
        const dfs = (depth: number): void => {
          if (depth > 0) {
            const move = { placements: placements.slice() }
            if (validateMove(board, move, dict).ok) keys.add(moveKey(move))
          }
          if (depth === cells.length) return
          const pos = cells[depth]
          const row = across ? line : pos
          const col = across ? pos : line
          const tried = new Set<Tile>()
          for (let i = 0; i < rack.length; i++) {
            const tile = rack[i]
            if (used[i] || tried.has(tile)) continue
            tried.add(tile)
            used[i] = true
            const letters = tile === BLANK ? ALPHABET : tile
            for (const letter of letters) {
              placements.push({ row, col, letter, blank: tile === BLANK })
              dfs(depth + 1)
              placements.pop()
            }
            used[i] = false
          }
        }
        dfs(0)
      }
    }
  }
  return keys
}

function expectSameMoves(board: Board, rack: readonly Tile[], trie: Trie): number {
  const generated = generateMoves(board, rack, trie)
  const keys = generated.map((entry) => moveKey(entry.move))
  const unique = new Set(keys)
  expect(unique.size, 'kein Zug doppelt').toBe(keys.length)
  const expected = bruteForce(board, rack, trie)
  const missing = [...expected].filter((key) => !unique.has(key))
  const extra = keys.filter((key) => !expected.has(key))
  expect(missing, 'fehlende Züge').toEqual([])
  expect(extra, 'überzählige Züge').toEqual([])
  for (const entry of generated) {
    const validation = validateMove(board, entry.move, trie)
    expect(validation.ok).toBe(true)
    if (validation.ok) expect(entry.score).toBe(scoreMove(validation.words).total)
  }
  return generated.length
}

function boardFromRows(rows: string[]): Board {
  const board = createEmptyBoard()
  rows.forEach((text, row) => {
    for (let col = 0; col < text.length; col++) {
      const char = text[col]
      if (char !== '.') board[row * BOARD_SIZE + col] = { letter: char, blank: false }
    }
  })
  return board
}

/** Spielt mit dem jeweils höchsten Zug weiter, bis das Spiel endet oder maxTurns erreicht ist. */
function selfPlay(
  trie: Trie,
  seed: number,
  maxTurns: number,
  onPosition?: (state: GameState) => void,
): GameState {
  const rng = mulberry32(seed)
  let state = newGame({ difficulty: 'hard', rng })
  for (let turn = 0; turn < maxTurns && state.result === null; turn++) {
    onPosition?.(state)
    const rack = state.players[state.turn].rack
    const moves = generateMoves(state.board, rack, trie)
    let result
    if (moves.length > 0) {
      const best = moves.reduce((a, b) => (b.score > a.score ? b : a))
      result = playMove(state, best.move, trie)
    } else if (state.bag.length >= MIN_BAG_FOR_EXCHANGE) {
      result = exchangeTiles(state, rack.slice(), rng)
    } else {
      result = passTurn(state)
    }
    expect(result.ok, JSON.stringify(result)).toBe(true)
    if (!result.ok) break
    state = result.state
  }
  return state
}

describe('generateMoves mit kleiner Wortliste', () => {
  const trie = buildTrie(['HAUS', 'AUS', 'AU', 'SAU', 'HA', 'MAUS', 'UM', 'ES', 'HAUSES', 'SEE'])

  it('findet auf leerem Brett nur Züge über das Mittelfeld', () => {
    const board = createEmptyBoard()
    const count = expectSameMoves(board, ['H', 'A', 'U', 'S'], trie)
    expect(count).toBeGreaterThan(0)
    for (const entry of generateMoves(board, ['H', 'A', 'U', 'S'], trie)) {
      expect(entry.move.placements.some((p) => p.row === 7 && p.col === 7)).toBe(true)
      expect(entry.move.placements.length).toBeGreaterThan(1)
    }
  })

  it('liefert nichts ohne passende Steine', () => {
    expect(generateMoves(createEmptyBoard(), ['X', 'Q'], trie)).toEqual([])
    expect(generateMoves(createEmptyBoard(), [], trie)).toEqual([])
  })

  it('verlängert, kreuzt und legt parallel an', () => {
    const rows = Array.from({ length: 15 }, () => '...............')
    rows[7] = '.....HAUS......'
    const board = boardFromRows(rows)
    expectSameMoves(board, ['E', 'S', 'M', 'U'], trie)
    const keys = new Set(generateMoves(board, ['E', 'S', 'M', 'U'], trie).map((e) => moveKey(e.move)))
    // HAUS -> HAUSES
    expect(keys.has('7,10,S,0|7,9,E,0')).toBe(true)
  })

  it('setzt Blankos mit jedem möglichen Buchstaben ein', () => {
    const rows = Array.from({ length: 15 }, () => '...............')
    rows[7] = '.....HAUS......'
    const board = boardFromRows(rows)
    expectSameMoves(board, ['?', 'E'], trie)
    const moves = generateMoves(board, ['?'], trie)
    expect(moves.every((entry) => entry.move.placements.every((p) => p.blank))).toBe(true)
    expect(moves.length).toBeGreaterThan(0)
  })

  it('findet Züge an den Bretträndern', () => {
    const rows = Array.from({ length: 15 }, () => '...............')
    rows[0] = 'AUS.........SAU'
    rows[14] = 'HA...........ES'
    const board = boardFromRows(rows)
    expectSameMoves(board, ['H', 'S', 'E', 'M'], trie)
  })
})

describe('generateMoves mit der echten Wortliste', () => {
  let trie: Trie

  beforeAll(() => {
    const text = gunzipSync(readFileSync('public/dict.txt.gz')).toString('utf8')
    trie = buildTrie(parseWordList(text))
  })

  it('stimmt in gespielten Stellungen mit der Brute-Force-Suche überein', () => {
    const positions: GameState[] = []
    selfPlay(trie, 7, 14, (state) => {
      if (state.history.length % 3 === 1) positions.push(state)
    })
    expect(positions.length).toBeGreaterThanOrEqual(4)
    for (const state of positions) {
      const rack = state.players[state.turn].rack.filter((tile) => tile !== BLANK).slice(0, 4)
      expectSameMoves(state.board, rack, trie)
    }
  }, 120_000)

  it('stimmt auch mit Blanko mit der Brute-Force-Suche überein', () => {
    let last: GameState | null = null
    selfPlay(trie, 21, 9, (state) => {
      last = state
    })
    expect(last).not.toBeNull()
    const state = last as unknown as GameState
    const rack = [BLANK, ...state.players[state.turn].rack.filter((t) => t !== BLANK).slice(0, 2)]
    expectSameMoves(state.board, rack, trie)
  }, 120_000)

  it('spielt ganze Partien regelgerecht zu Ende', () => {
    let slowest = 0
    let most = 0
    for (const seed of [1, 2, 3]) {
      const end = selfPlay(trie, seed, 400, (state) => {
        const rack = state.players[state.turn].rack
        const started = performance.now()
        const moves = generateMoves(state.board, rack, trie)
        slowest = Math.max(slowest, performance.now() - started)
        most = Math.max(most, moves.length)
      })
      expect(end.result).not.toBeNull()
      const tiles =
        end.bag.length +
        end.players.human.rack.length +
        end.players.computer.rack.length +
        end.board.filter((cell) => cell !== null).length
      expect(tiles).toBe(102)
    }
    console.log(`Zuggenerator: langsamste Stellung ${slowest.toFixed(0)} ms, höchstens ${most} Züge`)
  }, 120_000)

  it('lässt mit maxLevel 0 nur geläufige Wörter zu', () => {
    let played: GameState | null = null
    selfPlay(trie, 11, 12, (state) => {
      if (played === null && state.history.length >= 3) played = state
    })
    expect(played).not.toBeNull()
    const state = played as unknown as GameState
    const rack = state.players[state.turn].rack
    const common = generateMoves(state.board, rack, trie, { maxLevel: 0 })
    const full = generateMoves(state.board, rack, trie, { maxLevel: 2 })
    expect(common.length).toBeLessThan(full.length)
    for (const entry of common) {
      for (const word of entry.words) expect(trie.levelOf(word.text)).toBeLessThanOrEqual(0)
    }
  }, 120_000)
})

describe('generateMoves mit Häufigkeitsklassen', () => {
  it('verwirft seltene Hauptwörter und lässt maxLevel 2 unverändert', () => {
    const trie = buildTrie(['EI0', 'QUARK2'])
    const board = createEmptyBoard()
    const rack = ['Q', 'U', 'A', 'R', 'K', 'E', 'I']
    const unrestricted = generateMoves(board, rack, trie)
    expect(generateMoves(board, rack, trie, { maxLevel: 2 })).toEqual(unrestricted)
    const common = generateMoves(board, rack, trie, { maxLevel: 0 })
    expect(common.length).toBeGreaterThan(0)
    expect(common.length).toBeLessThan(unrestricted.length)
    for (const entry of common) {
      for (const word of entry.words) expect(trie.levelOf(word.text)).toBeLessThanOrEqual(0)
    }
    expect(common.some((entry) => entry.words.some((word) => word.text === 'QUARK'))).toBe(false)
    expect(unrestricted.some((entry) => entry.words[0]?.text === 'QUARK')).toBe(true)

    const keys = (maxLevel: 0 | 1 | 2): Set<string> =>
      new Set(generateMoves(board, rack, trie, { maxLevel }).map((entry) => moveKey(entry.move)))
    const set0 = keys(0)
    const set1 = keys(1)
    const set2 = keys(2)
    for (const key of set0) expect(set1.has(key)).toBe(true)
    for (const key of set1) expect(set2.has(key)).toBe(true)
  })

  it('verwirft ein geläufiges Hauptwort, wenn ein Querwort zu selten ist', () => {
    const trie = buildTrie(['MA0', 'TA1', 'AE0', 'SEE2'])
    const rows = Array.from({ length: 15 }, () => '...............')
    rows[6] = '........S......'
    rows[7] = '.......A.......'
    rows[8] = '........E......'
    const board = boardFromRows(rows)
    const rack = ['E', 'M', 'T']
    const at = (maxLevel?: 0 | 1 | 2) =>
      maxLevel === undefined ? generateMoves(board, rack, trie) : generateMoves(board, rack, trie, { maxLevel })

    const unrestricted = at()
    expect(at(2)).toEqual(unrestricted)

    const mixed = unrestricted.filter(
      (entry) =>
        trie.levelOf(entry.words[0]?.text ?? '') === 0 &&
        entry.words.some((word) => trie.levelOf(word.text) === 2),
    )
    expect(mixed.length).toBeGreaterThan(0)
    expect(mixed.some((entry) => entry.words.some((word) => word.text === 'SEE'))).toBe(true)

    const keys = (maxLevel?: 0 | 1 | 2): Set<string> => new Set(at(maxLevel).map((entry) => moveKey(entry.move)))
    const set0 = keys(0)
    const set1 = keys(1)
    const set2 = keys(2)
    for (const entry of mixed) expect(set0.has(moveKey(entry.move))).toBe(false)
    for (const entry of at(0)) {
      for (const word of entry.words) expect(trie.levelOf(word.text)).toBeLessThanOrEqual(0)
    }
    for (const key of set0) expect(set1.has(key)).toBe(true)
    for (const key of set1) expect(set2.has(key)).toBe(true)
    expect(set0.size).toBeLessThan(set1.size)
    expect(set1.size).toBeLessThan(set2.size)
  })
})
