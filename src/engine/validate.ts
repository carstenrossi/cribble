import { cellIndex, inBounds, isBoardEmpty } from './board.ts'
import { CENTER } from './types.ts'
import type {
  Board,
  Cell,
  Dictionary,
  Direction,
  FormedWord,
  Move,
  Placement,
  ValidationResult,
  WordCell,
} from './types.ts'

const NEIGHBORS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const

/**
 * Prüfreihenfolge laut Vertrag. Der erste Verstoß wird gemeldet.
 * Gebildete Wörter sind maximale Läufe mit mindestens zwei Steinen und mindestens einem neuen Stein.
 */
export function validateMove(board: Board, move: Move, dict: Dictionary): ValidationResult {
  const placements = move.placements
  const anchor = placements[0]
  if (anchor === undefined) {
    return { ok: false, reason: { code: 'NO_TILES' } }
  }

  const occupied = occupiedCells(board, placements)
  if (occupied.length > 0) {
    return { ok: false, reason: { code: 'OCCUPIED', cells: occupied } }
  }

  if (!sameLine(placements, anchor)) {
    return { ok: false, reason: { code: 'NOT_IN_LINE' } }
  }

  const gaps = gapCells(board, placements, anchor)
  if (gaps.length > 0) {
    return { ok: false, reason: { code: 'GAP', cells: gaps } }
  }

  const empty = isBoardEmpty(board)
  if (empty) {
    const coversCenter = placements.some(
      (placement) => placement.row === CENTER && placement.col === CENTER,
    )
    if (!coversCenter) {
      return { ok: false, reason: { code: 'FIRST_MOVE_CENTER' } }
    }
    if (placements.length === 1) {
      return { ok: false, reason: { code: 'SINGLE_TILE_FIRST_MOVE' } }
    }
  }

  const words = formedWords(board, placements, anchor)

  if (!empty) {
    const touches = placements.some((placement) =>
      bordersExisting(board, placement.row, placement.col),
    )
    const mainHasExisting = words[0]?.cells.some((cell) => !cell.isNew) ?? false
    if (!touches && !mainHasExisting) {
      return { ok: false, reason: { code: 'NOT_CONNECTED' } }
    }
  }

  const invalid = words.filter((word) => !dict.has(word.text))
  if (invalid.length > 0) {
    return { ok: false, reason: { code: 'INVALID_WORD', words: invalid } }
  }

  return { ok: true, words }
}

function occupiedCells(board: Board, placements: readonly Placement[]): Cell[] {
  const seen = new Set<string>()
  const reported = new Set<string>()
  const cells: Cell[] = []
  for (const placement of placements) {
    const key = cellKey(placement.row, placement.col)
    const outside = !inBounds(placement.row, placement.col)
    const taken = !outside && board[cellIndex(placement.row, placement.col)] !== null
    const duplicate = seen.has(key)
    if ((outside || taken || duplicate) && !reported.has(key)) {
      cells.push({ row: placement.row, col: placement.col })
      reported.add(key)
    }
    seen.add(key)
  }
  return cells
}

function sameLine(placements: readonly Placement[], anchor: Placement): boolean {
  let sameRow = true
  let sameCol = true
  for (const placement of placements) {
    if (placement.row !== anchor.row) sameRow = false
    if (placement.col !== anchor.col) sameCol = false
  }
  return sameRow || sameCol
}

function gapCells(board: Board, placements: readonly Placement[], anchor: Placement): Cell[] {
  if (placements.length < 2) return []
  const across = placements.every((placement) => placement.row === anchor.row)
  const gaps: Cell[] = []
  if (across) {
    let min = anchor.col
    let max = anchor.col
    const cols = new Set<number>()
    for (const placement of placements) {
      cols.add(placement.col)
      if (placement.col < min) min = placement.col
      if (placement.col > max) max = placement.col
    }
    for (let col = min + 1; col < max; col++) {
      if (!cols.has(col) && board[cellIndex(anchor.row, col)] == null) {
        gaps.push({ row: anchor.row, col })
      }
    }
  } else {
    let min = anchor.row
    let max = anchor.row
    const rows = new Set<number>()
    for (const placement of placements) {
      rows.add(placement.row)
      if (placement.row < min) min = placement.row
      if (placement.row > max) max = placement.row
    }
    for (let row = min + 1; row < max; row++) {
      if (!rows.has(row) && board[cellIndex(row, anchor.col)] == null) {
        gaps.push({ row, col: anchor.col })
      }
    }
  }
  return gaps
}

function bordersExisting(board: Board, row: number, col: number): boolean {
  for (const [dRow, dCol] of NEIGHBORS) {
    const nextRow = row + dRow
    const nextCol = col + dCol
    if (inBounds(nextRow, nextCol) && board[cellIndex(nextRow, nextCol)] !== null) return true
  }
  return false
}

interface TileSource {
  board: Board
  placed: ReadonlyMap<string, Placement>
}

function formedWords(board: Board, placements: readonly Placement[], anchor: Placement): FormedWord[] {
  const placed = new Map<string, Placement>()
  for (const placement of placements) placed.set(cellKey(placement.row, placement.col), placement)
  const source: TileSource = { board, placed }

  if (placements.length === 1) {
    const words: FormedWord[] = []
    const across = lineThrough(source, anchor.row, anchor.col, 0, 1)
    const down = lineThrough(source, anchor.row, anchor.col, 1, 0)
    if (across.length >= 2) words.push(toWord(across, 'across'))
    if (down.length >= 2) words.push(toWord(down, 'down'))
    return words
  }

  const across = placements.every((placement) => placement.row === anchor.row)
  const main = across
    ? lineThrough(source, anchor.row, anchor.col, 0, 1)
    : lineThrough(source, anchor.row, anchor.col, 1, 0)
  const words: FormedWord[] = []
  if (main.length >= 2) words.push(toWord(main, across ? 'across' : 'down'))

  const ordered = placements.slice().sort((left, right) =>
    across ? left.col - right.col : left.row - right.row,
  )
  for (const placement of ordered) {
    const cross = across
      ? lineThrough(source, placement.row, placement.col, 1, 0)
      : lineThrough(source, placement.row, placement.col, 0, 1)
    if (cross.length >= 2) words.push(toWord(cross, across ? 'down' : 'across'))
  }
  return words
}

function lineThrough(
  source: TileSource,
  row: number,
  col: number,
  dRow: number,
  dCol: number,
): WordCell[] {
  let startRow = row
  let startCol = col
  while (tileAt(source, startRow - dRow, startCol - dCol)) {
    startRow -= dRow
    startCol -= dCol
  }
  const cells: WordCell[] = []
  let cursorRow = startRow
  let cursorCol = startCol
  for (;;) {
    const tile = tileAt(source, cursorRow, cursorCol)
    if (!tile) break
    cells.push(tile)
    cursorRow += dRow
    cursorCol += dCol
  }
  return cells
}

function tileAt(source: TileSource, row: number, col: number): WordCell | null {
  if (!inBounds(row, col)) return null
  const placed = source.placed.get(cellKey(row, col))
  if (placed) {
    return { row, col, letter: placed.letter, blank: placed.blank, isNew: true }
  }
  const existing = source.board[cellIndex(row, col)]
  if (existing == null) return null
  return { row, col, letter: existing.letter, blank: existing.blank, isNew: false }
}

function toWord(cells: WordCell[], direction: Direction): FormedWord {
  return {
    text: cells.map((cell) => cell.letter).join(''),
    direction,
    cells,
  }
}

function cellKey(row: number, col: number): string {
  return `${row},${col}`
}
