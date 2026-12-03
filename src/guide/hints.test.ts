import { describe, expect, it } from 'vitest'
import { createEmptyBoard } from '../engine/board.ts'
import { MIN_BAG_FOR_EXCHANGE } from '../engine/types.ts'
import type { FormedWord, GameState, RejectionReason, ScytheTarget, Tile } from '../engine/types.ts'
import type { MovePreview } from '../ui/useGame.ts'
import { currentHint } from './hints.ts'
import type { HintContext } from './hints.ts'

function occupiedBoard(): GameState['board'] {
  const board = createEmptyBoard()
  board[7 * 15 + 7] = { letter: 'A', blank: false }
  return board
}

function game(partial: Partial<GameState> = {}): GameState {
  return {
    board: createEmptyBoard(),
    bag: Array.from({ length: 20 }, () => 'E'),
    players: {
      human: { rack: ['H', 'A', 'U', 'S', 'E', 'R', 'N'], score: 10 },
      computer: { rack: ['T', 'I', 'L', 'O', 'D', 'M', 'B'], score: 4 },
    },
    turn: 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: 'easy',
    result: null,
    ...partial,
  }
}

function ctx(partial: Partial<HintContext> = {}): HintContext {
  const state = partial.game ?? game()
  return {
    status: 'ready',
    preview: { kind: 'empty' },
    lastRejection: null,
    thinking: false,
    placedCount: 0,
    scytheMode: 'off',
    scytheOptions: null,
    scytheChosen: null,
    ...partial,
    game: state,
    rack: partial.rack ?? state.players.human.rack,
  }
}

function word(text: string): FormedWord {
  return { text, direction: 'across', cells: [] }
}

function valid(text: string, points: number, more: string[] = []): MovePreview {
  return {
    kind: 'valid',
    words: [text, ...more].map((item) => word(item)),
    score: { words: [], bingoBonus: 0, total: points },
  }
}

function invalid(reason: RejectionReason): MovePreview {
  return { kind: 'invalid', reason }
}

