// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { cellIndex, createEmptyBoard } from '../engine/board.ts'
import { scoreMove } from '../engine/score.ts'
import type { Board, Dictionary, Placement } from '../engine/types.ts'
import { validateMove } from '../engine/validate.ts'
import { explainRejection, explainScore, explainTurn } from './explain.ts'
import { RejectionCard, ScoreExplanation, TurnCard } from './ScoreExplanation.tsx'

afterEach(() => {
  cleanup()
})

function dictionary(...words: string[]): Dictionary {
  const known = new Set(words)
  return { has: (word) => known.has(word) }
}

function boardWith(entries: readonly (readonly [number, number, string])[]): Board {
  const board = createEmptyBoard()
  for (const [row, col, letter] of entries) {
    board[cellIndex(row, col)] = { letter, blank: false }
  }
  return board
}

function place(row: number, col: number, letter: string, blank = false): Placement {
  return { row, col, letter, blank }
}

function explained(board: Board, placements: Placement[], ...known: string[]) {
  const result = validateMove(board, { placements }, dictionary(...known))
  if (!result.ok) throw new Error(`Zug abgelehnt: ${JSON.stringify(result.reason)}`)
  return explainScore(scoreMove(result.words))
}

describe('ScoreExplanation', () => {
  it('zeigt die Sätze und ergänzt sie durch Chips', () => {
    const explanation = explained(boardWith([[7, 4, 'E']]), [place(7, 3, 'H')], 'HE')
    const { container } = render(<ScoreExplanation explanation={explanation} />)
    const sentence = container.querySelector('.ex-sentence')
    expect(sentence?.textContent).toBe(explanation.words[0]?.sentence)
    expect(container.querySelector('.ex-summary')?.textContent).toBe(explanation.summary)
    expect(container.querySelector('.ex-chips')?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('.ex-chip-dl .ex-chip-mark')?.textContent).toBe('2B')
    expect(container.querySelector('.ex-chip-old')).not.toBeNull()
    expect(container.querySelector('.ex-chip-old .ex-chip-mark')).toBeNull()
    expect(container.querySelector('.ex-bonus')).toBeNull()
  })

  it('kennzeichnet Blanko, Wortprämie und Bonus', () => {
    const explanation = explained(
      createEmptyBoard(),
      [
        place(7, 4, 'T'),
        place(7, 5, 'E'),
        place(7, 6, 'S'),
        place(7, 7, 'E', true),
        place(7, 8, 'E'),
        place(7, 9, 'N'),
        place(7, 10, 'D'),
      ],
      'TESEEND',
    )
    const { container } = render(<ScoreExplanation explanation={explanation} compact />)
    expect(container.querySelector('.ex-compact')).not.toBeNull()
    expect(container.querySelector('.ex-sentence')?.textContent).toBe(explanation.words[0]?.sentence)
    expect(container.querySelector('.ex-bonus')?.textContent).toBe(explanation.bonus)
    expect(container.querySelector('.ex-summary')?.textContent).toBe(explanation.summary)
    expect(container.querySelector('.ex-chip-blank')?.textContent).toContain('Blanko')
    expect(container.querySelector('.ex-chip-dw .ex-chip-mark')?.textContent).toBe('2W')
    expect(explanation.words[0]?.sentence).toContain('(Blanko)')
  })
})

describe('Karten', () => {
  it('zeigt Titel und Tipp einer Ablehnung', () => {
    const explanation = explainRejection({ code: 'GAP', cells: [{ row: 2, col: 2 }] })
    const { container } = render(<RejectionCard explanation={explanation} />)
    expect(container.querySelector('.ex-title')?.textContent).toBe(explanation.title)
    expect(container.querySelector('.ex-text')?.textContent).toBe(explanation.text)
    expect(container.querySelector('.ex-tip')?.textContent).toContain(explanation.tip)
    expect(container.querySelector('.ex-tip')?.textContent).toContain('Tipp:')
    expect(explanation.text).toContain('C3')
  })

  it('zeigt Titel und Wertung eines Zugs', () => {
    const pass = explainTurn({ type: 'pass', player: 'human' })
    const passed = render(<TurnCard explanation={pass} />)
    expect(passed.container.querySelector('.ex-title')?.textContent).toBe('Du hast gepasst')
    expect(passed.container.querySelector('.ex-text')?.textContent).toBe(pass.text)
    expect(passed.container.querySelector('.ex-score')).toBeNull()
    cleanup()

    const result = validateMove(
      createEmptyBoard(),
      { placements: [place(7, 7, 'H'), place(7, 8, 'I')] },
      dictionary('HI'),
    )
    if (!result.ok) throw new Error('HI sollte gelten')
    const play = explainTurn({
      type: 'play',
      player: 'computer',
      move: { placements: [place(7, 7, 'H'), place(7, 8, 'I')] },
      score: scoreMove(result.words),
    })
    const played = render(<TurnCard explanation={play} />)
    expect(played.container.querySelector('.ex-title')?.textContent).toBe('Der Computer hat HI gelegt')
    expect(played.container.querySelector('.ex-sentence')?.textContent).toBe(play.score?.words[0]?.sentence)
    expect(played.container.querySelector('.ex-chips')?.getAttribute('aria-hidden')).toBe('true')
  })
})
