import { describe, expect, it } from 'vitest'
import { MEDIUM_SCYTHE_MIN, chooseAction } from './ai.ts'
import { SCYTHE } from './types.ts'
import type { GeneratedMove, ScytheTarget } from './types.ts'

function move(score: number): GeneratedMove {
  return {
    move: { placements: [{ row: 7, col: 7, letter: 'A', blank: false }] },
    words: [],
    score,
  }
}

function target(targetIndex: number, penalty: number): ScytheTarget {
  return { targetIndex, word: 'WORT', cells: [], removed: [], kept: [], penalty }
}

const rack = ['A', 'B', SCYTHE]

describe('chooseAction mit Sense', () => {
  it('senst auf Leicht nie', () => {
    const action = chooseAction([move(5)], rack, 50, 'easy', () => 0, [target(3, 80)])
    expect(action.type).toBe('play')
  })

  it('senst auf Mittel nur ab der Schwelle und nur in der Hälfte der Fälle', () => {
    const big = [target(1, MEDIUM_SCYTHE_MIN - 1), target(4, MEDIUM_SCYTHE_MIN)]
    expect(chooseAction([move(5)], rack, 50, 'medium', () => 0.49, big)).toEqual({
      type: 'scythe',
      targetIndex: 4,
    })
    expect(chooseAction([move(5)], rack, 50, 'medium', () => 0.5, big).type).toBe('play')
    const small = [target(1, MEDIUM_SCYTHE_MIN - 1)]
    expect(chooseAction([move(5)], rack, 50, 'medium', () => 0, small).type).toBe('play')
  })

  it('senst auf Schwer, wenn das teuerste Ziel mehr kostet als der beste eigene Zug bringt', () => {
    const targets = [target(2, 20), target(6, 31)]
    expect(chooseAction([move(30), move(12)], rack, 50, 'hard', undefined, targets)).toEqual({
      type: 'scythe',
      targetIndex: 6,
    })
    expect(chooseAction([move(31)], rack, 50, 'hard', undefined, targets).type).toBe('play')
    expect(chooseAction([], rack, 50, 'hard', undefined, [target(2, 1)])).toEqual({
      type: 'scythe',
      targetIndex: 2,
    })
  })

  it('ändert ohne Ziele nichts und tauscht keine Sense', () => {
    expect(chooseAction([move(9)], rack, 50, 'hard', undefined, []).type).toBe('play')
    expect(chooseAction([], rack, 50, 'hard')).toEqual({ type: 'exchange', tiles: ['A', 'B'] })
    expect(chooseAction([], [SCYTHE], 50, 'hard')).toEqual({ type: 'pass' })
  })
})
