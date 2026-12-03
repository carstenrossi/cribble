import { describe, expect, it } from 'vitest'
import { cellIndex, createEmptyBoard } from '../engine/board.ts'
import { scoreMove } from '../engine/score.ts'
import { MAX_SCORELESS_TURNS, MIN_BAG_FOR_EXCHANGE } from '../engine/types.ts'
import type {
  Board,
  Cell,
  Dictionary,
  FormedWord,
  GameState,
  Placement,
  RejectionReason,
  ScoreBreakdown,
  ScytheOptions,
  ScytheTarget,
  WordCell,
} from '../engine/types.ts'
import { validateMove } from '../engine/validate.ts'
import {
  cellName,
  explainRejection,
  explainResult,
  explainScore,
  explainScythePlan,
  explainTurn,
} from './explain.ts'
import type { ScoreExplanation } from './explain.ts'

const NOTE =
  'Steine, die schon lagen, zählen einfach; ihre Prämienfelder gelten nicht noch einmal.'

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

function scored(board: Board, placements: Placement[], ...known: string[]): ScoreBreakdown {
  const result = validateMove(board, { placements }, dictionary(...known))
  if (!result.ok) throw new Error(`Zug abgelehnt: ${JSON.stringify(result.reason)}`)
  return scoreMove(result.words)
}

function wordCell(row: number, col: number, letter: string): WordCell {
  return { row, col, letter, blank: false, isNew: true }
}

function formedWord(
  text: string,
  direction: FormedWord['direction'],
  cells: readonly WordCell[],
): FormedWord {
  return { text, direction, cells: [...cells] }
}

function game(result: GameState['result'], humanScore: number, computerScore: number): GameState {
  return {
    board: createEmptyBoard(),
    bag: [],
    players: {
      human: { rack: [], score: humanScore },
      computer: { rack: [], score: computerScore },
    },
    turn: 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: 'easy',
    result,
  }
}

function noteCount(explanation: ScoreExplanation): number {
  return explanation.words.filter((word) => word.sentence.includes(NOTE)).length
}

describe('cellName', () => {
  it('benennt Spalten A–O und Zeilen 1–15', () => {
    expect(cellName({ row: 0, col: 0 })).toBe('A1')
    expect(cellName({ row: 7, col: 7 })).toBe('H8')
    expect(cellName({ row: 14, col: 14 })).toBe('O15')
    expect(cellName({ row: 0, col: 14 })).toBe('O1')
    expect(cellName({ row: 14, col: 0 })).toBe('A15')
    const columns = 'ABCDEFGHIJKLMNO'
    for (let col = 0; col < columns.length; col++) {
      expect(cellName({ row: 0, col })).toBe(`${columns.charAt(col)}1`)
      expect(cellName({ row: 14, col })).toBe(`${columns.charAt(col)}15`)
    }
  })

  it('kennzeichnet Felder außerhalb des Bretts', () => {
    expect(cellName({ row: -1, col: 0 })).toBe('außerhalb (Zeile 0, Spalte 1)')
    expect(cellName({ row: 7, col: 15 })).toBe('außerhalb (Zeile 8, Spalte 16)')
  })
})

