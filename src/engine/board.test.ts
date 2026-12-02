import { describe, expect, it } from 'vitest'
import {
  LETTER_VALUES,
  TILE_DISTRIBUTION,
  applyMove,
  cellIndex,
  createEmptyBoard,
  getTile,
  inBounds,
  isBoardEmpty,
  premiumAt,
} from './board.ts'
import { ALPHABET, BLANK, BOARD_SIZE, CENTER } from './types.ts'

const DISTRIBUTION = {
  E: 15,
  N: 9,
  S: 7,
  I: 6,
  R: 6,
  T: 6,
  U: 6,
  A: 5,
  D: 4,
  H: 4,
  M: 4,
  G: 3,
  L: 3,
  O: 3,
  B: 2,
  C: 2,
  F: 2,
  K: 2,
  W: 1,
  Z: 1,
  P: 1,
  Ä: 1,
  J: 1,
  Ü: 1,
  V: 1,
  Ö: 1,
  X: 1,
  Q: 1,
  Y: 1,
  '?': 2,
}

const VALUES = {
  E: 1,
  N: 1,
  S: 1,
  I: 1,
  R: 1,
  T: 1,
  U: 1,
  A: 1,
  D: 1,
  H: 2,
  G: 2,
  L: 2,
  O: 2,
  M: 3,
  B: 3,
  W: 3,
  Z: 3,
  C: 4,
  F: 4,
  K: 4,
  P: 4,
  Ä: 6,
  J: 6,
  Ü: 6,
  V: 6,
  Ö: 8,
  X: 8,
  Q: 10,
  Y: 10,
  '?': 0,
}

/** Zeilen 0–7 aus dem Vertrag. */
const PREMIUM_HALF = [
  'T..d...T...d..T',
  '.D...t...t...D.',
  '..D...d.d...D..',
  'd..D...d...D..d',
  '....D.....D....',
  '.t...t...t...t.',
  '..d...d.d...d..',
  'T..d...D...d..T',
]

describe('Verteilung und Steinwerte', () => {
  it('hat 102 Steine und die Einzelwerte aus dem Vertrag', () => {
    expect(TILE_DISTRIBUTION).toEqual(DISTRIBUTION)
    expect(Object.values(DISTRIBUTION).reduce((sum, count) => sum + count, 0)).toBe(102)
    expect(Object.values(TILE_DISTRIBUTION).reduce((sum, count) => sum + count, 0)).toBe(102)
    expect(Object.keys(TILE_DISTRIBUTION).sort()).toEqual([...ALPHABET, BLANK].sort())
  })

  it('vergibt die Buchstabenwerte aus dem Vertrag, Blanko zählt 0', () => {
    expect(LETTER_VALUES).toEqual(VALUES)
    expect(Object.keys(LETTER_VALUES).sort()).toEqual(Object.keys(TILE_DISTRIBUTION).sort())
  })
})

describe('Prämienfelder', () => {
  it('folgt dem Raster und spiegelt die untere Hälfte', () => {
    const code: Record<string, 'TW' | 'DW' | 'TL' | 'DL' | null> = {
      T: 'TW',
      D: 'DW',
      t: 'TL',
      d: 'DL',
      '.': null,
    }
    for (let row = 0; row < PREMIUM_HALF.length; row++) {
      const line = PREMIUM_HALF[row] ?? ''
      expect(line).toHaveLength(BOARD_SIZE)
      for (let col = 0; col < BOARD_SIZE; col++) {
        const expected = code[line[col] ?? '.']
        expect(premiumAt(row, col)).toBe(expected)
        expect(premiumAt(BOARD_SIZE - 1 - row, col)).toBe(expected)
      }
    }
  })

  it('ist waagerecht, senkrecht und diagonal symmetrisch', () => {
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        const premium = premiumAt(row, col)
        expect(premiumAt(row, BOARD_SIZE - 1 - col)).toBe(premium)
        expect(premiumAt(BOARD_SIZE - 1 - row, col)).toBe(premium)
        expect(premiumAt(col, row)).toBe(premium)
      }
    }
  })

  it('zählt 8 TW, 17 DW inklusive Mitte, 12 TL und 24 DL', () => {
    const counts = { TW: 0, DW: 0, TL: 0, DL: 0 }
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        const premium = premiumAt(row, col)
        if (premium) counts[premium]++
      }
    }
    expect(counts).toEqual({ TW: 8, DW: 17, TL: 12, DL: 24 })
    expect(premiumAt(CENTER, CENTER)).toBe('DW')
  })

  it('liefert außerhalb des Bretts null', () => {
    expect(premiumAt(-1, 0)).toBeNull()
    expect(premiumAt(0, BOARD_SIZE)).toBeNull()
    expect(premiumAt(BOARD_SIZE, CENTER)).toBeNull()
  })
})

