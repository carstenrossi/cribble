/**
 * Zugtipp in drei Stufen. Rechnet nichts selbst: der Zug kommt vom Generator,
 * die Punkte stehen in move.score.
 */

import { BLANK, BOARD_SIZE, MIN_BAG_FOR_EXCHANGE, SCYTHE } from '../engine/types.ts'
import type { Cell, FormedWord, GeneratedMove, Tile } from '../engine/types.ts'
import { placeTile, recallAll } from '../ui/placement.ts'
import type { PlacementState } from '../ui/placement.ts'
import { cellName } from './explain.ts'
import { TIP_JOKER, tipCopy } from './texts.ts'

export type TipStage = 1 | 2 | 3

export interface TipView {
  stage: TipStage
  title: string
  text: string
  cells: Cell[]
}

export function tipView(move: GeneratedMove, stage: TipStage, rack: readonly Tile[]): TipView {
  const main = move.words[0]
  const area = main && main.cells.length > 0 ? areaCells(main) : []
  const cells = stage === 3 ? placementCells(move) : area
  const title = tipCopy.title(stage)
  if (!main || main.cells.length === 0) {
    return { stage, title, text: tipCopy.missing(), cells }
  }
  const where = tipCopy.where(cellName(anchorOf(main)), main.direction, move.move.placements.length)
  if (stage === 1) return { stage, title, text: where, cells }
  if (stage === 2) {
    return {
      stage,
      title,
      text: tipCopy.withTiles(where, neededLabels(move, rack), existingCount(move)),
      cells,
    }
  }
  const start = main.cells[0]
  return {
    stage,
    title,
    text: tipCopy.whole({
      word: main.text,
      start: start ? cellName(start) : '',
      direction: main.direction,
      points: move.score,
      crosses: move.words.slice(1).map((word) => word.text),
      blanks: move.move.placements.filter((item) => item.blank).map((item) => item.letter),
    }),
    cells,
  }
}

export function noMoveTip(bagSize: number): { title: string; text: string } {
  return tipCopy.noMove(bagSize >= MIN_BAG_FOR_EXCHANGE)
}

/**
 * Legt die Steine des Tipps als pending auf die Bank.
 * null, wenn ein benötigter Stein fehlt.
 */
export function placeTip(placement: PlacementState, move: GeneratedMove): PlacementState | null {
  let state = recallAll(placement)
  const used = new Set<number>()
  for (const item of move.move.placements) {
    const slot = state.slots.find((candidate) => {
      if (used.has(candidate.id) || candidate.tile === SCYTHE) return false
      return item.blank ? candidate.tile === BLANK : candidate.tile === item.letter
    })
    if (!slot) return null
    const next = item.blank
      ? placeTile(state, slot.id, { row: item.row, col: item.col }, item.letter)
      : placeTile(state, slot.id, { row: item.row, col: item.col })
    if (next.pending.length === state.pending.length) return null
    used.add(slot.id)
    state = next
  }
  return state
}

function neededLabels(move: GeneratedMove, rack: readonly Tile[]): string[] {
  const pool = [...rack]
  const letters: string[] = []
  const jokers: string[] = []
  for (const item of move.move.placements) {
    if (item.blank) {
      take(pool, BLANK)
      jokers.push(TIP_JOKER)
      continue
    }
    take(pool, item.letter)
    letters.push(item.letter)
  }
  letters.sort((a, b) => a.localeCompare(b, 'de'))
  return [...letters, ...jokers]
}

function take(tiles: Tile[], tile: Tile): void {
  const index = tiles.indexOf(tile)
  if (index >= 0) tiles.splice(index, 1)
}

function existingCount(move: GeneratedMove): number {
  const seen = new Set<string>()
  let count = 0
  for (const word of move.words) {
    for (const cell of word.cells) {
      if (cell.isNew) continue
      const key = `${cell.row},${cell.col}`
      if (seen.has(key)) continue
      seen.add(key)
      count += 1
    }
  }
  return count
}

function anchorOf(word: FormedWord): Cell {
  const index = Math.floor((word.cells.length - 1) / 2)
  const cell = word.cells[index] ?? word.cells[0]
  if (!cell) return { row: 0, col: 0 }
  return { row: cell.row, col: cell.col }
}

function areaCells(word: FormedWord): Cell[] {
  let minRow = BOARD_SIZE
  let maxRow = -1
  let minCol = BOARD_SIZE
  let maxCol = -1
  for (const cell of word.cells) {
    if (cell.row < minRow) minRow = cell.row
    if (cell.row > maxRow) maxRow = cell.row
    if (cell.col < minCol) minCol = cell.col
    if (cell.col > maxCol) maxCol = cell.col
  }
  const row0 = clamp(minRow - 1)
  const row1 = clamp(maxRow + 1)
  const col0 = clamp(minCol - 1)
  const col1 = clamp(maxCol + 1)
  const cells: Cell[] = []
  for (let row = row0; row <= row1; row += 1) {
    for (let col = col0; col <= col1; col += 1) {
      cells.push({ row, col })
    }
  }
  return cells
}

function placementCells(move: GeneratedMove): Cell[] {
  return move.move.placements.map((item) => ({ row: item.row, col: item.col }))
}

function clamp(value: number): number {
  if (value < 0) return 0
  if (value > BOARD_SIZE - 1) return BOARD_SIZE - 1
  return value
}