describe('explainRejection', () => {
  const haux = formedWord('HAUX', 'across', [
    wordCell(7, 7, 'H'),
    wordCell(7, 8, 'A'),
    wordCell(7, 9, 'U'),
    wordCell(7, 10, 'X'),
  ])
  const cases: { name: string; reason: RejectionReason; cells: Cell[]; contains: string[] }[] = [
    { name: 'NO_TILES', reason: { code: 'NO_TILES' }, cells: [], contains: [] },
    {
      name: 'OCCUPIED',
      reason: { code: 'OCCUPIED', cells: [{ row: 0, col: 0 }, { row: 7, col: 7 }] },
      cells: [{ row: 0, col: 0 }, { row: 7, col: 7 }],
      contains: ['A1', 'H8'],
    },
    { name: 'NOT_IN_LINE', reason: { code: 'NOT_IN_LINE' }, cells: [], contains: [] },
    {
      name: 'GAP',
      reason: { code: 'GAP', cells: [{ row: 2, col: 2 }, { row: 2, col: 4 }] },
      cells: [{ row: 2, col: 2 }, { row: 2, col: 4 }],
      contains: ['C3', 'E3'],
    },
    {
      name: 'FIRST_MOVE_CENTER',
      reason: { code: 'FIRST_MOVE_CENTER' },
      cells: [{ row: 7, col: 7 }],
      contains: ['H8'],
    },
    {
      name: 'SINGLE_TILE_FIRST_MOVE',
      reason: { code: 'SINGLE_TILE_FIRST_MOVE' },
      cells: [],
      contains: [],
    },
    { name: 'NOT_CONNECTED', reason: { code: 'NOT_CONNECTED' }, cells: [], contains: [] },
    {
      name: 'INVALID_WORD',
      reason: { code: 'INVALID_WORD', words: [haux] },
      cells: [
        { row: 7, col: 7 },
        { row: 7, col: 8 },
        { row: 7, col: 9 },
        { row: 7, col: 10 },
      ],
      contains: ['HAUX', 'H8', 'I8', 'J8', 'K8', 'quer'],
    },
    { name: 'TILES_NOT_IN_RACK', reason: { code: 'TILES_NOT_IN_RACK' }, cells: [], contains: [] },
    { name: 'BAG_TOO_SMALL', reason: { code: 'BAG_TOO_SMALL' }, cells: [], contains: [] },
    { name: 'GAME_OVER', reason: { code: 'GAME_OVER' }, cells: [], contains: [] },
    {
      name: 'NO_SCYTHE',
      reason: { code: 'NO_SCYTHE' },
      cells: [],
      contains: ['auf deiner Bank'],
    },
    {
      name: 'SCYTHE_TARGET_INVALID',
      reason: { code: 'SCYTHE_TARGET_INVALID' },
      cells: [],
      contains: ['nicht sensen'],
    },
  ]

  it('deckt jeden Ablehnungscode ab', () => {
    expect(cases.map((entry) => entry.reason.code)).toEqual([
      'NO_TILES',
      'OCCUPIED',
      'NOT_IN_LINE',
      'GAP',
      'FIRST_MOVE_CENTER',
      'SINGLE_TILE_FIRST_MOVE',
      'NOT_CONNECTED',
      'INVALID_WORD',
      'TILES_NOT_IN_RACK',
      'BAG_TOO_SMALL',
      'GAME_OVER',
      'NO_SCYTHE',
      'SCYTHE_TARGET_INVALID',
    ])
  })

  it.each(cases)('$name hat Titel, Text, Tipp und die passenden Felder', ({ reason, cells, contains }) => {
    const explanation = explainRejection(reason)
    expect(explanation.title.trim().length).toBeGreaterThan(0)
    expect(explanation.text.trim().length).toBeGreaterThan(0)
    expect(explanation.tip.trim().length).toBeGreaterThan(0)
    expect(explanation.cells).toEqual(cells)
    for (const part of contains) expect(explanation.text).toContain(part)
  })

  it('nennt ein unbekanntes Wort und seine Felder', () => {
    expect(explainRejection({ code: 'INVALID_WORD', words: [haux] })).toMatchObject({
      title: 'Wort nicht in der Liste',
      text: '‚HAUX‘ auf H8, I8, J8 und K8 steht nicht in der Wortliste. Jedes Wort, das dabei entsteht, muss drinstehen, auch quer zur Legerichtung; Eigennamen und Abkürzungen fehlen meist.',
    })
  })

  it('unterscheidet mehrere Wörter und ein Querwort', () => {
    const across = formedWord('HAUX', 'across', [wordCell(7, 7, 'H'), wordCell(7, 8, 'A')])
    const down = formedWord('HI', 'down', [wordCell(7, 7, 'H'), wordCell(8, 7, 'I')])
    const explanation = explainRejection({ code: 'INVALID_WORD', words: [across, down] })
    expect(explanation.title).toBe('Wörter nicht in der Liste')
    expect(explanation.text).toBe(
      '‚HAUX‘ und ‚HI‘ auf H8, I8 und H9 stehen nicht in der Wortliste. Mindestens eines dieser Wörter liegt quer zur Legerichtung und muss trotzdem in der Liste stehen; Eigennamen und Abkürzungen fehlen meist.',
    )
    expect(explanation.cells).toEqual([
      { row: 7, col: 7 },
      { row: 7, col: 8 },
      { row: 8, col: 7 },
    ])
  })

  it('nennt ein belegtes Feld beim Namen', () => {
    const explanation = explainRejection({ code: 'OCCUPIED', cells: [{ row: 0, col: 0 }] })
    expect(explanation.text).toBe(
      'A1 nimmt keinen Stein an. Entweder liegt dort schon einer, das Feld ist nicht auf dem Brett, oder du belegst es doppelt.',
    )
    expect(explanation.tip.length).toBeGreaterThan(0)
  })

  it('nennt die Grenze fürs Tauschen', () => {
    expect(explainRejection({ code: 'BAG_TOO_SMALL' }).text).toContain(String(MIN_BAG_FOR_EXCHANGE))
  })
})

