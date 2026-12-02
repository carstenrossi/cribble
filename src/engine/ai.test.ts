import { describe, expect, it } from 'vitest'
import { chooseAction, chooseHint, handleRequest } from './ai.ts'
import { createEmptyBoard } from './board.ts'
import { generateMoves } from './movegen.ts'
import { buildTrie } from './trie.ts'
import { BOARD_SIZE, MIN_BAG_FOR_EXCHANGE } from './types.ts'
import type { ComputerAction, Difficulty, GeneratedMove, Rng } from './types.ts'

function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value = (value + Math.imul(value ^ (value >>> 7), value | 61)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

/** col ist die Identität des Zugs, score seine Punktzahl. */
function move(score: number, col: number): GeneratedMove {
  return {
    score,
    words: [],
    move: { placements: [{ row: 0, col, letter: 'A', blank: false }] },
  }
}

/** Schon absteigend sortiert: Index in der Liste ist der Rang. */
function ranked(count: number): GeneratedMove[] {
  return Array.from({ length: count }, (_, index) => move(count - index, index))
}

function playedCol(action: ComputerAction): number {
  if (action.type !== 'play') throw new Error(`erwartet einen Zug, bekam ${action.type}`)
  const col = action.move.placements[0]?.col
  if (col === undefined) throw new Error('Zug ohne Stein')
  return col
}

/** Halboffenes Fenster [start, end) genau nach Vertrag. */
function specWindow(count: number, difficulty: 'medium' | 'easy'): [number, number] {
  if (difficulty === 'medium') return [0, Math.ceil(count / 3)]
  const start = Math.floor(0.4 * count)
  return [start, Math.max(start + 1, Math.ceil(0.7 * count))]
}

function expectWindow(count: number, difficulty: 'medium' | 'easy'): void {
  const moves = ranked(count)
  const before = JSON.stringify(moves)
  const rack = ['E']
  const [start, end] = specWindow(count, difficulty)
  const span = end - start
  expect(span).toBeGreaterThan(0)
  expect(end).toBeLessThanOrEqual(count)
  expect(start).toBeGreaterThanOrEqual(0)

  for (let slot = 0; slot < span; slot++) {
    const action = chooseAction(moves, rack, 20, difficulty, () => (slot + 0.25) / span)
    expect(playedCol(action)).toBe(start + slot)
  }
  expect(playedCol(chooseAction(moves, rack, 20, difficulty, () => 0))).toBe(start)
  expect(playedCol(chooseAction(moves, rack, 20, difficulty, () => 1 - Number.EPSILON))).toBe(end - 1)

  const random = mulberry32(count * 17 + (difficulty === 'easy' ? 1 : 0))
  for (let step = 0; step < 200; step++) {
    const col = playedCol(chooseAction(moves, rack, 20, difficulty, random))
    expect(col).toBeGreaterThanOrEqual(start)
    expect(col).toBeLessThan(end)
  }

  expect(JSON.stringify(moves)).toBe(before)
  expect(rack).toEqual(['E'])
}

describe('chooseAction', () => {
  it('hard nimmt den höchsten Zug und würfelt nicht', () => {
    const moves = [move(3, 0), move(10, 1), move(10, 2), move(7, 3)]
    const order = moves.slice()
    const action = chooseAction(moves, ['A', 'B'], 0, 'hard', () => {
      throw new Error('hard würfelt nicht')
    })
    expect(playedCol(action)).toBe(1)
    expect(moves).toEqual(order)
    for (let index = 0; index < moves.length; index++) expect(moves[index]).toBe(order[index])
  })

  it('hard nimmt bei aufsteigender Liste den letzten, ohne sie umzusortieren', () => {
    const moves = [move(1, 0), move(4, 1), move(2, 2)]
    const action = chooseAction(moves, ['A'], 3, 'hard')
    expect(playedCol(action)).toBe(1)
    expect(moves.map((entry) => entry.score)).toEqual([1, 4, 2])
  })

  it.each([1, 2, 3, 10])('medium bleibt für %i Züge im oberen Drittel', (count) => {
    expectWindow(count, 'medium')
  })

  it.each([1, 2, 3, 10])('easy bleibt für %i Züge im unteren Mittelfeld', (count) => {
    expectWindow(count, 'easy')
  })

  it('nutzt Math.random, wenn kein Zufallsgenerator übergeben wird', () => {
    const moves = ranked(10)
    const original = Math.random
    Math.random = () => 0
    try {
      expect(playedCol(chooseAction(moves, ['A'], 30, 'medium'))).toBe(0)
      expect(playedCol(chooseAction(moves, ['A'], 30, 'easy'))).toBe(4)
    } finally {
      Math.random = original
    }
  })

  it('tauscht die ganze Bank oder passt, wenn kein Zug möglich ist', () => {
    const rack = ['A', 'E', 'E']
    for (const difficulty of ['easy', 'medium', 'hard'] as const satisfies readonly Difficulty[]) {
      const exchanged = chooseAction([], rack, MIN_BAG_FOR_EXCHANGE, difficulty)
      expect(exchanged).toEqual({ type: 'exchange', tiles: ['A', 'E', 'E'] })
      if (exchanged.type === 'exchange') {
        expect(exchanged.tiles).not.toBe(rack)
        exchanged.tiles[0] = 'Z'
      }
      expect(rack).toEqual(['A', 'E', 'E'])
      expect(chooseAction([], rack, MIN_BAG_FOR_EXCHANGE - 1, difficulty)).toEqual({ type: 'pass' })
      expect(chooseAction([], [], MIN_BAG_FOR_EXCHANGE, difficulty)).toEqual({ type: 'pass' })
      expect(chooseAction([], [], 0, difficulty)).toEqual({ type: 'pass' })
    }
  })
})

describe('chooseHint', () => {
  it('liefert null ohne Züge und lässt die Liste in Ruhe', () => {
    const moves: GeneratedMove[] = []
    expect(chooseHint(moves)).toBeNull()
    expect(moves).toEqual([])
  })

  it('nimmt bei einem Zug diesen Zug', () => {
    const moves = ranked(1)
    expect(chooseHint(moves)).toBe(moves[0])
  })

  it('liegt bei floor(0.25*(n-1)) der absteigenden Rangliste', () => {
    for (const count of [2, 3, 5, 9, 10]) {
      const moves = ranked(count)
      const hint = chooseHint(moves)
      expect(hint?.move.placements[0]?.col).toBe(Math.floor(0.25 * (count - 1)))
    }

    const unsorted = [move(1, 0), move(5, 1), move(3, 2), move(4, 3), move(2, 4)]
    const before = unsorted.map((entry) => entry.score)
    // Rangliste 5, 4, 3, 2, 1 → Index floor(0.25*4) = 1 → 4 Punkte, col 3.
    expect(chooseHint(unsorted)?.move.placements[0]?.col).toBe(3)
    expect(unsorted.map((entry) => entry.score)).toEqual(before)
  })
})

describe('handleRequest', () => {
  const trie = buildTrie(['HAUS', 'AUS', 'AU', 'SAU', 'HA', 'MAUS', 'UM', 'ES', 'HAUSES', 'SEE'])

  function boardWithHaus() {
    const board = createEmptyBoard()
    for (const [offset, letter] of ['H', 'A', 'U', 'S'].entries()) {
      board[7 * BOARD_SIZE + 5 + offset] = { letter, blank: false }
    }
    return board
  }

  it('wählt auf einem Brett mit liegendem Wort Zug und Tipp', () => {
    const board = boardWithHaus()
    const rack = ['E', 'S', 'M', 'U']
    const moves = generateMoves(board, rack, trie)
    expect(moves.length).toBeGreaterThan(1)

    expect(
      handleRequest(
        { type: 'bestMove', id: 4, board, rack, bagSize: 40, difficulty: 'hard' },
        trie,
      ),
    ).toEqual({
      type: 'bestMove',
      id: 4,
      action: chooseAction(moves, rack, 40, 'hard'),
    })

    expect(handleRequest({ type: 'hint', id: 5, board, rack }, trie)).toEqual({
      type: 'hint',
      id: 5,
      move: chooseHint(moves),
    })
  })

  it('tauscht oder passt, wenn die Bank nichts legen kann', () => {
    const board = boardWithHaus()
    expect(generateMoves(board, ['X', 'Q'], trie)).toEqual([])

    const exchanged = handleRequest(
      {
        type: 'bestMove',
        id: 6,
        board,
        rack: ['X', 'Q'],
        bagSize: MIN_BAG_FOR_EXCHANGE,
        difficulty: 'easy',
      },
      trie,
    )
    expect(exchanged).toEqual({
      type: 'bestMove',
      id: 6,
      action: { type: 'exchange', tiles: ['X', 'Q'] },
    })

    expect(
      handleRequest(
        {
          type: 'bestMove',
          id: 7,
          board,
          rack: ['X', 'Q'],
          bagSize: MIN_BAG_FOR_EXCHANGE - 1,
          difficulty: 'hard',
        },
        trie,
      ),
    ).toEqual({ type: 'bestMove', id: 7, action: { type: 'pass' } })

    expect(handleRequest({ type: 'hint', id: 8, board, rack: ['X'] }, trie)).toEqual({
      type: 'hint',
      id: 8,
      move: null,
    })
  })

  function placedWord(action: ComputerAction): string {
    if (action.type !== 'play') throw new Error(`erwartet einen Zug, bekam ${action.type}`)
    const placements = action.move.placements
    const anchor = placements[0]
    if (anchor === undefined) throw new Error('Zug ohne Stein')
    const across = placements.every((placement) => placement.row === anchor.row)
    return placements
      .slice()
      .sort((left, right) => (across ? left.col - right.col : left.row - right.row))
      .map((placement) => placement.letter)
      .join('')
  }

  it('legt auf easy kein Klasse-2-Wort und auf hard schon', () => {
    const limited = buildTrie(['EI0', 'QUARK2'])
    const board = createEmptyBoard()
    const rack = ['Q', 'U', 'A', 'R', 'K', 'E', 'I']
    const easy = handleRequest(
      { type: 'bestMove', id: 1, board, rack, bagSize: 40, difficulty: 'easy' },
      limited,
    )
    const hard = handleRequest(
      { type: 'bestMove', id: 2, board, rack, bagSize: 40, difficulty: 'hard' },
      limited,
    )
    expect(easy.type).toBe('bestMove')
    expect(hard.type).toBe('bestMove')
    if (easy.type !== 'bestMove' || hard.type !== 'bestMove') return
    expect(limited.levelOf(placedWord(easy.action))).toBe(0)
    expect(limited.levelOf(placedWord(hard.action))).toBe(2)
  })

  it('fällt beim Tipp stufenweise auf seltenere Wörter zurück', () => {
    const board = createEmptyBoard()

    const common = buildTrie(['EI0', 'QUARK2'])
    const commonHint = handleRequest(
      { type: 'hint', id: 1, board, rack: ['Q', 'U', 'A', 'R', 'K', 'E', 'I'] },
      common,
    )
    expect(commonHint).toMatchObject({ type: 'hint', id: 1 })
    if (commonHint.type !== 'hint') return
    expect(commonHint.move?.words[0]?.text).toBe('EI')
    expect(common.levelOf(commonHint.move?.words[0]?.text ?? '')).toBe(0)

    const usual = buildTrie(['AUTO1', 'QUARK2'])
    const usualHint = handleRequest(
      { type: 'hint', id: 2, board, rack: ['Q', 'U', 'A', 'R', 'K', 'T', 'O'] },
      usual,
    )
    if (usualHint.type !== 'hint') throw new Error('erwartet einen Tipp')
    expect(usualHint.move?.words[0]?.text).toBe('AUTO')
    expect(usual.levelOf('AUTO')).toBe(1)

    const rare = buildTrie(['QUARK2'])
    const rareHint = handleRequest(
      { type: 'hint', id: 3, board, rack: ['Q', 'U', 'A', 'R', 'K', 'E', 'I'] },
      rare,
    )
    if (rareHint.type !== 'hint') throw new Error('erwartet einen Tipp')
    expect(rareHint.move?.words[0]?.text).toBe('QUARK')
    expect(rare.levelOf('QUARK')).toBe(2)
  })
})
