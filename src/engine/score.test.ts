import { describe, expect, it } from 'vitest'
import { cellIndex, createEmptyBoard } from './board.ts'
import { scoreMove } from './score.ts'
import type { Board, Dictionary, FormedWord, Placement } from './types.ts'
import { validateMove } from './validate.ts'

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

function formed(board: Board, placements: Placement[], ...known: string[]): FormedWord[] {
  const result = validateMove(board, { placements }, dictionary(...known))
  if (!result.ok) throw new Error(`Zug abgelehnt: ${JSON.stringify(result.reason)}`)
  return result.words
}

/** Nur für Fälle, die validateMove nicht erzeugen kann. */
function synthetic(text: string, newCount: number, row: number): FormedWord {
  return {
    text,
    direction: 'across',
    cells: [...text].map((letter, index) => ({
      row,
      col: index,
      letter,
      blank: false,
      isNew: index < newCount,
    })),
  }
}

describe('scoreMove', () => {
  it('wertet den ersten Zug über die Mitte (DW)', () => {
    // H auf (7,7) DW: Wert 2, Buchstabenfaktor 1, Punkte 2, Wortfaktor 2
    // I auf (7,8): Wert 1, Punkte 1
    // letterSum 3 × 2 = 6, kein Bingo
    const words = formed(createEmptyBoard(), [place(7, 7, 'H'), place(7, 8, 'I')], 'HI')
    expect(scoreMove(words)).toEqual({
      bingoBonus: 0,
      total: 6,
      words: [
        {
          text: 'HI',
          direction: 'across',
          letterSum: 3,
          wordMultiplier: 2,
          total: 6,
          cells: [
            {
              row: 7,
              col: 7,
              letter: 'H',
              blank: false,
              isNew: true,
              value: 2,
              premium: 'DW',
              points: 2,
            },
            {
              row: 7,
              col: 8,
              letter: 'I',
              blank: false,
              isNew: true,
              value: 1,
              premium: null,
              points: 1,
            },
          ],
        },
      ],
    })
  })

  it('wertet ein Wort auf DL und eines auf TL', () => {
    // DL und TL liegen auf keinem gemeinsamen Strich. Zwei Züge:
    // H neu auf (7,3) DL: 2 × 2 = 4, vorhandenes E = 1, Summe 5, Wortfaktor 1
    const onDouble = formed(boardWith([[7, 4, 'E']]), [place(7, 3, 'H')], 'HE')
    expect(scoreMove(onDouble).total).toBe(5)
    expect(scoreMove(onDouble).words[0]).toMatchObject({
      letterSum: 5,
      wordMultiplier: 1,
      total: 5,
      cells: [
        { letter: 'H', isNew: true, value: 2, premium: 'DL', points: 4 },
        { letter: 'E', isNew: false, value: 1, premium: null, points: 1 },
      ],
    })

    // H neu auf (1,5) TL: 2 × 3 = 6, vorhandenes E = 1, Summe 7, Wortfaktor 1
    const onTriple = formed(boardWith([[1, 6, 'E']]), [place(1, 5, 'H')], 'HE')
    expect(scoreMove(onTriple).total).toBe(7)
    expect(scoreMove(onTriple).words[0]).toMatchObject({
      letterSum: 7,
      wordMultiplier: 1,
      total: 7,
      cells: [
        { letter: 'H', isNew: true, value: 2, premium: 'TL', points: 6 },
        { letter: 'E', isNew: false, value: 1, premium: null, points: 1 },
      ],
    })
  })

  it('wertet ein Wort über ein TW-Feld', () => {
    // E neu (0,6) = 1, N neu auf (0,7) TW = 1, S vorhanden (0,8) = 1
    // letterSum 3 × 3 = 9
    const words = formed(
      boardWith([[0, 8, 'S']]),
      [place(0, 6, 'E'), place(0, 7, 'N')],
      'ENS',
    )
    expect(scoreMove(words)).toMatchObject({
      bingoBonus: 0,
      total: 9,
      words: [{ text: 'ENS', letterSum: 3, wordMultiplier: 3, total: 9 }],
    })
    expect(scoreMove(words).words[0]?.cells[1]).toMatchObject({
      letter: 'N',
      isNew: true,
      premium: 'TW',
      points: 1,
    })
  })

  it('multipliziert zwei DW in einem Wort zu 4', () => {
    // H neu (4,4) DW = 2, fünf vorhandene E = 5, H neu (4,10) DW = 2
    // letterSum 9 × (2 × 2) = 36
    const existing: [number, number, string][] = []
    for (let col = 5; col <= 9; col++) existing.push([4, col, 'E'])
    const words = formed(boardWith(existing), [place(4, 4, 'H'), place(4, 10, 'H')], 'HEEEEEH')
    const score = scoreMove(words)
    expect(score.words).toHaveLength(1)
    expect(score).toMatchObject({ bingoBonus: 0, total: 36 })
    expect(score.words[0]).toMatchObject({ letterSum: 9, wordMultiplier: 4, total: 36 })
    expect(score.words[0]?.cells[0]).toMatchObject({ premium: 'DW', isNew: true, points: 2 })
    expect(score.words[0]?.cells[6]).toMatchObject({ premium: 'DW', isNew: true, points: 2 })
  })

  it('multipliziert zwei TW in einem Wort zu 9', () => {
    // Zwei neue E auf (7,0) und (7,14), beide TW. Dreizehn vorhandene E dazwischen,
    // darunter die Mitte (7,7) DW: die zählt nicht noch einmal.
    // letterSum 15 × (3 × 3) = 135. Addition der Faktoren ergäbe 6, mit der alten Mitte 18.
    const existing: [number, number, string][] = []
    for (let col = 1; col <= 13; col++) existing.push([7, col, 'E'])
    const words = formed(
      boardWith(existing),
      [place(7, 0, 'E'), place(7, 14, 'E')],
      'E'.repeat(15),
    )
    const score = scoreMove(words)
    expect(score).toMatchObject({ bingoBonus: 0, total: 135 })
    expect(score.words[0]).toMatchObject({ letterSum: 15, wordMultiplier: 9, total: 135 })
    expect(score.words[0]?.cells[0]).toMatchObject({ col: 0, premium: 'TW', isNew: true })
    expect(score.words[0]?.cells[7]).toMatchObject({
      col: 7,
      premium: null,
      isNew: false,
      points: 1,
    })
    expect(score.words[0]?.cells[14]).toMatchObject({ col: 14, premium: 'TW', isNew: true })
  })

  it('lässt die Prämie eines vorhandenen Steins aus', () => {
    // E liegt schon auf der Mitte (DW). N daneben: 1 + 1 = 2, Wortfaktor bleibt 1 (nicht 2).
    const throughCenter = formed(boardWith([[7, 7, 'E']]), [place(7, 8, 'N')], 'EN')
    expect(scoreMove(throughCenter)).toMatchObject({
      total: 2,
      words: [
        {
          letterSum: 2,
          wordMultiplier: 1,
          total: 2,
          cells: [
            { letter: 'E', isNew: false, value: 1, premium: null, points: 1 },
            { letter: 'N', isNew: true, value: 1, premium: null, points: 1 },
          ],
        },
      ],
    })

    // H liegt schon auf (7,3) DL. Punkte 2, nicht 4. Dazu neues E = 1, Summe 3.
    const throughDouble = formed(boardWith([[7, 3, 'H']]), [place(7, 4, 'E')], 'HE')
    expect(scoreMove(throughDouble)).toMatchObject({
      total: 3,
      words: [
        {
          letterSum: 3,
          wordMultiplier: 1,
          total: 3,
          cells: [
            { letter: 'H', isNew: false, value: 2, premium: null, points: 2 },
            { letter: 'E', isNew: true, value: 1, premium: null, points: 1 },
          ],
        },
      ],
    })
  })

  it('zählt Hauptwort und zwei Querwörter', () => {
    // Hauptwort ESI auf Zeile 7, Spalten 8–10, alles ohne Prämie: 1+1+1 = 3
    // BEN abwärts Spalte 8: B=3 (vorhanden, DL gilt nicht), E=1, N=1, Summe 5
    // HIN abwärts Spalte 10: H=2, I=1, N=1, Summe 4
    // Gesamt 3 + 5 + 4 = 12
    const words = formed(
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
    expect(words.map((word) => word.text)).toEqual(['ESI', 'BEN', 'HIN'])
    const score = scoreMove(words)
    expect(score.bingoBonus).toBe(0)
    expect(score.total).toBe(12)
    expect(score.words.map((word) => word.total)).toEqual([3, 5, 4])
    expect(score.words[1]?.cells[0]).toMatchObject({
      letter: 'B',
      isNew: false,
      premium: null,
      points: 3,
    })
  })

  it('gibt die Wortprämie eines neuen Steins an Hauptwort und Querwort', () => {
    // E neu auf der Mitte (DW), N daneben. Darüber B, darunter N.
    // EN: (1 + 1) × 2 = 4
    // BEN: (3 + 1 + 1) × 2 = 10
    // Gesamt 14. Die Mitte zählt in beiden Wörtern.
    const words = formed(
      boardWith([
        [6, 7, 'B'],
        [8, 7, 'N'],
      ]),
      [place(7, 7, 'E'), place(7, 8, 'N')],
      'EN',
      'BEN',
    )
    expect(words.map((word) => word.text)).toEqual(['EN', 'BEN'])
    const score = scoreMove(words)
    expect(score).toMatchObject({ bingoBonus: 0, total: 14 })
    expect(score.words.map((word) => word.wordMultiplier)).toEqual([2, 2])
    expect(score.words.map((word) => word.total)).toEqual([4, 10])
  })

  it('zählt ein Blanko auf DW als 0 und lässt den Wortfaktor gelten', () => {
    // Blanko als E auf (7,7) DW: Wert 0, Punkte 0, Wortfaktor trotzdem 2
    // N auf (7,8): Wert 1
    // letterSum 1 × 2 = 2. Mit Buchstabenwert des E wären es 4, ohne Wortfaktor 1.
    const words = formed(
      createEmptyBoard(),
      [place(7, 7, 'E', true), place(7, 8, 'N')],
      'EN',
    )
    expect(scoreMove(words)).toEqual({
      bingoBonus: 0,
      total: 2,
      words: [
        {
          text: 'EN',
          direction: 'across',
          letterSum: 1,
          wordMultiplier: 2,
          total: 2,
          cells: [
            {
              row: 7,
              col: 7,
              letter: 'E',
              blank: true,
              isNew: true,
              value: 0,
              premium: 'DW',
              points: 0,
            },
            {
              row: 7,
              col: 8,
              letter: 'N',
              blank: false,
              isNew: true,
              value: 1,
              premium: null,
              points: 1,
            },
          ],
        },
      ],
    })
  })

  it('gibt 50 dazu, wenn das Hauptwort genau sieben neue Steine hat', () => {
    // TESTEND auf Zeile 7, Spalten 4–10. Alle Buchstaben Wert 1, Mitte DW.
    // Hauptwort 7 × 2 = 14
    // BEN durch das E: 3+1+1 = 5. INS durch das N: 1+1+1 = 3.
    // isNew über alle Wörter gezählt wäre 7+1+1 = 9, der Bonus bliebe dann aus.
    // Gezählt wird nur words[0]: 14 + 5 + 3 + 50 = 72
    const bingo = formed(
      boardWith([
        [6, 5, 'B'],
        [8, 5, 'N'],
        [6, 9, 'I'],
        [8, 9, 'S'],
      ]),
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
      'BEN',
      'INS',
    )
    expect(bingo[0]?.cells.filter((cell) => cell.isNew)).toHaveLength(7)
    expect(bingo[1]?.cells.filter((cell) => cell.isNew)).toHaveLength(1)
    expect(bingo[2]?.cells.filter((cell) => cell.isNew)).toHaveLength(1)
    const score = scoreMove(bingo)
    expect(score.words.map((word) => word.total)).toEqual([14, 5, 3])
    expect(score.bingoBonus).toBe(50)
    expect(score.total).toBe(72)

    // Acht neue Steine: E auf (7,3) DL = 2, sechs weitere E = 6, E auf der Mitte = 1.
    // letterSum 9 × 2 = 18, kein Bonus (nicht genau sieben).
    const eight = formed(
      createEmptyBoard(),
      [3, 4, 5, 6, 7, 8, 9, 10].map((col) => place(7, col, 'E')),
      'E'.repeat(8),
    )
    expect(eight[0]?.cells.filter((cell) => cell.isNew)).toHaveLength(8)
    expect(scoreMove(eight)).toMatchObject({
      bingoBonus: 0,
      total: 18,
      words: [{ letterSum: 9, wordMultiplier: 2, total: 18 }],
    })

    // Sieben neue E und ein vorhandenes E auf (7,10). Wortlänge 8, neue Steine 7.
    // Fünf einfache neue E = 5, Mitte = 1, vorhandenes E = 1, E auf (7,11) DL = 2.
    // letterSum 9 × 2 = 18, plus 50 = 68.
    const longer = formed(
      boardWith([[7, 10, 'E']]),
      [4, 5, 6, 7, 8, 9, 11].map((col) => place(7, col, 'E')),
      'E'.repeat(8),
    )
    expect(longer[0]?.cells).toHaveLength(8)
    expect(longer[0]?.cells.filter((cell) => cell.isNew)).toHaveLength(7)
    expect(scoreMove(longer)).toMatchObject({ bingoBonus: 50, total: 68 })
  })

  it('gibt den Bonus nur, wenn die sieben neuen Steine in words[0] liegen', () => {
    // validateMove legt jeden neuen Stein ins Hauptwort. Dieser Fall ist deshalb von Hand gebaut:
    // dieselben Wörter, nur die Reihenfolge entscheidet über die 50.
    const main = synthetic('EN', 2, 3)
    const seven = synthetic('TESTING', 7, 4)
    const absent = scoreMove([main, seven])
    const present = scoreMove([seven, main])
    expect(absent.bingoBonus).toBe(0)
    expect(present.bingoBonus).toBe(50)
    expect(present.total - absent.total).toBe(50)

    // Zwei Wörter mit je sieben neuen Steinen: der Bonus kommt einmal, nicht zweimal.
    expect(scoreMove([synthetic('TESTING', 7, 3), synthetic('TESTING', 7, 5)]).bingoBonus).toBe(50)
  })

  it('ergibt bei einer leeren Liste total 0', () => {
    expect(scoreMove([])).toEqual({ words: [], bingoBonus: 0, total: 0 })
  })
})