describe('explainScore', () => {
  it('erklärt ein einfaches Wort ohne Prämie', () => {
    const score = scored(boardWith([[7, 7, 'E']]), [place(7, 8, 'N')], 'EN')
    const explained = explainScore(score)
    expect(explained.words[0]?.sentence).toBe(`EN: E 1 + N 1 = 2 Punkte. ${NOTE}`)
    expect(explained.bonus).toBeNull()
    expect(explained.summary).toBe('2 Punkte')
    expect(explained.total).toBe(score.total)
    expect(noteCount(explained)).toBe(1)
  })

  it('erklärt eine Buchstabenprämie', () => {
    const score = scored(boardWith([[7, 4, 'E']]), [place(7, 3, 'H')], 'HE')
    const explained = explainScore(score)
    expect(explained.words[0]?.sentence).toBe(`HE: H 2×2 + E 1 = 5 Punkte. ${NOTE}`)
    expect(explained.summary).toBe('5 Punkte')
    expect(explained.total).toBe(5)
    expect(explained.words[0]?.parts.map((part) => part.premium)).toEqual(['DL', null])
  })

  it('erklärt den dreifachen Buchstabenwert', () => {
    const score = scored(boardWith([[1, 6, 'E']]), [place(1, 5, 'H')], 'HE')
    const explained = explainScore(score)
    expect(explained.words[0]?.sentence).toBe(`HE: H 2×3 + E 1 = 7 Punkte. ${NOTE}`)
    expect(explained.total).toBe(score.total)
  })

  it('erklärt den ersten Zug über die Mitte', () => {
    const score = scored(createEmptyBoard(), [place(7, 7, 'H'), place(7, 8, 'I')], 'HI')
    const explained = explainScore(score)
    expect(explained.words[0]?.sentence).toBe(
      'HI: H 2 + I 1 = 3, mal 2 für den doppelten Wortwert = 6 Punkte.',
    )
    expect(explained.bonus).toBeNull()
    expect(explained.summary).toBe('6 Punkte')
    expect(explained.total).toBe(6)
    expect(noteCount(explained)).toBe(0)
    expect(explained.words[0]?.parts).toEqual([
      { letter: 'H', value: 2, points: 2, premium: 'DW', blank: false, isNew: true },
      { letter: 'I', value: 1, points: 1, premium: null, blank: false, isNew: true },
    ])
  })

  it('erklärt Hauptwort und Querwörter und den Hinweis nur einmal', () => {
    const score = scored(
      boardWith([
        [6, 8, 'B'],
        [8, 8, 'N'],
        [6, 10, 'H'],
        [8, 10, 'N'],
      ]),
      [place(7, 8, 'E'), place(7, 9, 'S'), place(7, 10, 'I')],
      'ESI',
      'BEN',
      'HIN',
    )
    const explained = explainScore(score)
    expect(explained.words.map((word) => word.sentence)).toEqual([
      'ESI: E 1 + S 1 + I 1 = 3 Punkte.',
      `BEN: B 3 + E 1 + N 1 = 5 Punkte. ${NOTE}`,
      'HIN: H 2 + I 1 + N 1 = 4 Punkte.',
    ])
    expect(explained.summary).toBe('3 + 5 + 4 = 12 Punkte')
    expect(explained.total).toBe(score.total)
    expect(noteCount(explained)).toBe(1)
  })

  it('erklärt ein Blanko auf dem doppelten Wortwert', () => {
    const score = scored(createEmptyBoard(), [place(7, 7, 'E', true), place(7, 8, 'N')], 'EN')
    const explained = explainScore(score)
    expect(explained.words[0]?.sentence).toBe(
      'EN: E 0 (Blanko) + N 1 = 1, mal 2 für den doppelten Wortwert = 2 Punkte.',
    )
    expect(explained.summary).toBe('2 Punkte')
    expect(explained.total).toBe(score.total)
    expect(explained.words[0]?.parts[0]).toMatchObject({ blank: true, value: 0, premium: 'DW' })
  })

  it('erklärt sieben Steine mit Bonus', () => {
    const score = scored(
      createEmptyBoard(),
      [
        place(7, 4, 'T'),
        place(7, 5, 'E'),
        place(7, 6, 'S'),
        place(7, 7, 'T'),
        place(7, 8, 'E'),
        place(7, 9, 'N'),
        place(7, 10, 'D'),
      ],
      'TESTEND',
    )
    const explained = explainScore(score)
    expect(explained.words[0]?.sentence).toBe(
      'TESTEND: T 1 + E 1 + S 1 + T 1 + E 1 + N 1 + D 1 = 7, mal 2 für den doppelten Wortwert = 14 Punkte.',
    )
    expect(explained.bonus).toBe('Alle sieben Steine auf einmal gelegt: 50 Punkte extra.')
    expect(explained.summary).toBe('14 + 50 = 64 Punkte')
    expect(explained.total).toBe(score.total)
    expect(noteCount(explained)).toBe(0)
  })

  it('benennt mehrere Wortprämien', () => {
    const triple = explainScore(
      scored(boardWith([[0, 8, 'S']]), [place(0, 6, 'E'), place(0, 7, 'N')], 'ENS'),
    )
    expect(triple.words[0]?.sentence).toBe(
      `ENS: E 1 + N 1 + S 1 = 3, mal 3 für den dreifachen Wortwert = 9 Punkte. ${NOTE}`,
    )

    const existing: [number, number, string][] = []
    for (let col = 5; col <= 9; col++) existing.push([4, col, 'E'])
    const doubled = explainScore(
      scored(boardWith(existing), [place(4, 4, 'H'), place(4, 10, 'H')], 'HEEEEEH'),
    )
    expect(doubled.words[0]?.sentence).toBe(
      `HEEEEEH: H 2 + E 1 + E 1 + E 1 + E 1 + E 1 + H 2 = 9, mal 4 für zwei doppelte Wortwerte = 36 Punkte. ${NOTE}`,
    )

    const six = explainScore(
      scored(
        boardWith([1, 2, 3, 4, 5, 6].map((col) => [7, col, 'E'] as [number, number, string])),
        [place(7, 0, 'E'), place(7, 7, 'H')],
        'EEEEEEEH',
      ),
    )
    expect(six.words[0]?.sentence).toBe(
      `EEEEEEEH: E 1 + E 1 + E 1 + E 1 + E 1 + E 1 + E 1 + H 2 = 9, mal 6 für einen doppelten und einen dreifachen Wortwert = 54 Punkte. ${NOTE}`,
    )

    const fullRow: [number, number, string][] = []
    for (let col = 1; col <= 13; col++) fullRow.push([7, col, 'E'])
    const nine = explainScore(
      scored(boardWith(fullRow), [place(7, 0, 'E'), place(7, 14, 'E')], 'E'.repeat(15)),
    )
    const parts = Array.from({ length: 15 }, () => 'E 1').join(' + ')
    expect(nine.words[0]?.sentence).toBe(
      `${'E'.repeat(15)}: ${parts} = 15, mal 9 für zwei dreifache Wortwerte = 135 Punkte. ${NOTE}`,
    )
    expect(nine.total).toBe(135)
    expect(nine.summary).toBe('135 Punkte')
  })

  it('übernimmt Summe und Zusammenfassung aus der Wertung', () => {
    const samples = [
      scored(createEmptyBoard(), [place(7, 7, 'H'), place(7, 8, 'I')], 'HI'),
      scored(boardWith([[7, 4, 'E']]), [place(7, 3, 'H')], 'HE'),
      scored(
        boardWith([
          [6, 8, 'B'],
          [8, 8, 'N'],
          [6, 10, 'H'],
          [8, 10, 'N'],
        ]),
        [place(7, 8, 'E'), place(7, 9, 'S'), place(7, 10, 'I')],
        'ESI',
        'BEN',
        'HIN',
      ),
      scored(createEmptyBoard(), [place(7, 7, 'E', true), place(7, 8, 'N')], 'EN'),
    ]
    for (const score of samples) {
      const explained = explainScore(score)
      expect(explained.total).toBe(score.total)
      const posts = score.words.map((word) => word.total)
      if (score.bingoBonus > 0) posts.push(score.bingoBonus)
      const points = `${score.total} ${score.total === 1 ? 'Punkt' : 'Punkte'}`
      const summary = posts.length <= 1 ? points : `${posts.join(' + ')} = ${points}`
      expect(explained.summary).toBe(summary)
      expect(explained.summary.endsWith(points)).toBe(true)
    }
  })
})

