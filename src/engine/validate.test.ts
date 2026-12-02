import { describe, expect, it } from 'vitest'
import { cellIndex, createEmptyBoard, getTile } from './board.ts'
import type { Board, Dictionary, FormedWord } from './types.ts'
import { BOARD_SIZE, CENTER } from './types.ts'
import { validateMove } from './validate.ts'

function dictionary(...words: string[]): Dictionary {
  const set = new Set(words)
  return { has: (w) => set.has(w) }
}

/** 15 Textzeilen. `.` ist leer, ein Großbuchstabe ein Stein, ein Kleinbuchstabe ein Blanko. */
function boardFrom(lines: readonly string[]): Board {
  if (lines.length !== BOARD_SIZE) {
    throw new Error(`Brett braucht ${BOARD_SIZE} Zeilen, bekommen ${lines.length}`)
  }
  const board = createEmptyBoard()
  for (let row = 0; row < BOARD_SIZE; row++) {
    const line = lines[row] ?? ''
    if (line.length !== BOARD_SIZE) {
      throw new Error(`Zeile ${row} braucht ${BOARD_SIZE} Zeichen, bekommen ${line.length}`)
    }
    for (let col = 0; col < BOARD_SIZE; col++) {
      const ch = line[col] ?? '.'
      if (ch === '.' || ch === ' ') continue
      const letter = ch.toLocaleUpperCase('de-DE')
      board[cellIndex(row, col)] = { letter, blank: letter !== ch }
    }
  }
  return board
}

function paint(entries: readonly (readonly [number, number, string])[]): string[] {
  const grid = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => '.'),
  )
  for (const [row, col, char] of entries) {
    const line = grid[row]
    if (line === undefined || col < 0 || col >= BOARD_SIZE) {
      throw new Error(`Feld außerhalb: ${row},${col}`)
    }
    line[col] = char
  }
  return grid.map((line) => line.join(''))
}

function at(row: number, col: number, letter: string, blank = false) {
  return { row, col, letter, blank }
}

function acrossWord(
  row: number,
  col: number,
  text: string,
  newCols: readonly number[],
  blankCols: readonly number[] = [],
): FormedWord {
  return {
    text,
    direction: 'across',
    cells: [...text].map((letter, index) => ({
      row,
      col: col + index,
      letter,
      blank: blankCols.includes(col + index),
      isNew: newCols.includes(col + index),
    })),
  }
}

function downWord(
  row: number,
  col: number,
  text: string,
  newRows: readonly number[],
  blankRows: readonly number[] = [],
): FormedWord {
  return {
    text,
    direction: 'down',
    cells: [...text].map((letter, index) => ({
      row: row + index,
      col,
      letter,
      blank: blankRows.includes(row + index),
      isNew: newRows.includes(row + index),
    })),
  }
}

