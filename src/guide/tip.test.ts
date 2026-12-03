import { describe, expect, it } from 'vitest'
import type { Cell, FormedWord, GeneratedMove, WordCell } from '../engine/types.ts'
import { createPlacement, placeTile, toMove } from '../ui/placement.ts'
import { noMoveTip, placeTip, tipView } from './tip.ts'

function cell(row: number, col: number, letter: string, isNew = true): WordCell {
  return { row, col, letter, blank: false, isNew }
}

function word(text: string, direction: FormedWord['direction'], cells: WordCell[]): FormedWord {
  return { text, direction, cells }
}

function move(input: {
  placements: GeneratedMove['move']['placements']
  words: FormedWord[]
  score: number
}): GeneratedMove {
  return { move: { placements: input.placements }, words: input.words, score: input.score }
}

function key(cell: Cell): string {
  return `${cell.row},${cell.col}`
}

function keys(cells: readonly Cell[]): string[] {
  return cells.map(key).sort()
}

describe('tipView', () => {
  const across = move({
    score: 14,
    placements: [
      { row: 7, col: 7, letter: 'H', blank: false },
      { row: 7, col: 8, letter: 'A', blank: false },
      { row: 7, col: 9, letter: 'U', blank: false },
      { row: 7, col: 10, letter: 'S', blank: false },
    ],
    words: [
      word('HAUS', 'across', [
        cell(7, 7, 'H'),
        cell(7, 8, 'A'),
        cell(7, 9, 'U'),
        cell(7, 10, 'S'),
      ]),
      word('AM', 'down', [cell(7, 8, 'A'), cell(8, 8, 'M', false)]),
    ],
  })

  const down = move({
    score: 8,
    placements: [
      { row: 13, col: 14, letter: 'R', blank: false },
      { row: 14, col: 14, letter: 'E', blank: false },
    ],
    words: [word('RE', 'down', [cell(13, 14, 'R'), cell(14, 14, 'E')])],
  })

  const corner = move({
    score: 4,
    placements: [
      { row: 0, col: 0, letter: 'E', blank: false },
      { row: 0, col: 1, letter: 'I', blank: false },
    ],
    words: [word('EI', 'across', [cell(0, 0, 'E'), cell(0, 1, 'I')])],
  })

  it('zeigt waagerecht erst die Gegend, nicht die Felder', () => {
    const view = tipView(across, 1, ['H', 'A', 'U', 'S'])
    expect(view.stage).toBe(1)
    expect(view.title).toBe('Wo')
    expect(view.text).toBe(
      'Schau dir die Gegend um I8 an. Dort passt ein Wort waagerecht. Du brauchst 4 Steine.',
    )
    expect(view.text).not.toContain('HAUS')
    const area = keys(view.cells)
    expect(area).toContain('6,6')
    expect(area).toContain('8,11')
    expect(area).not.toContain('5,7')
    expect(area).not.toContain('7,12')
    expect(area).toHaveLength(3 * 6)
    expect(keys(across.move.placements)).not.toEqual(area)
  })

  it('zeigt senkrecht die Gegend und begrenzt sie am Brettrand', () => {
    const view = tipView(down, 1, ['R', 'E'])
    expect(view.text).toBe(
      'Schau dir die Gegend um O14 an. Dort passt ein Wort senkrecht. Du brauchst 2 Steine.',
    )
    expect(keys(view.cells)).toEqual(keys([
      { row: 12, col: 13 },
      { row: 12, col: 14 },
      { row: 13, col: 13 },
      { row: 13, col: 14 },
      { row: 14, col: 13 },
      { row: 14, col: 14 },
    ]))
    for (const item of view.cells) {
      expect(item.row).toBeGreaterThanOrEqual(0)
      expect(item.row).toBeLessThanOrEqual(14)
      expect(item.col).toBeGreaterThanOrEqual(0)
      expect(item.col).toBeLessThanOrEqual(14)
    }
  })

  it('begrenzt das Rechteck auch an der Ecke', () => {
    const view = tipView(corner, 1, ['E', 'I'])
    expect(view.text).toContain('Gegend um A1')
    expect(view.text).toContain('waagerecht')
    expect(keys(view.cells)).toEqual(keys([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 1, col: 0 },
      { row: 1, col: 1 },
      { row: 1, col: 2 },
    ]))
  })

  it('nennt auf Stufe 2 die Steine sortiert und verrät die Reihenfolge nicht', () => {
    const view = tipView(across, 2, ['S', 'H', 'U', 'A', 'E'])
    expect(view.title).toBe('Womit')
    expect(view.text).toContain('Von der Bank nimmst du A, H, S und U.')
    expect(view.text).not.toContain('HAUS')
    expect(view.text).not.toContain('H, A, U, S')
    expect(view.text).toContain('schon auf dem Brett')
    expect(view.text).not.toContain('M')
    expect(keys(view.cells)).toEqual(keys(tipView(across, 1, ['S', 'H', 'U', 'A']).cells))
  })

  it('nennt den Joker auf Stufe 2 ohne seinen Buchstaben', () => {
    const blank = move({
      score: 1,
      placements: [
        { row: 7, col: 7, letter: 'Z', blank: true },
        { row: 7, col: 8, letter: 'U', blank: false },
      ],
      words: [
        word('ZU', 'across', [
          { row: 7, col: 7, letter: 'Z', blank: true, isNew: true },
          cell(7, 8, 'U'),
        ]),
      ],
    })
    const view = tipView(blank, 2, ['U', '?'])
    expect(view.text).toContain('Joker (?)')
    expect(view.text).toContain('U')
    expect(view.text).not.toContain('Z')
    expect(view.text).not.toContain('schon auf dem Brett')
  })

  it('zeigt auf Stufe 3 Wort, Start, Richtung, Punkte, Querwort und den Joker', () => {
    const full = tipView(across, 3, ['H', 'A', 'U', 'S'])
    expect(full.title).toBe('Der ganze Zug')
    expect(full.text).toBe(
      'Lege HAUS ab H8 waagerecht. Das gibt 14 Punkte. Quer entsteht AM.',
    )
    expect(keys(full.cells)).toEqual(keys(across.move.placements))

    const blank = move({
      score: 1,
      placements: [{ row: 4, col: 4, letter: 'Ö', blank: true }],
      words: [
        word('ÖL', 'down', [
          { row: 4, col: 4, letter: 'Ö', blank: true, isNew: true },
          cell(5, 4, 'L', false),
        ]),
      ],
    })
    const view = tipView(blank, 3, ['?'])
    expect(view.text).toContain('Lege ÖL ab E5 senkrecht.')
    expect(view.text).toContain('Das gibt 1 Punkt.')
    expect(view.text).toContain('Der Joker steht für Ö.')
    expect(keys(view.cells)).toEqual(['4,4'])
  })
})

