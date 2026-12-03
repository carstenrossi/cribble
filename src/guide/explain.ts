/**
 * Erklärt Ablehnungen, Wertungen und Züge in Sätzen. Rechnet nichts selbst nach.
 */

import { getTile } from '../engine/board.ts'
import { CENTER } from '../engine/types.ts'
import type {
  Board,
  Cell,
  FormedWord,
  GameState,
  Premium,
  RejectionReason,
  ScoreBreakdown,
  ScoredCell,
  ScytheOptions,
  ScytheTarget,
  TurnRecord,
} from '../engine/types.ts'
import {
  exchangeCopy,
  formatBingoBonus,
  formatLetterPart,
  formatSummary,
  formatWordSentence,
  passCopy,
  playCopy,
  rejectionBagTooSmall,
  rejectionFirstMoveCenter,
  rejectionGameOver,
  rejectionNoScythe,
  rejectionScytheTarget,
  scytheCopy,
  scythedLaterNote,
  scythePlanChosen,
  scythePlanOverview,
  scythePlanTitle,
  rejectionGap,
  rejectionInvalidWord,
  rejectionNoTiles,
  rejectionNotConnected,
  rejectionNotInLine,
  rejectionOccupied,
  rejectionSingleTile,
  rejectionTilesNotInRack,
  resultCopy,
} from './texts.ts'

const COLUMNS = 'ABCDEFGHIJKLMNO'

export function cellName(cell: Cell): string {
  if (!onBoard(cell)) {
    return `außerhalb (Zeile ${cell.row + 1}, Spalte ${cell.col + 1})`
  }
  return `${COLUMNS.charAt(cell.col)}${cell.row + 1}`
}

export interface RejectionExplanation {
  title: string
  text: string
  tip: string
  cells: Cell[]
}

export function explainRejection(reason: RejectionReason): RejectionExplanation {
  switch (reason.code) {
    case 'NO_TILES':
      return { ...rejectionNoTiles(), cells: [] }
    case 'OCCUPIED':
      return { ...rejectionOccupied(reason.cells.map(cellName)), cells: copyCells(reason.cells) }
    case 'NOT_IN_LINE':
      return { ...rejectionNotInLine(), cells: [] }
    case 'GAP':
      return { ...rejectionGap(reason.cells.map(cellName)), cells: copyCells(reason.cells) }
    case 'FIRST_MOVE_CENTER': {
      const center = { row: CENTER, col: CENTER }
      return { ...rejectionFirstMoveCenter(cellName(center)), cells: [center] }
    }
    case 'SINGLE_TILE_FIRST_MOVE':
      return { ...rejectionSingleTile(), cells: [] }
    case 'NOT_CONNECTED':
      return { ...rejectionNotConnected(), cells: [] }
    case 'INVALID_WORD': {
      const cells = cellsOfWords(reason.words)
      return { ...rejectionInvalidWord(reason.words, cells.map(cellName)), cells }
    }
    case 'TILES_NOT_IN_RACK':
      return { ...rejectionTilesNotInRack(), cells: [] }
    case 'BAG_TOO_SMALL':
      return { ...rejectionBagTooSmall(), cells: [] }
    case 'GAME_OVER':
      return { ...rejectionGameOver(), cells: [] }
    case 'NO_SCYTHE':
      return { ...rejectionNoScythe(), cells: [] }
    case 'SCYTHE_TARGET_INVALID':
      return { ...rejectionScytheTarget(), cells: [] }
    default: {
      const exhaustive: never = reason
      return exhaustive
    }
  }
}

export interface ScorePart {
  letter: string
  value: number
  points: number
  premium: Premium | null
  blank: boolean
  isNew: boolean
}

export interface WordExplanation {
  word: string
  parts: ScorePart[]
  letterSum: number
  wordMultiplier: number
  total: number
  sentence: string
}

export interface ScoreExplanation {
  words: WordExplanation[]
  bonus: string | null
  total: number
  summary: string
}

export function explainScore(score: ScoreBreakdown): ScoreExplanation {
  let notedExisting = false
  const words = score.words.map((word) => {
    const parts = word.cells.map(toPart)
    const hasExisting = word.cells.some((cell) => !cell.isNew)
    const mentionExisting = hasExisting && !notedExisting
    if (mentionExisting) notedExisting = true
    return {
      word: word.text,
      parts,
      letterSum: word.letterSum,
      wordMultiplier: word.wordMultiplier,
      total: word.total,
      sentence: formatWordSentence(
        word.text,
        parts.map((part) => formatLetterPart(part.letter, part.value, part.premium, part.blank)),
        word.letterSum,
        word.wordMultiplier,
        word.total,
        mentionExisting,
      ),
    }
  })
  const summaryParts = words.map((word) => word.total)
  if (score.bingoBonus > 0) summaryParts.push(score.bingoBonus)
  return {
    words,
    bonus: score.bingoBonus > 0 ? formatBingoBonus(score.bingoBonus) : null,
    total: score.total,
    summary: formatSummary(summaryParts, score.total),
  }
}