describe('validateMove lehnt ab', () => {
  it('NO_TILES, wenn nichts gelegt wird', () => {
    expect(validateMove(createEmptyBoard(), { placements: [] }, dictionary('HAUS'))).toEqual({
      ok: false,
      reason: { code: 'NO_TILES' },
    })
  })

  it('OCCUPIED, wenn Felder außerhalb liegen', () => {
    expect(
      validateMove(
        createEmptyBoard(),
        { placements: [at(-1, 3, 'A'), at(7, 15, 'B')] },
        dictionary(),
      ),
    ).toEqual({
      ok: false,
      reason: {
        code: 'OCCUPIED',
        cells: [
          { row: -1, col: 3 },
          { row: 7, col: 15 },
        ],
      },
    })
  })

  it('OCCUPIED, wenn Felder schon belegt sind', () => {
    const board = boardFrom(
      paint([
        [4, 4, 'X'],
        [4, 6, 'Y'],
      ]),
    )
    expect(
      validateMove(
        board,
        { placements: [at(4, 4, 'A'), at(4, 5, 'B'), at(4, 6, 'C')] },
        dictionary(),
      ),
    ).toEqual({
      ok: false,
      reason: {
        code: 'OCCUPIED',
        cells: [
          { row: 4, col: 4 },
          { row: 4, col: 6 },
        ],
      },
    })
  })

  it('OCCUPIED, wenn ein Feld doppelt belegt wird', () => {
    expect(
      validateMove(
        createEmptyBoard(),
        { placements: [at(7, 7, 'A'), at(7, 8, 'B'), at(7, 7, 'C')] },
        dictionary(),
      ),
    ).toEqual({
      ok: false,
      reason: { code: 'OCCUPIED', cells: [{ row: 7, col: 7 }] },
    })
  })

  it('NOT_IN_LINE, wenn die Steine keine Linie bilden', () => {
    expect(
      validateMove(createEmptyBoard(), { placements: [at(7, 7, 'A'), at(8, 8, 'B')] }, dictionary()),
    ).toEqual({ ok: false, reason: { code: 'NOT_IN_LINE' } })
  })

  it('GAP nennt nur die leeren Felder zwischen den neuen Steinen', () => {
    const board = boardFrom(paint([[7, 8, 'A']]))
    expect(
      validateMove(board, { placements: [at(7, 6, 'H'), at(7, 10, 'S')] }, dictionary('HAUS')),
    ).toEqual({
      ok: false,
      reason: {
        code: 'GAP',
        cells: [
          { row: 7, col: 7 },
          { row: 7, col: 9 },
        ],
      },
    })
  })

  it('GAP nennt die leeren Felder einer senkrechten Lücke von oben nach unten', () => {
    const board = boardFrom(paint([[8, 4, 'X']]))
    expect(
      validateMove(board, { placements: [at(5, 4, 'A'), at(9, 4, 'B')] }, dictionary()),
    ).toEqual({
      ok: false,
      reason: {
        code: 'GAP',
        cells: [
          { row: 6, col: 4 },
          { row: 7, col: 4 },
        ],
      },
    })
  })

  it('meldet GAP, bevor die Mitte des ersten Zugs geprüft wird', () => {
    expect(
      validateMove(createEmptyBoard(), { placements: [at(7, 5, 'A'), at(7, 8, 'B')] }, dictionary()),
    ).toEqual({
      ok: false,
      reason: {
        code: 'GAP',
        cells: [
          { row: 7, col: 6 },
          { row: 7, col: 7 },
        ],
      },
    })
  })

  it('FIRST_MOVE_CENTER, wenn der erste Zug die Mitte frei lässt', () => {
    expect(
      validateMove(createEmptyBoard(), { placements: [at(0, 0, 'A'), at(1, 0, 'B')] }, dictionary()),
    ).toEqual({ ok: false, reason: { code: 'FIRST_MOVE_CENTER' } })
  })

  it('meldet FIRST_MOVE_CENTER, bevor ein einzelner Stein geprüft wird', () => {
    expect(validateMove(createEmptyBoard(), { placements: [at(0, 0, 'A')] }, dictionary())).toEqual({
      ok: false,
      reason: { code: 'FIRST_MOVE_CENTER' },
    })
  })

  it('SINGLE_TILE_FIRST_MOVE, wenn nur die Mitte belegt wird', () => {
    expect(
      validateMove(createEmptyBoard(), { placements: [at(CENTER, CENTER, 'A')] }, dictionary('A')),
    ).toEqual({ ok: false, reason: { code: 'SINGLE_TILE_FIRST_MOVE' } })
  })

  it('NOT_CONNECTED für einen einzelnen Stein ohne Anschluss', () => {
    const board = boardFrom(paint([[0, 0, 'A']]))
    expect(validateMove(board, { placements: [at(7, 7, 'B')] }, dictionary('B', 'AB'))).toEqual({
      ok: false,
      reason: { code: 'NOT_CONNECTED' },
    })
  })

  it('NOT_CONNECTED, wenn der Stein nur diagonal anliegt', () => {
    const board = boardFrom(paint([[6, 6, 'A']]))
    expect(validateMove(board, { placements: [at(7, 7, 'B')] }, dictionary('AB', 'BA'))).toEqual({
      ok: false,
      reason: { code: 'NOT_CONNECTED' },
    })
  })

  it('meldet NOT_CONNECTED, bevor ein unbekanntes Wort geprüft wird', () => {
    const board = boardFrom(paint([[0, 0, 'X']]))
    expect(
      validateMove(board, { placements: [at(7, 7, 'H'), at(7, 8, 'I')] }, dictionary()),
    ).toEqual({ ok: false, reason: { code: 'NOT_CONNECTED' } })
  })

  it('INVALID_WORD nennt genau die abgelehnten Wörter', () => {
    const board = boardFrom(
      paint([
        [6, 7, 'S'],
        [6, 8, 'E'],
        [6, 9, 'E'],
      ]),
    )
    const move = { placements: [at(7, 9, 'H'), at(7, 8, 'C'), at(7, 7, 'I')] }
    expect(validateMove(board, move, dictionary('SI', 'EH'))).toEqual({
      ok: false,
      reason: {
        code: 'INVALID_WORD',
        words: [
          acrossWord(7, 7, 'ICH', [7, 8, 9]),
          downWord(6, 8, 'EC', [7]),
        ],
      },
    })
  })

  it('INVALID_WORD nennt beim ersten Zug genau das abgelehnte Hauptwort', () => {
    const move = {
      placements: [at(7, 9, 'S'), at(7, 6, 'H'), at(7, 8, 'U'), at(7, 7, 'A')],
    }
    expect(validateMove(createEmptyBoard(), move, dictionary())).toEqual({
      ok: false,
      reason: {
        code: 'INVALID_WORD',
        words: [acrossWord(7, 6, 'HAUS', [6, 7, 8, 9])],
      },
    })
  })
})