describe('noMoveTip', () => {
  it('empfiehlt Tauschen, solange der Beutel groß genug ist', () => {
    const tip = noMoveTip(7)
    expect(tip.title).toBe('Damit geht kein Wort')
    expect(tip.text).toContain('Mit diesen Steinen geht kein Wort.')
    expect(tip.text).toContain('Tausche')
    expect(tip.text).not.toContain('Passe')
  })

  it('empfiehlt Passen, wenn Tauschen nicht mehr geht', () => {
    const tip = noMoveTip(6)
    expect(tip.text).toContain('Mit diesen Steinen geht kein Wort.')
    expect(tip.text).toContain('Passe')
    expect(tip.text).not.toContain('Tausche')
  })
})

describe('placeTip', () => {
  const haus = move({
    score: 10,
    placements: [
      { row: 7, col: 6, letter: 'H', blank: false },
      { row: 7, col: 7, letter: 'A', blank: false },
      { row: 7, col: 8, letter: 'U', blank: false },
      { row: 7, col: 9, letter: 'S', blank: false },
    ],
    words: [word('HAUS', 'across', [cell(7, 6, 'H'), cell(7, 7, 'A'), cell(7, 8, 'U'), cell(7, 9, 'S')])],
  })

  it('legt die Steine und lässt die Platzierungen gleich dem Tipp-Zug', () => {
    const placed = placeTip(createPlacement(['E', 'S', 'A', 'H', 'U', 'N']), haus)
    expect(placed).not.toBeNull()
    expect(toMove(placed!).placements).toEqual(haus.move.placements)
  })

  it('legt einen Joker auf den genannten Buchstaben', () => {
    const blank = move({
      score: 2,
      placements: [
        { row: 3, col: 3, letter: 'Z', blank: true },
        { row: 3, col: 4, letter: 'U', blank: false },
      ],
      words: [word('ZU', 'across', [cell(3, 3, 'Z'), cell(3, 4, 'U')])],
    })
    const placed = placeTip(createPlacement(['U', '?', 'E']), blank)
    expect(placed).not.toBeNull()
    expect(toMove(placed!).placements).toEqual(blank.move.placements)
  })

  it('gibt null zurück, wenn ein Stein oder der Joker fehlt', () => {
    expect(placeTip(createPlacement(['H', 'A', 'U']), haus)).toBeNull()
    const needsBlank = move({
      score: 1,
      placements: [{ row: 1, col: 1, letter: 'Q', blank: true }],
      words: [word('QI', 'across', [cell(1, 1, 'Q'), cell(1, 2, 'I', false)])],
    })
    expect(placeTip(createPlacement(['Q', 'I']), needsBlank)).toBeNull()
  })

  it('legt keine Sense, auch wenn sie auf der Bank liegt', () => {
    const placed = placeTip(createPlacement(['!', 'S', 'A', '!', 'H', 'U']), haus)
    expect(placed).not.toBeNull()
    expect(toMove(placed!).placements).toEqual(haus.move.placements)
    const scythes = placed!.slots.filter((slot) => slot.tile === '!')
    expect(scythes).toHaveLength(2)
    for (const scythe of scythes) {
      expect(placed!.pending.some((tile) => tile.slotId === scythe.id)).toBe(false)
    }

    const illegal = move({
      score: 0,
      placements: [{ row: 7, col: 7, letter: '!', blank: false }],
      words: [word('!', 'across', [cell(7, 7, '!')])],
    })
    expect(placeTip(createPlacement(['!']), illegal)).toBeNull()
  })

  it('holt schon gelegte Steine zurück und verändert die bisherige Placement nicht', () => {
    const original = placeTile(createPlacement(['H', 'A', 'U', 'S']), 0, { row: 0, col: 0 })
    const placed = placeTip(original, haus)
    expect(toMove(placed!).placements).toEqual(haus.move.placements)
    expect(original.pending).toEqual([
      { slotId: 0, row: 0, col: 0, letter: 'H', blank: false },
    ])
  })
})