export interface TurnExplanation {
  title: string
  text: string
  score: ScoreExplanation | null
  cells: Cell[]
}

export function explainTurn(record: TurnRecord): TurnExplanation {
  switch (record.type) {
    case 'play': {
      const score = hasScoreDetail(record.score) ? explainScore(record.score) : null
      const names = score
        ? score.words.map((word) => word.word)
        : record.score.words.map((word) => word.text)
      const copy = playCopy(record.player, names[0] ?? '', names.slice(1), record.score.total)
      const later = record.scythed === true ? ` ${scythedLaterNote()}` : ''
      return {
        title: copy.title,
        text: `${copy.text}${later}`,
        score,
        cells: record.move.placements.map((placement) => ({
          row: placement.row,
          col: placement.col,
        })),
      }
    }
    case 'exchange': {
      const copy = exchangeCopy(record.player, record.count)
      return { title: copy.title, text: copy.text, score: null, cells: [] }
    }
    case 'pass': {
      const copy = passCopy(record.player)
      return { title: copy.title, text: copy.text, score: null, cells: [] }
    }
    case 'scythe': {
      const copy = scytheCopy(
        record.player,
        record.word,
        record.removed.map((placement) => placement.letter),
        record.kept.length,
        record.penalty,
      )
      return {
        title: copy.title,
        text: copy.text,
        score: null,
        cells: record.removed.map((placement) => ({ row: placement.row, col: placement.col })),
      }
    }
    default: {
      const exhaustive: never = record
      return exhaustive
    }
  }
}

export interface ScythePlan {
  title: string
  paragraphs: string[]
  items: string[]
}

const SCYTHE_PLAN_LIMIT = 5

/** Karte im Sensenmodus. Steine und Abzug kommen aus den Zielen, nicht aus einer eigenen Rechnung. */
export function explainScythePlan(
  options: ScytheOptions,
  chosen: ScytheTarget | null,
  board: Board,
): ScythePlan {
  if (chosen) {
    return {
      title: scythePlanTitle,
      paragraphs: scythePlanChosen({
        word: chosen.word,
        removed: lettersOn(board, chosen.removed),
        kept: lettersOn(board, chosen.kept),
        penalty: chosen.penalty,
      }),
      items: [],
    }
  }
  const ranked = [...options.targets].sort((a, b) => b.penalty - a.penalty)
  const shown = ranked.slice(0, SCYTHE_PLAN_LIMIT)
  const overview = scythePlanOverview({
    targets: shown.map((target) => ({ word: target.word, penalty: target.penalty })),
    hidden: ranked.length - shown.length,
    blocked: options.blocked.map((item) => ({ word: item.word, why: item.why })),
    none: shown.length === 0,
  })
  return { title: scythePlanTitle, paragraphs: overview.paragraphs, items: overview.items }
}

export function explainResult(game: GameState): { title: string; text: string } | null {
  const result = game.result
  if (result === null) return null
  return resultCopy({
    reason: result.reason,
    humanAdj: result.adjustments.human,
    computerAdj: result.adjustments.computer,
    humanScore: game.players.human.score,
    computerScore: game.players.computer.score,
    winner: result.winner,
  })
}

/** Ältere Spielstände speichern bei einem Zug nur den Worttext, ohne Felder. */
function hasScoreDetail(score: ScoreBreakdown): boolean {
  return score.words.every((word) => Array.isArray(word.cells))
}

function toPart(cell: ScoredCell): ScorePart {
  return {
    letter: cell.letter,
    value: cell.value,
    points: cell.points,
    premium: cell.premium,
    blank: cell.blank,
    isNew: cell.isNew,
  }
}

function cellsOfWords(words: readonly FormedWord[]): Cell[] {
  const seen = new Set<string>()
  const cells: Cell[] = []
  for (const word of words) {
    for (const cell of word.cells) {
      const key = `${cell.row},${cell.col}`
      if (seen.has(key)) continue
      seen.add(key)
      cells.push({ row: cell.row, col: cell.col })
    }
  }
  return cells
}

function copyCells(cells: readonly Cell[]): Cell[] {
  return cells.map((cell) => ({ row: cell.row, col: cell.col }))
}

function lettersOn(board: Board, cells: readonly Cell[]): string[] {
  const letters: string[] = []
  for (const cell of cells) {
    const tile = getTile(board, cell.row, cell.col)
    if (tile) letters.push(tile.letter)
  }
  return letters
}

function onBoard(cell: Cell): boolean {
  return cell.row >= 0 && cell.row <= 14 && cell.col >= 0 && cell.col <= 14
}