describe('validateMove akzeptiert', () => {
  it('den ersten Zug waagerecht durch die Mitte', () => {
    const move = {
      placements: [at(7, 9, 'S'), at(7, 6, 'H'), at(7, 8, 'U'), at(7, 7, 'A')],
    }
    expect(validateMove(createEmptyBoard(), move, dictionary('HAUS'))).toEqual({
      ok: true,
      words: [acrossWord(7, 6, 'HAUS', [6, 7, 8, 9])],
    })
  })

  it('den ersten Zug senkrecht durch die Mitte', () => {
    const move = {
      placements: [at(9, 7, 'S'), at(6, 7, 'H'), at(8, 7, 'U'), at(7, 7, 'A')],
    }
    expect(validateMove(createEmptyBoard(), move, dictionary('HAUS'))).toEqual({
      ok: true,
      words: [downWord(6, 7, 'HAUS', [6, 7, 8, 9])],
    })
  })

  it('verlängert ein Wort nach vorn', () => {
    const board = boardFrom(
      paint([
        [7, 8, 'U'],
        [7, 9, 'S'],
      ]),
    )
    expect(
      validateMove(board, { placements: [at(7, 7, 'A'), at(7, 6, 'H')] }, dictionary('HAUS')),
    ).toEqual({
      ok: true,
      words: [acrossWord(7, 6, 'HAUS', [6, 7])],
    })
  })

  it('verlängert ein Wort nach hinten', () => {
    const board = boardFrom(
      paint([
        [7, 6, 'H'],
        [7, 7, 'A'],
      ]),
    )
    expect(
      validateMove(board, { placements: [at(7, 9, 'S'), at(7, 8, 'U')] }, dictionary('HAUS')),
    ).toEqual({
      ok: true,
      words: [acrossWord(7, 6, 'HAUS', [8, 9])],
    })
  })

  it('legt über vorhandene Steine und verlängert das Hauptwort in beide Richtungen', () => {
    const board = boardFrom(
      paint([
        [7, 6, 'H'],
        [7, 8, 'U'],
        [7, 10, 'E'],
      ]),
    )
    expect(
      validateMove(board, { placements: [at(7, 9, 'S'), at(7, 7, 'A')] }, dictionary('HAUSE')),
    ).toEqual({
      ok: true,
      words: [acrossWord(7, 6, 'HAUSE', [7, 9])],
    })
  })

  it('legt parallel an und ordnet die Querwörter entlang des Hauptworts', () => {
    const board = boardFrom(
      paint([
        [6, 7, 'S'],
        [6, 8, 'E'],
        [6, 9, 'E'],
      ]),
    )
    const move = { placements: [at(7, 9, 'H'), at(7, 8, 'C'), at(7, 7, 'I')] }
    expect(validateMove(board, move, dictionary('ICH', 'SI', 'EC', 'EH'))).toEqual({
      ok: true,
      words: [
        acrossWord(7, 7, 'ICH', [7, 8, 9]),
        downWord(6, 7, 'SI', [7]),
        downWord(6, 8, 'EC', [7]),
        downWord(6, 9, 'EH', [7]),
      ],
    })
  })

  it('bildet mit einem Stein zwei Wörter, across zuerst', () => {
    const board = boardFrom(
      paint([
        [6, 7, 'H'],
        [7, 6, 'T'],
        [7, 8, 'N'],
        [8, 7, 'S'],
        [9, 7, 'E'],
      ]),
    )
    expect(validateMove(board, { placements: [at(7, 7, 'O')] }, dictionary('TON', 'HOSE'))).toEqual({
      ok: true,
      words: [acrossWord(7, 6, 'TON', [7]), downWord(6, 7, 'HOSE', [7])],
    })
  })

  it('legt einen einzelnen Stein nur senkrecht', () => {
    const board = boardFrom(
      paint([
        [6, 7, 'B'],
        [8, 7, 'U'],
        [9, 7, 'M'],
      ]),
    )
    expect(validateMove(board, { placements: [at(7, 7, 'A')] }, dictionary('BAUM'))).toEqual({
      ok: true,
      words: [downWord(6, 7, 'BAUM', [7])],
    })
  })

  it('übernimmt Blankos von vorhandenen und neuen Steinen', () => {
    const board = boardFrom(
      paint([
        [7, 8, 'a'],
        [7, 9, 'U'],
      ]),
    )
    expect(getTile(board, 7, 8)).toEqual({ letter: 'A', blank: true })
    expect(getTile(board, 7, 9)).toEqual({ letter: 'U', blank: false })
    expect(
      validateMove(
        board,
        { placements: [at(7, 7, 'H'), at(7, 10, 'S', true)] },
        dictionary('HAUS'),
      ),
    ).toEqual({
      ok: true,
      words: [acrossWord(7, 7, 'HAUS', [7, 10], [8, 10])],
    })
  })

  it('verändert Brett und Zug nicht', () => {
    const board = boardFrom(paint([[7, 8, 'U'], [7, 9, 'S']]))
    const move = { placements: [at(7, 7, 'A'), at(7, 6, 'H')] }
    const boardBefore = structuredClone(board)
    const moveBefore = structuredClone(move)
    validateMove(board, move, dictionary('HAUS'))
    expect(board).toEqual(boardBefore)
    expect(move).toEqual(moveBefore)
  })
})
