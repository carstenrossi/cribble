/**
 * Steinwerte, Steinverteilung und Prämienfelder: die öffentlich dokumentierte
 * Verteilung der deutschsprachigen Ausgabe (102 Steine) und das übliche Brett
 * mit 15 × 15 Feldern. Siehe NOTICE.md.
 */
import { BOARD_SIZE, CENTER } from './types.ts'
import type { Board, Move, PlacedTile, Premium, Tile } from './types.ts'

/** Steinwerte. Der Blanko zählt 0. */
export const LETTER_VALUES: Record<Tile, number> = {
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

/** 102 Steine, in der Reihenfolge des Vertrags. */
export const TILE_DISTRIBUTION: Record<Tile, number> = {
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

/** Zeilen 0–7. Zeilen 8–14 sind die senkrechte Spiegelung. */
const PREMIUM_ROWS = [
  'T..d...T...d..T',
  '.D...t...t...D.',
  '..D...d.d...D..',
  'd..D...d...D..d',
  '....D.....D....',
  '.t...t...t...t.',
  '..d...d.d...d..',
  'T..d...D...d..T',
]

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE * BOARD_SIZE }, () => null)
}

export function cellIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col
}

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE
}

export function getTile(board: Board, row: number, col: number): PlacedTile | null {
  if (!inBounds(row, col)) return null
  return board[cellIndex(row, col)] ?? null
}

export function isBoardEmpty(board: Board): boolean {
  for (const cell of board) {
    if (cell !== null) return false
  }
  return true
}

export function premiumAt(row: number, col: number): Premium | null {
  if (!inBounds(row, col)) return null
  const sourceRow = row <= CENTER ? row : BOARD_SIZE - 1 - row
  const line = PREMIUM_ROWS[sourceRow]
  const char = line?.[col]
  if (char === undefined) return null
  return premiumFromChar(char)
}

export function applyMove(board: Board, move: Move): Board {
  const next = board.slice()
  for (const placement of move.placements) {
    if (!inBounds(placement.row, placement.col)) continue
    next[cellIndex(placement.row, placement.col)] = {
      letter: placement.letter,
      blank: placement.blank,
    }
  }
  return next
}

function premiumFromChar(char: string): Premium | null {
  if (char === 'T') return 'TW'
  if (char === 'D') return 'DW'
  if (char === 't') return 'TL'
  if (char === 'd') return 'DL'
  return null
}