describe('currentHint', () => {
  it('meldet, dass die Wortliste lädt', () => {
    const hint = currentHint(ctx({ status: 'loading', game: game({ result: stalled() }) }))
    expect(hint.title).toBe('Die Wortliste lädt')
    expect(hint.text).toContain('Sobald die Wörter da sind')
  })

  it('meldet, wenn die Wortliste fehlt', () => {
    const hint = currentHint(ctx({ status: 'error' }))
    expect(hint.text).toContain('Erneut versuchen')
  })

  it('erklärt ein Ende durch Auslegen', () => {
    const hint = currentHint(
      ctx({
        game: game({
          result: {
            reason: 'OUT',
            adjustments: { human: 8, computer: -8 },
            winner: 'human',
          },
        }),
        thinking: true,
      }),
    )
    expect(hint.title).toBe('Du hast gewonnen')
    expect(hint.text).toContain('Restwerte')
    expect(hint.text).toContain('du +8')
    expect(hint.text).toContain('Computer -8')
  })

  it('nennt den Computer als Sieger und ein Unentschieden', () => {
    const computer = currentHint(
      ctx({
        game: game({
          result: { reason: 'OUT', adjustments: { human: -4, computer: 4 }, winner: 'computer' },
        }),
      }),
    )
    expect(computer.title).toBe('Der Computer hat gewonnen')
    const draw = currentHint(
      ctx({
        game: game({
          result: { reason: 'OUT', adjustments: { human: 0, computer: 0 }, winner: 'draw' },
        }),
      }),
    )
    expect(draw.title).toBe('Unentschieden')
  })

  it('erklärt ein Ende durch Passen und Tauschen', () => {
    const hint = currentHint(
      ctx({
        game: game({
          result: {
            reason: 'STALLED',
            adjustments: { human: -3, computer: -5 },
            winner: 'human',
          },
        }),
      }),
    )
    expect(hint.title).toBe('Du hast gewonnen')
    expect(hint.text).toContain('übrigen Steine')
    expect(hint.text).toContain('du -3')
    expect(hint.text).toContain('Computer -5')
  })

  it('sagt, dass der Computer überlegt', () => {
    const hint = currentHint(
      ctx({
        thinking: true,
        lastRejection: { code: 'GAP', cells: [{ row: 0, col: 0 }] },
      }),
    )
    expect(hint.title).toBe('Der Computer überlegt')
    expect(hint.text).toContain('sucht einen Zug')
  })

  it('verweist nach einer Ablehnung auf die Erklärung darunter', () => {
    const hint = currentHint(
      ctx({
        lastRejection: { code: 'NOT_CONNECTED' },
        placedCount: 2,
        preview: valid('HAUS', 10),
      }),
    )
    expect(hint.title).toBe('Der Zug gilt nicht')
    expect(hint.text).toContain('unter diesem Hinweis')
  })

  it('bestätigt einen gültigen Zug und nennt die Punkte', () => {
    const hint = currentHint(
      ctx({
        placedCount: 4,
        preview: valid('HAUS', 12, ['AU']),
        game: game({ board: occupiedBoard() }),
      }),
    )
    expect(hint.title).toBe('Das passt')
    expect(hint.text).toContain('HAUS und AU bringt 12 Punkte')
    expect(hint.text).toContain('Bestätige den Zug')
  })

  it('sagt bei einem Punkt die Einzahl', () => {
    const hint = currentHint(ctx({ placedCount: 2, preview: valid('AN', 1) }))
    expect(hint.text).toContain('1 Punkt')
    expect(hint.text).not.toContain('Punkte')
  })

  it('sagt je nach Ablehnungsgrund, was als Nächstes zu tun ist', () => {
    const cases: { reason: RejectionReason; snippet: string }[] = [
      { reason: { code: 'NO_TILES' }, snippet: 'zuerst einen Stein' },
      { reason: { code: 'OCCUPIED', cells: [{ row: 1, col: 1 }] }, snippet: 'schon ein Stein' },
      { reason: { code: 'NOT_IN_LINE' }, snippet: 'einer Zeile' },
      { reason: { code: 'GAP', cells: [{ row: 7, col: 8 }] }, snippet: 'Schließe die Lücke' },
      { reason: { code: 'FIRST_MOVE_CENTER' }, snippet: 'über den Stern' },
      { reason: { code: 'SINGLE_TILE_FIRST_MOVE' }, snippet: 'zweiten Buchstaben' },
      { reason: { code: 'NOT_CONNECTED' }, snippet: 'grenzen' },
      {
        reason: { code: 'INVALID_WORD', words: [word('XYZ')] },
        snippet: 'kein Wort aus der Liste',
      },
      { reason: { code: 'TILES_NOT_IN_RACK' }, snippet: 'nicht auf der Bank' },
      { reason: { code: 'BAG_TOO_SMALL' }, snippet: 'zu wenige Steine' },
      { reason: { code: 'GAME_OVER' }, snippet: 'schon zu Ende' },
    ]
    for (const entry of cases) {
      const hint = currentHint(ctx({ placedCount: 2, preview: invalid(entry.reason) }))
      expect(hint.text).toContain(entry.snippet)
    }
  })

  it('erklärt den ersten Zug auf leerem Brett', () => {
    const hint = currentHint(ctx())
    expect(hint.title).toBe('Dein erster Zug')
    expect(hint.text).toContain('Kurze Wörter')
  })

  it('beschreibt den letzten Computerzug', () => {
    const played = currentHint(
      ctx({
        game: game({
          board: occupiedBoard(),
          history: [
            {
              type: 'play',
              player: 'computer',
              move: { placements: [{ row: 7, col: 7, letter: 'A', blank: false }] },
              score: {
                words: [
                  {
                    text: 'AM',
                    direction: 'across',
                    cells: [],
                    letterSum: 4,
                    wordMultiplier: 1,
                    total: 4,
                  },
                ],
                bingoBonus: 0,
                total: 4,
              },
            },
          ],
        }),
      }),
    )
    expect(played.text).toContain('AM gelegt')
    expect(played.text).toContain('4 Punkte')

    const exchanged = currentHint(
      ctx({
        game: game({
          board: occupiedBoard(),
          history: [{ type: 'exchange', player: 'computer', count: 1 }],
        }),
      }),
    )
    expect(exchanged.text).toContain('1 Stein getauscht')

    const many = currentHint(
      ctx({
        game: game({
          board: occupiedBoard(),
          history: [{ type: 'exchange', player: 'computer', count: 3 }],
        }),
      }),
    )
    expect(many.text).toContain('3 Steine getauscht')

    const passed = currentHint(
      ctx({
        game: game({
          board: occupiedBoard(),
          history: [{ type: 'pass', player: 'computer' }],
        }),
      }),
    )
    expect(passed.title).toBe('Der Computer hat gepasst')
    expect(passed.text).toContain('keinen Zug gemacht')
  })

  it('rät zum Tauschen bei ungünstiger Bank', () => {
    const vowel = hintForRack(['B', 'C', 'D', 'F', 'G', 'H', 'K'], MIN_BAG_FOR_EXCHANGE)
    expect(vowel.title).toBe('Tauschen kann sich lohnen')
    expect(vowel.text).toContain('kein Vokal')

    const consonant = hintForRack(['A', 'E', 'I', 'O', 'U', 'Ä', 'Ö'], MIN_BAG_FOR_EXCHANGE)
    expect(consonant.text).toContain('kein Mitlaut')

    const repeat = hintForRack(['E', 'E', 'E', 'N', 'S', 'T', 'A'], MIN_BAG_FOR_EXCHANGE)
    expect(repeat.text).toContain('dreimal')

    const blanks = hintForRack(['?', '?', 'B', 'C', 'D', 'F', 'G'], MIN_BAG_FOR_EXCHANGE)
    expect(blanks.text).toContain('kein Vokal')
  })

  it('spricht das Endspiel an, wenn kaum noch Steine im Beutel sind', () => {
    const low = currentHint(
      ctx({
        game: game({ board: occupiedBoard(), bag: Array.from({ length: 3 }, () => 'E') }),
      }),
    )
    expect(low.title).toBe('Das Endspiel naht')
    expect(low.text).toContain('Tauschen geht nicht mehr')
    expect(low.text).toContain('3 Steine')

    const one = currentHint(
      ctx({
        game: game({ board: occupiedBoard(), bag: ['E'] }),
      }),
    )
    expect(one.text).toContain('noch 1 Stein')

    const empty = currentHint(ctx({ game: game({ board: occupiedBoard(), bag: [] }) }))
    expect(empty.title).toBe('Der Beutel ist leer')
    expect(empty.text).toContain('Reststeine des anderen')
  })

  it('gibt sonst einen allgemeinen Hinweis', () => {
    const hint = currentHint(ctx({ game: game({ board: occupiedBoard() }) }))
    expect(hint.title).toBe('Dein Zug')
    expect(hint.text).toContain('Prämienfelder')
  })

  it('lässt den Menschen in Ruhe, solange der Computer am Zug ist', () => {
    const hint = currentHint(
      ctx({ game: game({ board: occupiedBoard(), turn: 'computer' }) }),
    )
    expect(hint.title).toBe('Der Computer ist am Zug')
  })

  it('hält die Reihenfolge der Situationen ein', () => {
    const emptyWithHistory = currentHint(
      ctx({
        game: game({
          bag: [],
          history: [{ type: 'pass', player: 'computer' }],
        }),
      }),
    )
    expect(emptyWithHistory.title).toBe('Dein erster Zug')

    const placedGap = currentHint(
      ctx({
        placedCount: 2,
        preview: invalid({ code: 'GAP', cells: [{ row: 7, col: 8 }] }),
      }),
    )
    expect(placedGap.text).toContain('Schließe die Lücke')

    const afterComputer = currentHint(
      ctx({
        rack: ['B', 'C', 'D', 'F', 'G', 'H', 'K'],
        game: game({
          board: occupiedBoard(),
          history: [{ type: 'pass', player: 'computer' }],
          players: {
            human: { rack: ['B', 'C', 'D', 'F', 'G', 'H', 'K'], score: 0 },
            computer: { rack: ['A', 'E'], score: 0 },
          },
        }),
      }),
    )
    expect(afterComputer.title).toBe('Der Computer hat gepasst')

    const awkward = hintForRack(['B', 'C', 'D', 'F', 'G', 'H', 'K'], MIN_BAG_FOR_EXCHANGE)
    expect(awkward.text).toContain('kein Vokal')

    const endgame = hintForRack(['B', 'C', 'D', 'F', 'G', 'H', 'K'], MIN_BAG_FOR_EXCHANGE - 1)
    expect(endgame.text).toContain('Tauschen geht nicht mehr')
  })

  it('erklärt den Sensenmodus, das Bestätigen und fehlende Ziele', () => {
    const choosing = currentHint(
      ctx({
        scytheMode: 'choosing',
        scytheOptions: { targets: [cut('HAUS', 12), cut('MAUS', 4, 1)], blocked: [] },
        game: game({
          board: occupiedBoard(),
          history: [{ type: 'pass', player: 'computer' }],
        }),
      }),
    )
    expect(choosing.title).toBe('Wähle ein Wort')
    expect(choosing.text).toContain('Wähle ein markiertes Wort des Computers')

    const confirming = currentHint(
      ctx({
        scytheMode: 'confirming',
        scytheOptions: { targets: [cut('HAUS', 12)], blocked: [] },
        scytheChosen: cut('HAUS', 12),
        game: game({ board: occupiedBoard() }),
      }),
    )
    expect(confirming.text).toContain('Gleich geht HAUS')
    expect(confirming.text).toContain('12 Punkte')

    const none = currentHint(
      ctx({
        scytheMode: 'choosing',
        scytheOptions: { targets: [], blocked: [] },
        game: game({ board: occupiedBoard() }),
      }),
    )
    expect(none.title).toBe('Kein Ziel für die Sense')
    expect(none.text).toContain('verbaut')
    expect(none.text).toContain('trotzdem weg')
    expect(none.text).not.toContain('Du hast eine Sense')
  })

  it('sagt, dass du eine Sense hast, mit und ohne Ziel', () => {
    const open = currentHint(
      ctx({
        scytheOptions: { targets: [cut('TOR', 8), cut('HAUS', 18, 1)], blocked: [] },
        game: game({
          board: occupiedBoard(),
          history: [
            {
              type: 'play',
              player: 'computer',
              move: { placements: [{ row: 7, col: 7, letter: 'A', blank: false }] },
              score: { words: [], bingoBonus: 0, total: 4 },
            },
          ],
        }),
      }),
    )
    expect(open.title).toBe('Du hast eine Sense')
    expect(open.text).toContain('nur in diesem Zug')
    expect(open.text).toContain('2 Wörter')
    expect(open.text).toContain('18 Punkte')
    expect(open.text).toContain('Lohnt sich, wenn dein bester eigener Zug weniger bringt')
    expect(open.title).not.toBe('Der Computer hat gelegt')

    const closed = currentHint(
      ctx({
        scytheOptions: { targets: [], blocked: [] },
        game: game({ board: occupiedBoard(), history: [{ type: 'pass', player: 'computer' }] }),
      }),
    )
    expect(closed.title).toBe('Du hast eine Sense')
    expect(closed.text).toContain('Sie findet gerade kein Ziel')
    expect(closed.text).toContain('Leg normal weiter')
  })

  it('erklärt eine Sense des Computers und lässt die eigene Sense unkommentiert', () => {
    const againstYou = currentHint(
      ctx({
        game: game({
          board: occupiedBoard(),
          history: [
            {
              type: 'scythe',
              player: 'computer',
              targetIndex: 0,
              word: 'HAUS',
              removed: [
                { row: 7, col: 7, letter: 'H', blank: false },
                { row: 7, col: 8, letter: 'A', blank: false },
              ],
              kept: [{ row: 7, col: 9 }],
              penalty: 12,
            },
          ],
        }),
      }),
    )
    expect(againstYou.title).toBe('Der Computer hat gesenst')
    expect(againstYou.text).toContain('HAUS')
    expect(againstYou.text).toContain('12 Punkte')
    expect(againstYou.text).toContain('zurück im Beutel')
    expect(againstYou.text).toContain('Du bist dran')

    const yours = currentHint(
      ctx({
        game: game({
          board: occupiedBoard(),
          turn: 'computer',
          history: [
            {
              type: 'scythe',
              player: 'human',
              targetIndex: 0,
              word: 'HAUS',
              removed: [{ row: 7, col: 7, letter: 'H', blank: false }],
              kept: [],
              penalty: 4,
            },
          ],
        }),
      }),
    )
    expect(yours.title).toBe('Der Computer ist am Zug')
    expect(yours.text).not.toContain('Sense')
  })

  it('stellt Laden, Ende, Denken und Ablehnung über die Sense', () => {
    const options = { targets: [cut('HAUS', 20)], blocked: [] }
    const base = {
      scytheMode: 'choosing' as const,
      scytheOptions: options,
      game: game({ board: occupiedBoard() }),
    }
    expect(currentHint(ctx({ ...base, status: 'loading' })).title).toBe('Die Wortliste lädt')
    expect(
      currentHint(
        ctx({
          ...base,
          game: game({ board: occupiedBoard(), result: stalled() }),
        }),
      ).title,
    ).toBe('Unentschieden')
    expect(currentHint(ctx({ ...base, thinking: true })).title).toBe('Der Computer überlegt')
    expect(currentHint(ctx({ ...base, lastRejection: { code: 'NOT_CONNECTED' } })).title).toBe(
      'Der Zug gilt nicht',
    )

    const placed = currentHint(
      ctx({
        scytheOptions: options,
        placedCount: 2,
        preview: valid('AN', 4),
        game: game({ board: occupiedBoard() }),
      }),
    )
    expect(placed.title).toBe('Das passt')
  })

  it('lässt den ersten Zug vor dem Hinweis auf die Sense', () => {
    const hint = currentHint(
      ctx({
        scytheOptions: { targets: [cut('HAUS', 10)], blocked: [] },
        rack: ['!', 'A', 'E', 'I', 'N', 'S', 'T'],
      }),
    )
    expect(hint.title).toBe('Dein erster Zug')
  })

  it('zählt eine Sense auf der Bank nicht als Vokal oder Mitlaut', () => {
    const onlyScythe = hintForRack(['!', '!', '?'], MIN_BAG_FOR_EXCHANGE)
    expect(onlyScythe.title).not.toBe('Tauschen kann sich lohnen')
    expect(onlyScythe.text).not.toContain('kein Vokal')

    const repeatedScythe = hintForRack(['!', '!', '!', 'A', 'N'], MIN_BAG_FOR_EXCHANGE)
    expect(repeatedScythe.text).not.toContain('dreimal')

    const noVowel = hintForRack(['!', 'B', 'C', 'D', 'F', 'G', 'H'], MIN_BAG_FOR_EXCHANGE)
    expect(noVowel.text).toContain('kein Vokal')

    const noConsonant = hintForRack(['!', 'A', 'E', 'I', 'O', 'U', 'Ä'], MIN_BAG_FOR_EXCHANGE)
    expect(noConsonant.text).toContain('kein Mitlaut')

    const withTarget = currentHint(
      ctx({
        rack: ['!', 'B', 'C', 'D', 'F', 'G', 'H'],
        scytheOptions: { targets: [cut('HAUS', 9)], blocked: [] },
        game: game({
          board: occupiedBoard(),
          bag: Array.from({ length: MIN_BAG_FOR_EXCHANGE }, () => 'E'),
          players: {
            human: { rack: ['!', 'B', 'C', 'D', 'F', 'G', 'H'], score: 0 },
            computer: { rack: ['A'], score: 0 },
          },
        }),
      }),
    )
    expect(withTarget.title).toBe('Du hast eine Sense')
  })
})

function cut(word: string, penalty: number, targetIndex = 0): ScytheTarget {
  return {
    targetIndex,
    word,
    cells: [{ row: 7, col: 7 }],
    removed: [{ row: 7, col: 7 }],
    kept: [],
    penalty,
  }
}

function stalled(): NonNullable<GameState['result']> {
  return { reason: 'STALLED', adjustments: { human: -1, computer: -1 }, winner: 'draw' }
}

function hintForRack(rack: Tile[], bagSize: number) {
  return currentHint(
    ctx({
      rack,
      game: game({
        board: occupiedBoard(),
        bag: Array.from({ length: bagSize }, () => 'E'),
        players: {
          human: { rack: [...rack], score: 0 },
          computer: { rack: ['A', 'E'], score: 0 },
        },
      }),
    }),
  )
}