describe('Brett', () => {
  it('legt ein leeres Brett mit 225 Feldern an', () => {
    const board = createEmptyBoard()
    expect(board).toHaveLength(BOARD_SIZE * BOARD_SIZE)
    expect(board.every((cell) => cell === null)).toBe(true)
    expect(isBoardEmpty(board)).toBe(true)
    expect(createEmptyBoard()).not.toBe(board)
  })

  it('rechnet Index und Grenzen', () => {
    expect(cellIndex(0, 0)).toBe(0)
    expect(cellIndex(0, 1)).toBe(1)
    expect(cellIndex(1, 0)).toBe(BOARD_SIZE)
    expect(cellIndex(2, 3)).toBe(2 * BOARD_SIZE + 3)
    expect(cellIndex(BOARD_SIZE - 1, BOARD_SIZE - 1)).toBe(BOARD_SIZE * BOARD_SIZE - 1)
    expect(inBounds(0, 0)).toBe(true)
    expect(inBounds(CENTER, CENTER)).toBe(true)
    expect(inBounds(BOARD_SIZE - 1, BOARD_SIZE - 1)).toBe(true)
    expect(inBounds(-1, 0)).toBe(false)
    expect(inBounds(0, BOARD_SIZE)).toBe(false)
    expect(inBounds(BOARD_SIZE, 0)).toBe(false)
  })

  it('liest Steine und behandelt das Feld außerhalb als leer', () => {
    const board = createEmptyBoard()
    board[cellIndex(4, 5)] = { letter: 'Ä', blank: true }
    expect(getTile(board, 4, 5)).toEqual({ letter: 'Ä', blank: true })
    expect(getTile(board, 4, 6)).toBeNull()
    expect(getTile(board, -1, 0)).toBeNull()
    expect(getTile(board, 0, BOARD_SIZE)).toBeNull()
    expect(isBoardEmpty(board)).toBe(false)
  })

  it('legt Steine auf eine neue Kopie und lässt das Argument unverändert', () => {
    const board = createEmptyBoard()
    board[cellIndex(0, 0)] = { letter: 'Z', blank: false }
    const placement = { row: 1, col: 1, letter: 'A', blank: false }
    const next = applyMove(board, {
      placements: [placement, { row: 1, col: 2, letter: 'B', blank: true }],
    })

    expect(next).not.toBe(board)
    expect(getTile(board, 1, 1)).toBeNull()
    expect(getTile(board, 1, 2)).toBeNull()
    expect(getTile(next, 0, 0)).toEqual({ letter: 'Z', blank: false })
    expect(getTile(next, 1, 1)).toEqual({ letter: 'A', blank: false })
    expect(getTile(next, 1, 2)).toEqual({ letter: 'B', blank: true })

    placement.letter = 'Y'
    expect(getTile(next, 1, 1)).toEqual({ letter: 'A', blank: false })

    board[cellIndex(2, 2)] = { letter: 'X', blank: false }
    expect(getTile(next, 2, 2)).toBeNull()
    expect(next).toHaveLength(BOARD_SIZE * BOARD_SIZE)
  })

  it('überschreibt belegte Felder und ignoriert Züge außerhalb', () => {
    const board = createEmptyBoard()
    board[cellIndex(3, 3)] = { letter: 'A', blank: false }
    const next = applyMove(board, {
      placements: [
        { row: 3, col: 3, letter: 'B', blank: true },
        { row: -1, col: 0, letter: 'C', blank: false },
      ],
    })
    expect(getTile(board, 3, 3)).toEqual({ letter: 'A', blank: false })
    expect(getTile(next, 3, 3)).toEqual({ letter: 'B', blank: true })
    expect(next).toHaveLength(BOARD_SIZE * BOARD_SIZE)
    expect(next.every((cell, index) => index === cellIndex(3, 3) || cell === null)).toBe(true)
  })
})