describe('explainTurn', () => {
  const hi = scored(createEmptyBoard(), [place(7, 7, 'H'), place(7, 8, 'I')], 'HI')
  const esi = scored(
    boardWith([
      [6, 8, 'B'],
      [8, 8, 'N'],
      [6, 10, 'H'],
      [8, 10, 'N'],
    ]),
    [place(7, 8, 'E'), place(7, 9, 'S'), place(7, 10, 'I')],
    'ESI',
    'BEN',
    'HIN',
  )

  it('erklärt einen gelegten Zug beider Spieler', () => {
    const human = explainTurn({
      type: 'play',
      player: 'human',
      move: { placements: [place(7, 7, 'H'), place(7, 8, 'I')] },
      score: hi,
    })
    expect(human.title).toBe('Du hast HI gelegt')
    expect(human.text).toBe('Dafür gibt es 6 Punkte.')
    expect(human.score?.total).toBe(hi.total)
    expect(human.cells).toEqual([
      { row: 7, col: 7 },
      { row: 7, col: 8 },
    ])

    const computer = explainTurn({
      type: 'play',
      player: 'computer',
      move: { placements: [place(7, 7, 'H'), place(7, 8, 'I')] },
      score: hi,
    })
    expect(computer.title).toBe('Der Computer hat HI gelegt')
  })

  it('nennt beim Legen die mitgebildeten Wörter', () => {
    const turn = explainTurn({
      type: 'play',
      player: 'human',
      move: {
        placements: [place(7, 8, 'E'), place(7, 9, 'S'), place(7, 10, 'I')],
      },
      score: esi,
    })
    expect(turn.title).toBe('Du hast ESI gelegt und dabei auch BEN und HIN gebildet')
    expect(turn.text).toBe('Dafür gibt es 12 Punkte.')
    expect(turn.cells).toHaveLength(3)
  })

  it('erklärt einen gespeicherten Zug, der nur den Worttext hat', () => {
    const turn = explainTurn({
      type: 'play',
      player: 'computer',
      move: { placements: [place(7, 7, 'K')] },
      score: {
        words: [{ text: 'KERNE' }],
        bingoBonus: 0,
        total: 12,
      } as ScoreBreakdown,
    })
    expect(turn.title).toBe('Der Computer hat KERNE gelegt')
    expect(turn.text).toBe('Dafür gibt es 12 Punkte.')
    expect(turn.score).toBeNull()
    expect(turn.cells).toEqual([{ row: 7, col: 7 }])
  })

  it('erklärt Tauschen in Einzahl und Mehrzahl', () => {
    const one = explainTurn({ type: 'exchange', player: 'human', count: 1 })
    expect(one.title).toBe('Du hast 1 Stein getauscht')
    expect(one.text).toContain('Der Stein geht zurück in den Beutel')
    expect(one.text).toContain('keine Punkte')
    expect(one.score).toBeNull()
    expect(one.cells).toEqual([])

    const many = explainTurn({ type: 'exchange', player: 'computer', count: 3 })
    expect(many.title).toBe('Der Computer hat 3 Steine getauscht')
    expect(many.text).toContain('Die Steine gehen zurück in den Beutel')
    expect(many.score).toBeNull()

    expect(explainTurn({ type: 'exchange', player: 'computer', count: 1 }).title).toBe(
      'Der Computer hat 1 Stein getauscht',
    )
  })

  it('erklärt Passen beider Spieler', () => {
    const human = explainTurn({ type: 'pass', player: 'human' })
    expect(human.title).toBe('Du hast gepasst')
    expect(human.text).toContain('keinen Stein')
    expect(human.text).toContain('keine Punkte')
    expect(human.score).toBeNull()
    expect(human.cells).toEqual([])

    expect(explainTurn({ type: 'pass', player: 'computer' }).title).toBe('Der Computer hat gepasst')
  })

  it('erklärt eine Sense beider Spieler, mit und ohne liegen gebliebene Steine', () => {
    const human = explainTurn({
      type: 'scythe',
      player: 'human',
      targetIndex: 1,
      word: 'HAUS',
      removed: [place(7, 8, 'H'), place(7, 9, 'U'), place(7, 10, 'S')],
      kept: [],
      penalty: 12,
    })
    expect(human.title).toBe('Du hast HAUS gesenst')
    expect(human.text).toBe(
      'H, U und S sind vom Brett gegangen und zurück in den Beutel. Dem Computer werden 12 Punkte für diesen Zug wieder abgezogen.',
    )
    expect(human.score).toBeNull()
    expect(human.cells).toEqual([
      { row: 7, col: 8 },
      { row: 7, col: 9 },
      { row: 7, col: 10 },
    ])

    const one = explainTurn({
      type: 'scythe',
      player: 'human',
      targetIndex: 1,
      word: 'AN',
      removed: [place(4, 4, 'A')],
      kept: [{ row: 4, col: 5 }],
      penalty: 1,
    })
    expect(one.text).toBe(
      'A ist vom Brett gegangen und zurück in den Beutel. 1 Stein bleibt liegen, weil er auch in einem anderen Wort steckt. Dem Computer wird 1 Punkt für diesen Zug wieder abgezogen.',
    )

    const computer = explainTurn({
      type: 'scythe',
      player: 'computer',
      targetIndex: 0,
      word: 'HAUS',
      removed: [place(7, 7, 'H'), place(7, 8, 'U'), place(7, 9, 'S')],
      kept: [
        { row: 8, col: 7 },
        { row: 8, col: 8 },
      ],
      penalty: 12,
    })
    expect(computer.title).toBe('Der Computer hat HAUS gesenst')
    expect(computer.text).toBe(
      'H, U und S sind vom Brett gegangen und zurück in den Beutel. 2 Steine bleiben liegen, weil sie auch in anderen Wörtern stecken. Dir werden 12 Punkte für diesen Zug wieder abgezogen.',
    )
    expect(computer.cells).toEqual([
      { row: 7, col: 7 },
      { row: 7, col: 8 },
      { row: 7, col: 9 },
    ])
  })

  it('sagt bei einem gesensten Legezug, dass die Punkte zurück sind', () => {
    const turn = explainTurn({
      type: 'play',
      player: 'computer',
      scythed: true,
      move: { placements: [place(7, 7, 'H'), place(7, 8, 'I')] },
      score: hi,
    })
    expect(turn.title).toBe('Der Computer hat HI gelegt')
    expect(turn.text).toBe(
      'Dafür gibt es 6 Punkte. Dieser Zug wurde später gesenst. Die Punkte sind wieder abgezogen.',
    )
    expect(turn.score?.total).toBe(hi.total)
  })

  it('zeigt im Sensenmodus das gewählte Ziel, die teuersten Wörter und die Sperrgründe', () => {
    const board = boardWith([
      [7, 7, 'H'],
      [7, 8, 'A'],
      [7, 9, 'U'],
      [6, 8, 'M'],
    ])
    const haus: ScytheTarget = {
      targetIndex: 1,
      word: 'HAUS',
      cells: [
        { row: 7, col: 7 },
        { row: 7, col: 8 },
        { row: 7, col: 9 },
      ],
      removed: [
        { row: 7, col: 7 },
        { row: 7, col: 9 },
      ],
      kept: [{ row: 7, col: 8 }],
      penalty: 12,
    }
    const maus: ScytheTarget = {
      targetIndex: 2,
      word: 'MAUS',
      cells: [{ row: 6, col: 8 }],
      removed: [{ row: 6, col: 8 }],
      kept: [],
      penalty: 20,
    }
    const options: ScytheOptions = {
      targets: [haus, maus],
      blocked: [
        { targetIndex: 3, word: 'ALT', cells: [], why: 'ALREADY_CUT' },
        { targetIndex: 4, word: 'REST', cells: [], why: 'NOTHING_TO_REMOVE' },
        { targetIndex: 5, word: 'BRUCH', cells: [], why: 'BREAKS_BOARD' },
      ],
    }
    const chosen = explainScythePlan(options, haus, board)
    expect(chosen.title).toBe('So schneidet die Sense')
    expect(chosen.paragraphs.join(' ')).toContain('H und U gehen vom Brett')
    expect(chosen.paragraphs.join(' ')).toContain('A bleibt liegen')
    expect(chosen.paragraphs.join(' ')).toContain('12 Punkte')
    expect(chosen.items).toEqual([])

    const list = explainScythePlan(options, null, board)
    expect(list.items[0]).toContain('MAUS')
    expect(list.items[0]).toContain('20 Punkte')
    expect(list.items[1]).toContain('HAUS')
    expect(list.items.join(' ')).toContain('Schon einmal gesenst')
    expect(list.items.join(' ')).toContain('nichts zu holen')
    expect(list.items.join(' ')).toContain('Buchstabenreste')

    const empty = explainScythePlan({ targets: [], blocked: options.blocked }, null, board)
    expect(empty.paragraphs.join(' ')).toContain('kein Wort sensen')
    expect(empty.paragraphs.join(' ')).toContain('trotzdem weg')
  })
})

