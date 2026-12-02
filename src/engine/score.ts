import { LETTER_VALUES, premiumAt } from './board.ts'
import { BINGO_BONUS, RACK_SIZE } from './types.ts'
import type { FormedWord, Premium, ScoreBreakdown, ScoredCell, WordScore } from './types.ts'

/**
 * Wertet die gebildeten Wörter. Prämien gelten nur unter neuen Steinen.
 * Eine leere Liste ergibt total 0. Der Bingo-Bonus hängt nur an `words[0]`.
 */
export function scoreMove(words: FormedWord[]): ScoreBreakdown {
  const scored = words.map(scoreWord)
  const bingoBonus = bingoOf(words[0])
  let total = bingoBonus
  for (const word of scored) total += word.total
  return { words: scored, bingoBonus, total }
}

function scoreWord(word: FormedWord): WordScore {
  let letterSum = 0
  let wordMultiplier = 1
  const cells: ScoredCell[] = []
  for (const cell of word.cells) {
    const value = cell.blank ? 0 : (LETTER_VALUES[cell.letter] ?? 0)
    const premium = cell.isNew ? premiumAt(cell.row, cell.col) : null
    const points = value * letterFactor(premium)
    letterSum += points
    wordMultiplier *= wordFactor(premium)
    cells.push({
      row: cell.row,
      col: cell.col,
      letter: cell.letter,
      blank: cell.blank,
      isNew: cell.isNew,
      value,
      premium,
      points,
    })
  }
  return {
    text: word.text,
    direction: word.direction,
    cells,
    letterSum,
    wordMultiplier,
    total: letterSum * wordMultiplier,
  }
}

function letterFactor(premium: Premium | null): number {
  if (premium === 'DL') return 2
  if (premium === 'TL') return 3
  return 1
}

function wordFactor(premium: Premium | null): number {
  if (premium === 'DW') return 2
  if (premium === 'TW') return 3
  return 1
}

/** 50 genau dann, wenn das Hauptwort sieben neue Steine enthält. */
function bingoOf(word: FormedWord | undefined): number {
  if (word === undefined) return 0
  let fresh = 0
  for (const cell of word.cells) {
    if (cell.isNew) fresh += 1
  }
  return fresh === RACK_SIZE ? BINGO_BONUS : 0
}
