import { describe, expect, it } from 'vitest'
import { createBag, drawTiles, shuffle } from './bag.ts'
import { createEmptyBoard, getTile, TILE_DISTRIBUTION } from './board.ts'
import { exchangeTiles, newGame, otherPlayer, passTurn, playMove } from './game.ts'
import { scoreMove } from './score.ts'
import type { Dictionary, GameState, Move, Placement, Tile } from './types.ts'
import { validateMove } from './validate.ts'

function dictionary(...words: string[]): Dictionary {
  const known = new Set(words)
  return { has: (word) => known.has(word) }
}

function place(row: number, col: number, letter: string, blank = false): Placement {
  return { row, col, letter, blank }
}

function game(partial: Partial<GameState> = {}): GameState {
  return {
    board: createEmptyBoard(),
    bag: [],
    players: {
      human: { rack: [], score: 0 },
      computer: { rack: [], score: 0 },
    },
    turn: 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: 'medium',
    result: null,
    ...partial,
  }
}

function tally(tiles: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const tile of tiles) counts[tile] = (counts[tile] ?? 0) + 1
  return counts
}

function allTiles(state: GameState): Tile[] {
  return [
    ...state.bag,
    ...state.players.human.rack,
    ...state.players.computer.rack,
  ]
}

function played(result: ReturnType<typeof playMove>): GameState {
  expect(result.ok).toBe(true)
  if (!result.ok) throw new Error(result.reason.code)
  return result.state
}

describe('newGame', () => {
  it('gibt jedem sieben Steine, lässt 88 im Beutel und folgt dem Zufallsgenerator', () => {
    const zero = () => 0
    const started = newGame({ difficulty: 'hard', rng: zero })
    const again = newGame({ difficulty: 'hard', rng: zero })
    expect(started).toEqual(again)

    const dealt = createBag(zero)
    const human = drawTiles(dealt, 7)
    const computer = drawTiles(human.bag, 7)
    expect(started.players.human.rack).toEqual(human.drawn)
    expect(started.players.computer.rack).toEqual(computer.drawn)
    expect(started.bag).toEqual(computer.bag)
    expect(started.bag).toHaveLength(88)
    expect(started.players.human.rack).toHaveLength(7)
    expect(started.players.computer.rack).toHaveLength(7)
    expect(started.turn).toBe('human')
    expect(started.players.human.score).toBe(0)
    expect(started.players.computer.score).toBe(0)
    expect(started.history).toEqual([])
    expect(started.scorelessTurns).toBe(0)
    expect(started.result).toBeNull()
    expect(started.difficulty).toBe('hard')
    expect(started.board.every((cell) => cell === null)).toBe(true)
    expect(tally(allTiles(started))).toEqual(TILE_DISTRIBUTION)

    const computerStarts = newGame({ difficulty: 'hard', firstPlayer: 'computer', rng: zero })
    expect(computerStarts.turn).toBe('computer')
    expect(computerStarts.players).toEqual(started.players)
    expect(computerStarts.bag).toEqual(started.bag)

    const random = newGame({ difficulty: 'easy' })
    expect(random.players.human.rack).toHaveLength(7)
    expect(random.players.computer.rack).toHaveLength(7)
    expect(random.bag).toHaveLength(88)
    expect(random.turn).toBe('human')
  })
})

describe('otherPlayer', () => {
  it('wechselt zwischen Mensch und Computer', () => {
    expect(otherPlayer('human')).toBe('computer')
    expect(otherPlayer('computer')).toBe('human')
  })
})