describe('explainResult', () => {
  it('erklärt das Legen aller Steine', () => {
    const explained = explainResult(
      game(
        { reason: 'OUT', adjustments: { human: 5, computer: -5 }, winner: 'human' },
        30,
        10,
      ),
    )
    expect(explained).toEqual({
      title: 'Du gewinnst',
      text: 'Du hast alle Steine gelegt, und der Beutel ist leer. Die restlichen Steine des Computers sind 5 Punkte wert (dir 5, dem Computer -5). Endstand: Du 30, Computer 10. Du gewinnst.',
    })
  })

  it('erklärt, wenn der Computer auslegt', () => {
    const explained = explainResult(
      game(
        { reason: 'OUT', adjustments: { human: -4, computer: 4 }, winner: 'computer' },
        11,
        20,
      ),
    )
    expect(explained?.title).toBe('Der Computer gewinnt')
    expect(explained?.text).toContain('dir -4')
    expect(explained?.text).toContain('dem Computer 4')
    expect(explained?.text).toContain('Du 11')
    expect(explained?.text).toContain('Computer 20')
  })

  it('erklärt ein Unentschieden', () => {
    expect(
      explainResult(
        game({ reason: 'OUT', adjustments: { human: 0, computer: 0 }, winner: 'draw' }, 15, 15),
      ),
    ).toEqual({
      title: 'Unentschieden',
      text: 'Alle Steine sind gelegt, und der Beutel ist leer. Die restlichen Steine bringen 0 Punkte (dir 0, dem Computer 0). Endstand: Du 15, Computer 15. Es steht unentschieden.',
    })
  })

  it('erklärt das Ende nach Zügen ohne Punkte', () => {
    const explained = explainResult(
      game(
        { reason: 'STALLED', adjustments: { human: -3, computer: -1 }, winner: 'computer' },
        8,
        12,
      ),
    )
    expect(explained).toEqual({
      title: 'Der Computer gewinnt',
      text: `Nach ${MAX_SCORELESS_TURNS} Zügen ohne Punkte hintereinander endet das Spiel. Jedem werden die eigenen restlichen Steine abgezogen (dir -3, dem Computer -1). Endstand: Du 8, Computer 12. Der Computer gewinnt.`,
    })
  })

  it('sagt nichts, solange gespielt wird', () => {
    expect(explainResult(game(null, 0, 0))).toBeNull()
  })

  it('zeigt einen negativen Endstand mit Vorzeichen', () => {
    const explained = explainResult(
      game(
        { reason: 'OUT', adjustments: { human: -4, computer: 4 }, winner: 'computer' },
        -2,
        18,
      ),
    )
    expect(explained?.text).toContain('Du -2')
    expect(explained?.text).toContain('Computer 18')
    expect(explained?.text).toContain('dir -4')
    expect(explained?.text).toContain('dem Computer 4')
  })
})