describe('playMove', () => {
  const dict = dictionary('HI', 'AE', 'EN')

  function opening(): GameState {
    return game({
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
      players: {
        human: { rack: ['H', 'I', 'S', 'T', 'U', 'R', 'N'], score: 4 },
        computer: { rack: ['E', 'E', 'E', 'E', 'E', 'E', 'E'], score: 9 },
      },
      scorelessTurns: 2,
      difficulty: 'medium',
    })
  }

  it('schreibt Punkte gut, füllt die Bank und wechselt den Zug, ohne die Eingabe zu ändern', () => {
    // H auf DW (7,7) = 2, I = 1, Summe 3 × 2 = 6. Stand 4 + 6 = 10.
    // Rest S T U R N, zwei vom Ende des Beutels: G H. Beutel bleibt A–F.
    const state = opening()
    const move: Move = { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }
    const before = structuredClone(state)
    const moveBefore = structuredClone(move)
    const result = playMove(state, move, dict)
    expect(state).toEqual(before)
    expect(move).toEqual(moveBefore)

    const next = played(result)
    const validation = validateMove(before.board, move, dict)
    expect(validation.ok).toBe(true)
    if (!validation.ok) return
    const entry = next.history[0]
    expect(entry).toMatchObject({ type: 'play', player: 'human' })
    if (entry?.type !== 'play') return
    expect(entry.score).toEqual(scoreMove(validation.words))
    expect(entry.score.total).toBe(6)
    expect(entry.move).toEqual(move)
    expect(entry.move).not.toBe(move)

    expect(next.players.human.score).toBe(10)
    expect(next.players.human.rack).toEqual(['S', 'T', 'U', 'R', 'N', 'G', 'H'])
    expect(next.players.computer).toEqual(state.players.computer)
    expect(next.bag).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
    expect(next.turn).toBe('computer')
    expect(next.scorelessTurns).toBe(0)
    expect(next.result).toBeNull()
    expect(getTile(next.board, 7, 7)).toEqual({ letter: 'H', blank: false })
    expect(getTile(next.board, 7, 8)).toEqual({ letter: 'I', blank: false })
    expect(getTile(state.board, 7, 7)).toBeNull()
  })

  it('füllt eine kurze Bank auf sieben Steine auf', () => {
    // Drei Steine, zwei gelegt, Rest S. Bis sieben fehlen sechs, vom Ende: C D E F G H.
    const state = game({
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
      players: {
        human: { rack: ['H', 'I', 'S'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const next = played(
      playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dict),
    )
    expect(next.players.human.rack).toEqual(['S', 'C', 'D', 'E', 'F', 'G', 'H'])
    expect(next.bag).toEqual(['A', 'B'])
    expect(next.result).toBeNull()
  })

  it('zieht nur so viele Steine nach, wie der Beutel hergibt', () => {
    const state = opening()
    state.bag = ['X']
    const next = played(
      playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dict),
    )
    expect(next.players.human.rack).toEqual(['S', 'T', 'U', 'R', 'N', 'X'])
    expect(next.bag).toEqual([])
    expect(next.result).toBeNull()
  })

  it('lehnt Steine ab, die nicht auf der Bank liegen, auch Blankos', () => {
    const state = opening()
    const before = structuredClone(state)

    // Q liegt nicht auf der Bank. Der Zug wäre außerdem ungültig; die Bank kommt zuerst.
    expect(playMove(state, { placements: [place(0, 0, 'Q')] }, dict)).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })

    // blank braucht ein '?'. A und E liegen beide als normale Steine da.
    const lettersOnly = game({
      players: {
        human: { rack: ['A', 'E', 'N', 'S', 'I', 'R', 'T'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    expect(
      playMove(
        lettersOnly,
        { placements: [place(7, 7, 'A', true), place(7, 8, 'E')] },
        dict,
      ),
    ).toEqual({ ok: false, reason: { code: 'TILES_NOT_IN_RACK' } })

    // Ein normaler Buchstabe darf das Blanko nicht verbrauchen.
    const blankOnly = game({
      players: {
        human: { rack: ['?', 'N', 'S', 'I', 'R', 'T', 'U'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    expect(
      playMove(blankOnly, { placements: [place(7, 7, 'E'), place(7, 8, 'N')] }, dict),
    ).toEqual({ ok: false, reason: { code: 'TILES_NOT_IN_RACK' } })

    // Zweites E ist nicht da; das Blanko springt nicht ein.
    const oneEach = game({
      players: {
        human: { rack: ['E', '?', 'N', 'S', 'I', 'R', 'T'], score: 0 },
        computer: { rack: ['A'], score: 0 },
      },
    })
    expect(
      playMove(oneEach, { placements: [place(7, 7, 'E'), place(7, 8, 'E')] }, dictionary('EE')),
    ).toEqual({ ok: false, reason: { code: 'TILES_NOT_IN_RACK' } })

    expect(state).toEqual(before)
  })

  it('verbraucht für blank ein Blanko und lässt den normalen Buchstaben liegen', () => {
    // Blanko als A auf der Mitte: Wert 0, Wortfaktor 2, E = 1, Summe 1 × 2 = 2.
    // Bank vorher: ? E N S I R T. Verbraucht werden ? und E, N bleibt.
    const state = game({
      bag: ['A', 'B', 'C', 'D'],
      players: {
        human: { rack: ['?', 'E', 'N', 'S', 'I', 'R', 'T'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const next = played(
      playMove(state, { placements: [place(7, 7, 'A', true), place(7, 8, 'E')] }, dict),
    )
    expect(next.players.human.score).toBe(2)
    expect(next.players.human.rack).toEqual(['N', 'S', 'I', 'R', 'T', 'C', 'D'])
    expect(next.players.human.rack).not.toContain('?')
    expect(getTile(next.board, 7, 7)).toEqual({ letter: 'A', blank: true })
  })

  it('reicht die Ablehnung von validateMove weiter', () => {
    const state = opening()
    const offCenter: Move = { placements: [place(0, 0, 'H'), place(0, 1, 'I')] }
    const centerMiss = validateMove(state.board, offCenter, dict)
    expect(centerMiss.ok).toBe(false)
    if (centerMiss.ok) return
    expect(playMove(state, offCenter, dict)).toEqual({ ok: false, reason: centerMiss.reason })

    const unknown: Move = { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }
    const rejected = validateMove(state.board, unknown, dictionary('HAUS'))
    expect(rejected.ok).toBe(false)
    if (rejected.ok) return
    expect(playMove(state, unknown, dictionary('HAUS'))).toEqual({
      ok: false,
      reason: rejected.reason,
    })

    expect(playMove(state, { placements: [] }, dict)).toEqual({
      ok: false,
      reason: { code: 'NO_TILES' },
    })
  })
})

describe('exchangeTiles', () => {
  function rack(): GameState {
    return game({
      bag: ['A', 'B', 'C', 'D', 'F', 'G', 'H', 'I'],
      players: {
        human: { rack: ['?', 'E', 'E', 'N', 'S', 'T', 'U'], score: 12 },
        computer: { rack: ['Q', 'Y'], score: 3 },
      },
    })
  }

  it('lehnt leere Listen, fremde Steine und einen zu kleinen Beutel ab', () => {
    const state = rack()
    const before = structuredClone(state)
    expect(exchangeTiles(state, [])).toEqual({ ok: false, reason: { code: 'NO_TILES' } })
    expect(exchangeTiles(game({ bag: ['A'] }), [])).toEqual({
      ok: false,
      reason: { code: 'NO_TILES' },
    })
    expect(exchangeTiles(state, ['Q'])).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })
    expect(exchangeTiles(state, ['E', 'E', 'E'])).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })
    // Ein normales E darf das Blanko nicht verbrauchen.
    expect(
      exchangeTiles(
        game({
          bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
          players: {
            human: { rack: ['?'], score: 0 },
            computer: { rack: ['E'], score: 0 },
          },
        }),
        ['E'],
      ),
    ).toEqual({ ok: false, reason: { code: 'TILES_NOT_IN_RACK' } })

    const small = game({
      bag: ['A', 'B', 'C', 'D', 'E', 'F'],
      players: state.players,
    })
    expect(exchangeTiles(small, ['E'])).toEqual({ ok: false, reason: { code: 'BAG_TOO_SMALL' } })
    expect(exchangeTiles(small, ['Q'])).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })
    expect(state).toEqual(before)
    expect(small.bag).toHaveLength(6)
  })

  it('tauscht gleich viele Steine, mischt den Beutel und erhält die Steine', () => {
    // Zuerst H I vom Ende. Rest A B C D F G, dann die abgegebenen E ? in dieser Reihenfolge.
    // Bank: ein E und das Blanko weg, das andere E bleibt. Nachgezogen H I.
    const state = rack()
    const tiles = ['E', '?']
    const before = structuredClone(state)
    const tilesBefore = structuredClone(tiles)
    const result = exchangeTiles(state, tiles, () => 0)
    expect(state).toEqual(before)
    expect(tiles).toEqual(tilesBefore)
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const drawn = drawTiles(before.bag, tiles.length)
    expect(result.state.bag).toEqual(shuffle(drawn.bag.concat(tiles), () => 0))
    expect(result.state.bag).toHaveLength(before.bag.length)
    expect(result.state.players.human.rack).toEqual(['E', 'N', 'S', 'T', 'U', 'H', 'I'])
    expect(result.state.players.computer.rack).toEqual(before.players.computer.rack)
    expect(result.state.players.human.score).toBe(12)
    expect(tally(allTiles(result.state))).toEqual(tally(allTiles(before)))
    expect(result.state.turn).toBe('computer')
    expect(result.state.scorelessTurns).toBe(1)
    expect(result.state.result).toBeNull()
    expect(result.state.history).toEqual([{ type: 'exchange', player: 'human', count: 2 }])
  })

  it('erlaubt den Tausch ab genau sieben Steinen im Beutel', () => {
    const state = game({
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      players: {
        human: { rack: ['H', 'I'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const result = exchangeTiles(state, ['H'], () => 0)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.bag).toHaveLength(7)
    expect(result.state.players.human.rack).toHaveLength(2)
  })
})

describe('passTurn', () => {
  it('wechselt den Zug und zählt einen punktlosen Zug', () => {
    const state = game({
      bag: ['A', 'B'],
      players: {
        human: { rack: ['E', 'N'], score: 4 },
        computer: { rack: ['S'], score: 5 },
      },
      scorelessTurns: 1,
      turn: 'computer',
    })
    const before = structuredClone(state)
    const result = passTurn(state)
    expect(state).toEqual(before)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.history).toEqual([{ type: 'pass', player: 'computer' }])
    expect(result.state.turn).toBe('human')
    expect(result.state.scorelessTurns).toBe(2)
    expect(result.state.result).toBeNull()
    expect(result.state.players).toEqual(state.players)
    expect(result.state.bag).toEqual(state.bag)
    expect(result.state.board).toEqual(state.board)
  })
})

describe('Spielende', () => {
  it('beendet nach vier punktlosen Zügen und verrechnet die Reststeine', () => {
    // Mensch: Q=10 + E=1, Abzug 11, Stand 20 − 11 = 9
    // Computer: Y=10 + Blanko 0, Abzug 10, Stand 20 − 10 = 10
    // Sieger Computer. Nach vier Wechseln ist der Mensch wieder am Zug.
    let state = game({
      players: {
        human: { rack: ['Q', 'E'], score: 20 },
        computer: { rack: ['Y', '?'], score: 20 },
      },
    })
    const order = ['human', 'computer', 'human', 'computer'] as const
    for (let index = 0; index < order.length; index++) {
      expect(state.turn).toBe(order[index])
      expect(state.result).toBeNull()
      const result = passTurn(state)
      expect(result.ok).toBe(true)
      if (!result.ok) return
      state = result.state
      expect(state.scorelessTurns).toBe(index + 1)
      if (index < order.length - 1) {
        expect(state.result).toBeNull()
        expect(state.players.human.score).toBe(20)
        expect(state.players.computer.score).toBe(20)
      }
    }
    expect(state.turn).toBe('human')
    expect(state.players.human.score).toBe(9)
    expect(state.players.computer.score).toBe(10)
    expect(state.players.human.rack).toEqual(['Q', 'E'])
    expect(state.players.computer.rack).toEqual(['Y', '?'])
    expect(state.result).toEqual({
      reason: 'STALLED',
      adjustments: { human: -11, computer: -10 },
      winner: 'computer',
    })
    expect(JSON.parse(JSON.stringify(state))).toEqual(state)
  })

  it('endet unentschieden, wenn die Endstände gleich sind', () => {
    // Mensch 8 − 2 = 6, Computer 9 − 3 = 6.
    const state = game({
      scorelessTurns: 3,
      players: {
        human: { rack: ['E', 'E'], score: 8 },
        computer: { rack: ['E', 'E', 'E'], score: 9 },
      },
    })
    const result = passTurn(state)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.scorelessTurns).toBe(4)
    expect(result.state.turn).toBe('computer')
    expect(result.state.result).toEqual({
      reason: 'STALLED',
      adjustments: { human: -2, computer: -3 },
      winner: 'draw',
    })
  })

  it('beendet auch einen Tausch als vierten punktlosen Zug', () => {
    const state = game({
      scorelessTurns: 3,
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      players: {
        human: { rack: ['H'], score: 5 },
        computer: { rack: ['E'], score: 1 },
      },
    })
    const result = exchangeTiles(state, ['H'], () => 0)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // Abzug der Bank nach dem Tausch: gezogenes G = 2, Computer E = 1.
    // Mensch 5 − 2 = 3, Computer 1 − 1 = 0.
    expect(result.state.players.human.rack).toEqual(['G'])
    expect(result.state.result).toEqual({
      reason: 'STALLED',
      adjustments: { human: -2, computer: -1 },
      winner: 'human',
    })
    expect(result.state.turn).toBe('computer')
  })

  it('setzt den Zähler zurück, wenn ein Zug Punkte bringt', () => {
    const state = game({
      scorelessTurns: 3,
      bag: ['A', 'B', 'C', 'D'],
      players: {
        human: { rack: ['H', 'I', 'E', 'N', 'S', 'T', 'U'], score: 1 },
        computer: { rack: ['E'], score: 1 },
      },
    })
    const next = played(
      playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dictionary('HI')),
    )
    expect(next.scorelessTurns).toBe(0)
    expect(next.result).toBeNull()
    expect(next.players.human.score).toBe(7)
    expect(next.turn).toBe('computer')
  })

  it('verrechnet OUT, wenn Bank und Beutel leer sind', () => {
    // HI über die Mitte: (2 + 1) × 2 = 6. Gegner Q=10 plus Blanko 0.
    // Mensch 0 + 6 + 10 = 16, Computer 20 − 10 = 10. Ohne Verrechnung bliebe der Computer vorn.
    // Der Zähler stand auf 3 und wird zurückgesetzt; das Ende ist OUT, nicht STALLED.
    const state = game({
      bag: [],
      scorelessTurns: 3,
      difficulty: 'hard',
      players: {
        human: { rack: ['H', 'I'], score: 0 },
        computer: { rack: ['Q', '?'], score: 20 },
      },
    })
    const before = structuredClone(state)
    const next = played(
      playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dictionary('HI')),
    )
    expect(state).toEqual(before)
    expect(next.players.human.rack).toEqual([])
    expect(next.players.computer.rack).toEqual(['Q', '?'])
    expect(next.bag).toEqual([])
    expect(next.players.human.score).toBe(16)
    expect(next.players.computer.score).toBe(10)
    expect(next.scorelessTurns).toBe(0)
    expect(next.turn).toBe('computer')
    expect(next.history[0]).toMatchObject({ type: 'play', player: 'human', score: { total: 6 } })
    expect(next.result).toEqual({
      reason: 'OUT',
      adjustments: { human: 10, computer: -10 },
      winner: 'human',
    })
    expect(JSON.parse(JSON.stringify(next))).toEqual(next)
  })

  it('verrechnet OUT auch, wenn der Computer aussteigt', () => {
    // Computer legt HI für 6 und erhält Y=10. Mensch 20 − 10 = 10, Computer 0 + 6 + 10 = 16.
    const state = game({
      bag: [],
      turn: 'computer',
      players: {
        human: { rack: ['Y'], score: 20 },
        computer: { rack: ['H', 'I'], score: 0 },
      },
    })
    const next = played(
      playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dictionary('HI')),
    )
    expect(next.players.computer.score).toBe(16)
    expect(next.players.human.score).toBe(10)
    expect(next.turn).toBe('human')
    expect(next.result).toEqual({
      reason: 'OUT',
      adjustments: { human: -10, computer: 10 },
      winner: 'computer',
    })
  })

  it('legt nicht aus, solange der Beutel noch Steine nachliefert', () => {
    const state = game({
      bag: ['X', 'Y', 'Z'],
      players: {
        human: { rack: ['H', 'I'], score: 0 },
        computer: { rack: ['Q'], score: 30 },
      },
    })
    const next = played(
      playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dictionary('HI')),
    )
    expect(next.result).toBeNull()
    expect(next.players.human.rack).toEqual(['X', 'Y', 'Z'])
    expect(next.bag).toEqual([])
    expect(next.players.human.score).toBe(6)
    expect(next.players.computer.score).toBe(30)
  })

  it('lehnt nach dem Ende jede Aktion ab', () => {
    const state = game({
      bag: [],
      players: {
        human: { rack: ['H', 'I'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const ended = played(
      playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dictionary('HI')),
    )
    expect(ended.result?.reason).toBe('OUT')
    const before = structuredClone(ended)
    const move = { placements: [place(0, 0, 'E')] }
    expect(playMove(ended, move, dictionary('HI'))).toEqual({
      ok: false,
      reason: { code: 'GAME_OVER' },
    })
    expect(exchangeTiles(ended, [])).toEqual({ ok: false, reason: { code: 'GAME_OVER' } })
    expect(exchangeTiles(ended, ['E'])).toEqual({ ok: false, reason: { code: 'GAME_OVER' } })
    expect(passTurn(ended)).toEqual({ ok: false, reason: { code: 'GAME_OVER' } })
    expect(ended).toEqual(before)
  })

  it('bleibt nach einem Zug JSON-serialisierbar', () => {
    const started = newGame({ difficulty: 'medium', firstPlayer: 'computer', rng: () => 0 })
    expect(JSON.parse(JSON.stringify(started))).toEqual(started)
    const next = played(
      playMove(
        game({
          bag: ['A'],
          players: {
            human: { rack: ['H', 'I', 'E', 'N', 'S', 'T', 'U'], score: 0 },
            computer: { rack: ['E'], score: 0 },
          },
        }),
        { placements: [place(7, 7, 'H'), place(7, 8, 'I')] },
        dictionary('HI'),
      ),
    )
    expect(JSON.parse(JSON.stringify(next))).toEqual(next)
  })
})
