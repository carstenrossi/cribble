import { describe, expect, it } from 'vitest'
import { createBag, drawTiles, shuffle } from './bag.ts'
import { applyMove, createEmptyBoard, getTile, TILE_DISTRIBUTION } from './board.ts'
import {
  exchangeTiles,
  hasScythe,
  newGame,
  passTurn,
  playMove,
  scytheOptions,
  useScythe,
} from './game.ts'
import { BLANK, SCYTHE, SCYTHE_COUNT } from './types.ts'
import type {
  ActionResult,
  Cell,
  Dictionary,
  GameState,
  Placement,
  PlayerId,
  Tile,
  TurnRecord,
} from './types.ts'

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

function must(result: ActionResult): GameState {
  expect(result.ok).toBe(true)
  if (!result.ok) throw new Error(result.reason.code)
  return result.state
}

function tally(tiles: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const tile of tiles) counts[tile] = (counts[tile] ?? 0) + 1
  return counts
}

function scythesHeld(state: GameState): number {
  return [...state.bag, ...state.players.human.rack, ...state.players.computer.rack].filter(
    (tile) => tile === SCYTHE,
  ).length
}

/** Brett + Bänke + Beutel + Sensen, die das Spiel verlassen haben. */
function tileBalance(state: GameState): number {
  let onBoard = 0
  for (const cell of state.board) if (cell !== null) onBoard += 1
  const racks = state.players.human.rack.length + state.players.computer.rack.length
  return onBoard + racks + state.bag.length + (SCYTHE_COUNT - scythesHeld(state))
}

function face(tile: Tile): string {
  return tile === BLANK ? 'A' : tile
}

function placementFrom(tile: Tile, row: number, col: number): Placement {
  if (tile === BLANK) return { row, col, letter: 'A', blank: true }
  return { row, col, letter: tile, blank: false }
}

function playEntry(
  player: PlayerId,
  placements: Placement[],
  word: string,
  direction: 'across' | 'down',
  total: number,
  cells: Cell[] = placements,
): Extract<TurnRecord, { type: 'play' }> {
  return {
    type: 'play',
    player,
    move: { placements },
    score: {
      words: [
        {
          text: word,
          direction,
          cells: cells.map((cell) => ({
            row: cell.row,
            col: cell.col,
            letter: 'A',
            blank: false,
            isNew: true,
            value: 1,
            premium: null,
            points: 1,
          })),
          letterSum: total,
          wordMultiplier: 1,
          total,
        },
      ],
      bingoBonus: 0,
      total,
    },
  }
}

describe('hasScythe', () => {
  it('erkennt eine Sense auf der Bank', () => {
    expect(hasScythe(['A', SCYTHE, 'E'])).toBe(true)
    expect(hasScythe(['A', 'E'])).toBe(false)
    expect(hasScythe([])).toBe(false)
  })
})

describe('newGame mit Sensen', () => {
  const zero = () => 0

  it('bleibt ohne Option beim bisherigen Austeilen und setzt scythes auf false', () => {
    const plain = newGame({ difficulty: 'hard', rng: zero })
    const explicit = newGame({ difficulty: 'hard', rng: zero, scythes: false })
    const dealt = createBag(zero)
    const human = drawTiles(dealt, 7)
    const computer = drawTiles(human.bag, 7)

    expect(plain.scythes).toBe(false)
    expect(explicit.scythes).toBe(false)
    expect(plain.bag).toEqual(computer.bag)
    expect(plain.bag).toHaveLength(88)
    expect(plain.players.human.rack).toEqual(human.drawn)
    expect(plain.players.computer.rack).toEqual(computer.drawn)
    expect(explicit.bag).toEqual(plain.bag)
    expect(explicit.players).toEqual(plain.players)
    expect(tally([...plain.bag, ...plain.players.human.rack, ...plain.players.computer.rack])).toEqual(
      TILE_DISTRIBUTION,
    )
    expect(plain.bag).not.toContain(SCYTHE)
  })

  it('legt zwei Sensen nach dem Austeilen in den Beutel und mischt ihn', () => {
    const plain = newGame({ difficulty: 'hard', rng: zero, scythes: false })
    const withScythes = newGame({ difficulty: 'hard', rng: zero, scythes: true })

    expect(withScythes.scythes).toBe(true)
    expect(withScythes.bag).toHaveLength(90)
    expect(withScythes.bag.filter((tile) => tile === SCYTHE)).toHaveLength(SCYTHE_COUNT)
    expect(withScythes.players.human.rack).toEqual(plain.players.human.rack)
    expect(withScythes.players.computer.rack).toEqual(plain.players.computer.rack)
    expect(withScythes.players.human.rack).not.toContain(SCYTHE)
    expect(withScythes.players.computer.rack).not.toContain(SCYTHE)
    expect(withScythes.bag).toEqual(shuffle(plain.bag.concat([SCYTHE, SCYTHE]), zero))
    expect(tileBalance(withScythes)).toBe(104)
  })
})

describe('Verfall', () => {
  const dict = dictionary('HI', 'NS')

  it('nimmt die Sense nach playMove aus dem Spiel und füllt die Bank auf', () => {
    const state = game({
      scythes: true,
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      players: {
        human: { rack: ['H', 'I', SCYTHE, 'S', 'T', 'U', 'N'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const next = must(playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dict))
    // Gelegt H I, Sense weg, Rest S T U N, drei nachgezogen: E F G.
    expect(next.players.human.rack).toEqual(['S', 'T', 'U', 'N', 'E', 'F', 'G'])
    expect(next.players.human.rack).toHaveLength(7)
    expect(next.bag).toEqual(['A', 'B', 'C', 'D'])
    expect(next.bag).not.toContain(SCYTHE)
    expect(scythesHeld(next)).toBe(0)
    expect(next.players.computer.rack).toEqual(['E'])
  })

  it('lehnt einen Zug ab, der eine Sense verbrauchen würde', () => {
    const state = game({
      scythes: true,
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      players: {
        human: { rack: [SCYTHE, 'H', 'I', 'S', 'T', 'U', 'N'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const before = structuredClone(state)
    expect(playMove(state, { placements: [place(7, 7, SCYTHE), place(7, 8, 'I')] }, dict)).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })
    expect(state).toEqual(before)
  })

  it('lässt zwei Sensen gleichzeitig verfallen', () => {
    const state = game({
      scythes: true,
      bag: ['D', 'E', 'F', 'G', 'K', 'L', 'M', 'N'],
      players: {
        human: { rack: ['H', 'I', SCYTHE, SCYTHE, 'A', 'B', 'C'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const next = must(playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dict))
    expect(next.players.human.rack).toEqual(['A', 'B', 'C', 'K', 'L', 'M', 'N'])
    expect(scythesHeld(next)).toBe(0)
    expect(next.bag).toEqual(['D', 'E', 'F', 'G'])
  })

  it('zieht beim Tausch die abgegebenen Steine plus eine Sense und legt die Sense nicht zurück', () => {
    const state = game({
      scythes: true,
      bag: ['G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'],
      players: {
        human: { rack: ['A', SCYTHE, 'B', 'C', 'D', 'E', 'F'], score: 3 },
        computer: { rack: ['Q'], score: 1 },
      },
    })
    const next = must(exchangeTiles(state, ['A'], () => 0))
    expect(next.players.human.rack).toEqual(['B', 'C', 'D', 'E', 'F', 'M', 'N'])
    expect(next.players.human.rack).not.toContain(SCYTHE)
    expect(next.bag).not.toContain(SCYTHE)
    expect(next.bag).toEqual(shuffle(['G', 'H', 'I', 'J', 'K', 'L', 'A'], () => 0))
    expect(next.history).toEqual([{ type: 'exchange', player: 'human', count: 1 }])
    expect(scythesHeld(next)).toBe(0)
  })

  it('lehnt Sensen in der Tauschliste ab, bevor der Beutel geprüft wird', () => {
    const state = game({
      scythes: true,
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
      players: {
        human: { rack: ['E', SCYTHE, 'N', 'S', 'T', 'U', 'A'], score: 0 },
        computer: { rack: ['Q'], score: 0 },
      },
    })
    const before = structuredClone(state)
    expect(exchangeTiles(state, [SCYTHE])).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })
    expect(exchangeTiles(state, ['E', SCYTHE])).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })
    const small = game({
      scythes: true,
      bag: ['A', 'B', 'C', 'D', 'E', 'F'],
      players: state.players,
    })
    expect(exchangeTiles(small, [SCYTHE])).toEqual({
      ok: false,
      reason: { code: 'TILES_NOT_IN_RACK' },
    })
    expect(exchangeTiles(small, ['E'])).toEqual({ ok: false, reason: { code: 'BAG_TOO_SMALL' } })
    expect(state).toEqual(before)
  })

  it('erlaubt den Tausch ab sieben Beutelsteinen, auch wenn zusätzlich eine Sense ersetzt wird', () => {
    const state = game({
      scythes: true,
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      players: {
        human: { rack: ['H', SCYTHE, 'I', 'J', 'K', 'L', 'M'], score: 0 },
        computer: { rack: ['Q'], score: 0 },
      },
    })
    const next = must(exchangeTiles(state, ['H'], () => 0))
    expect(next.players.human.rack).toHaveLength(7)
    expect(next.players.human.rack).not.toContain(SCYTHE)
    expect(next.bag).not.toContain(SCYTHE)
    expect(next.result).toBeNull()
  })

  it('zieht beim Passen einen Stein je Sense', () => {
    const state = game({
      scythes: true,
      bag: ['F', 'G', 'H', 'I'],
      turn: 'computer',
      players: {
        human: { rack: ['Q'], score: 0 },
        computer: { rack: ['A', SCYTHE, 'B', SCYTHE, 'C', 'D', 'E'], score: 2 },
      },
    })
    const next = must(passTurn(state))
    expect(next.players.computer.rack).toEqual(['A', 'B', 'C', 'D', 'E', 'H', 'I'])
    expect(next.bag).toEqual(['F', 'G'])
    expect(scythesHeld(next)).toBe(0)
    expect(next.history).toEqual([{ type: 'pass', player: 'computer' }])
    expect(next.scorelessTurns).toBe(1)
    expect(next.result).toBeNull()
  })

  it('behält eine frisch gezogene Sense bis zum nächsten eigenen Zug', () => {
    const state = game({
      scythes: true,
      bag: ['P', 'Q', 'R', 'S', 'E', SCYTHE],
      players: {
        human: { rack: ['H', 'I', 'A', 'B', 'C', 'D', 'F'], score: 0 },
        computer: { rack: ['N', 'N', 'N', 'N', 'N', 'N', 'N'], score: 0 },
      },
    })
    const played = must(playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dict))
    expect(played.players.human.rack).toContain(SCYTHE)
    expect(played.turn).toBe('computer')

    const passed = must(passTurn(played))
    expect(passed.players.human.rack).toContain(SCYTHE)
    expect(scythesHeld(passed)).toBe(1)

    const expired = must(passTurn(passed))
    expect(expired.players.human.rack).not.toContain(SCYTHE)
    expect(expired.bag).not.toContain(SCYTHE)
    expect(expired.players.human.rack).toHaveLength(7)
    expect(scythesHeld(expired)).toBe(0)
  })
})

describe('Steinbilanz', () => {
  it('bleibt über Züge, Tausch, Passen und Sensen bei 104', () => {
    let state = newGame({ difficulty: 'medium', rng: () => 0, scythes: true })
    expect(tileBalance(state)).toBe(104)
    const humanTiles = state.players.human.rack.slice(0, 2)
    const computerTiles = state.players.computer.rack.slice(0, 2)
    const opening = face(humanTiles[0] ?? 'A') + face(humanTiles[1] ?? 'A')
    const extended =
      opening + face(computerTiles[0] ?? 'A') + face(computerTiles[1] ?? 'A')
    const dict = dictionary(opening, extended)

    state = must(
      playMove(
        state,
        {
          placements: [
            placementFrom(humanTiles[0] ?? 'A', 7, 7),
            placementFrom(humanTiles[1] ?? 'A', 7, 8),
          ],
        },
        dict,
      ),
    )
    expect(tileBalance(state)).toBe(104)
    expect(state.players.human.rack).toContain(SCYTHE)

    state = must(
      playMove(
        state,
        {
          placements: [
            placementFrom(computerTiles[0] ?? 'A', 7, 9),
            placementFrom(computerTiles[1] ?? 'A', 7, 10),
          ],
        },
        dict,
      ),
    )
    expect(tileBalance(state)).toBe(104)
    // Die beim Legen gezogene Sense übersteht den Zug des Gegners.
    expect(state.players.human.rack).toContain(SCYTHE)
    expect(state.players.computer.rack).toContain(SCYTHE)

    state = must(useScythe(state, 1, dict, () => 0))
    expect(tileBalance(state)).toBe(104)
    expect(state.players.human.rack).not.toContain(SCYTHE)

    state = must(useScythe(state, 0, dict, () => 0))
    expect(tileBalance(state)).toBe(104)
    expect(state.board.every((cell) => cell === null)).toBe(true)
    expect(scythesHeld(state)).toBe(0)

    state = must(passTurn(state))
    expect(tileBalance(state)).toBe(104)
    const tile = state.players[state.turn].rack.find((entry) => entry !== SCYTHE)
    expect(tile).toBeDefined()
    state = must(exchangeTiles(state, [tile ?? 'E'], () => 0))
    expect(tileBalance(state)).toBe(104)
    expect(scythesHeld(state)).toBe(0)
    expect(state.history.map((entry) => entry.type)).toEqual([
      'play',
      'play',
      'scythe',
      'scythe',
      'pass',
      'exchange',
    ])
  })
})

describe('scytheOptions', () => {
  it('entfernt ein einzelnes Wort, lässt durchlaufene Steine liegen und wertet Querwort und Bingo', () => {
    const dict = dictionary('HI', 'SI', 'ABCDEFGS', 'GH', 'GS')
    let state = game({
      scythes: true,
      bag: ['P', 'Q', 'G', 'Y', 'Z'],
      players: {
        human: { rack: ['H', 'I', 'M', 'N', 'R', 'T', 'U'], score: 0 },
        computer: { rack: ['S', 'A', 'B', 'C', 'D', 'E', 'F'], score: 4 },
      },
    })
    state = must(playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'I')] }, dict))
    state = must(playMove(state, { placements: [place(6, 8, 'S')] }, dict))
    state = must(passTurn(state))
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
    state = must(
      playMove(
        state,
        { placements: letters.map((letter, index) => place(6, 1 + index, letter)) },
        dict,
      ),
    )
    const before = structuredClone(state)
    const options = scytheOptions(state, dict)
    expect(state).toEqual(before)
    expect(hasScythe(state.players.human.rack)).toBe(false)

    const bingo = state.history[3]
    expect(bingo?.type).toBe('play')
    if (bingo?.type !== 'play') return
    expect(bingo.score.bingoBonus).toBe(50)
    expect(bingo.score.words.map((word) => word.text)).toEqual(['ABCDEFGS', 'GH'])
    expect(bingo.score.total).toBe(
      bingo.score.words.reduce((sum, word) => sum + word.total, 0) + bingo.score.bingoBonus,
    )

    expect(options.targets).toHaveLength(1)
    const target = options.targets[0]
    expect(target).toMatchObject({
      targetIndex: 3,
      word: 'ABCDEFGS',
      penalty: bingo.score.total,
      kept: [{ row: 6, col: 7 }],
    })
    // S lag schon und steckt nicht in removed oder kept. G bleibt wegen des Querworts.
    expect(target?.cells).toContainEqual({ row: 6, col: 8 })
    expect(target?.removed).not.toContainEqual({ row: 6, col: 8 })
    expect(target?.kept).not.toContainEqual({ row: 6, col: 8 })
    expect(target?.removed).toEqual([1, 2, 3, 4, 5, 6].map((col) => ({ row: 6, col })))

    expect(options.blocked).toEqual([
      {
        targetIndex: 1,
        word: 'SI',
        cells: [
          { row: 6, col: 8 },
          { row: 7, col: 8 },
        ],
        why: 'NOTHING_TO_REMOVE',
      },
    ])
    const listed = [...options.targets, ...options.blocked].map((entry) => entry.targetIndex)
    expect(listed).not.toContain(0)
    expect(state.history[0]).toMatchObject({ type: 'play', player: 'human' })
  })

  it('nimmt einen Zug, der nur durch einen vorhandenen Stein läuft, vollständig weg', () => {
    const dict = dictionary('HA', 'HAUS')
    let state = game({
      scythes: true,
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
      players: {
        human: { rack: ['H', 'A', 'E', 'E', 'E', 'E', 'E'], score: 0 },
        computer: { rack: ['U', 'S', 'E', 'E', 'E', 'E', 'E'], score: 0 },
      },
    })
    state = must(playMove(state, { placements: [place(7, 7, 'H'), place(7, 8, 'A')] }, dict))
    state = must(playMove(state, { placements: [place(7, 9, 'U'), place(7, 10, 'S')] }, dict))
    const options = scytheOptions(state, dict)
    expect(options.blocked).toEqual([])
    expect(options.targets).toEqual([
      {
        targetIndex: 1,
        word: 'HAUS',
        cells: [7, 8, 9, 10].map((col) => ({ row: 7, col })),
        removed: [9, 10].map((col) => ({ row: 7, col })),
        kept: [],
        penalty: state.history[1]?.type === 'play' ? state.history[1].score.total : -1,
      },
    ])
  })

  it('lässt einen Stein mit Querwort liegen und entfernt den Rest', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [place(6, 7, 'E'), place(7, 6, 'H'), place(7, 7, 'A'), place(7, 8, 'U'), place(7, 9, 'S')],
    })
    const state = game({
      scythes: true,
      turn: 'human',
      board,
      players: {
        human: { rack: [SCYTHE], score: 0 },
        computer: { rack: ['E'], score: 9 },
      },
      history: [
        playEntry(
          'computer',
          [place(7, 6, 'H'), place(7, 7, 'A'), place(7, 8, 'U'), place(7, 9, 'S')],
          'HAUS',
          'across',
          11,
        ),
      ],
    })
    expect(scytheOptions(state, dictionary('HAUS', 'EA'))).toEqual({
      targets: [
        {
          targetIndex: 0,
          word: 'HAUS',
          cells: [6, 7, 8, 9].map((col) => ({ row: 7, col })),
          removed: [6, 8, 9].map((col) => ({ row: 7, col })),
          kept: [{ row: 7, col: 7 }],
          penalty: 11,
        },
      ],
      blocked: [],
    })
  })

  it('behandelt die Senkrechte quer als links und rechts', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [
        place(5, 7, 'B'),
        place(6, 6, 'L'),
        place(6, 7, 'A'),
        place(7, 7, 'H'),
        place(8, 7, 'U'),
      ],
    })
    const state = game({
      scythes: true,
      turn: 'human',
      board,
      history: [
        playEntry(
          'computer',
          [place(5, 7, 'B'), place(6, 7, 'A'), place(8, 7, 'U')],
          'BAHU',
          'down',
          8,
          [
            { row: 5, col: 7 },
            { row: 6, col: 7 },
            { row: 7, col: 7 },
            { row: 8, col: 7 },
          ],
        ),
      ],
    })
    // A bleibt wegen L links daneben. B und U haben nur Nachbarn in Wortrichtung.
    expect(scytheOptions(state, dictionary('LA', 'AH', 'BAHU')).targets[0]).toMatchObject({
      removed: [
        { row: 5, col: 7 },
        { row: 8, col: 7 },
      ],
      kept: [{ row: 6, col: 7 }],
      penalty: 8,
    })
  })

  it('zählt einen diagonalen Nachbarn nicht als Querwort', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [place(6, 6, 'X'), place(7, 7, 'H'), place(7, 8, 'I')],
    })
    const state = game({
      scythes: true,
      turn: 'computer',
      board,
      history: [playEntry('human', [place(7, 7, 'H'), place(7, 8, 'I')], 'HI', 'across', 4)],
    })
    const options = scytheOptions(state, dictionary('HI', 'X'))
    expect(options.targets[0]).toMatchObject({ removed: [place(7, 7, 'H'), place(7, 8, 'I')].map(({ row, col }) => ({ row, col })), kept: [] })
    expect(options.blocked).toEqual([])
  })

  it('meldet ALREADY_CUT vor jedem anderen Grund', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [place(6, 7, 'E'), place(7, 7, 'A')],
    })
    const entry = playEntry('computer', [place(7, 7, 'A')], 'EA', 'down', 2, [
      { row: 6, col: 7 },
      { row: 7, col: 7 },
    ])
    entry.scythed = true
    const state = game({
      scythes: true,
      board,
      history: [entry],
    })
    expect(scytheOptions(state, dictionary('EA')).blocked).toEqual([
      {
        targetIndex: 0,
        word: 'EA',
        cells: [
          { row: 6, col: 7 },
          { row: 7, col: 7 },
        ],
        why: 'ALREADY_CUT',
      },
    ])
  })

  it('blockt einen Schnitt, der das Brett in zwei Teile zerlegt', () => {
    const letters = ['B', 'E', 'H', 'A', 'U', 'S', 'E', 'N']
    const board = applyMove(createEmptyBoard(), {
      placements: letters.map((letter, index) => place(7, 3 + index, letter)),
    })
    const state = game({
      scythes: true,
      board,
      history: [
        playEntry(
          'computer',
          [place(7, 5, 'H'), place(7, 6, 'A'), place(7, 7, 'U'), place(7, 8, 'S')],
          'HAUS',
          'across',
          6,
        ),
      ],
    })
    expect(scytheOptions(state, dictionary('BE', 'EN', 'HAUS', 'BEHAUSEN')).blocked).toEqual([
      {
        targetIndex: 0,
        word: 'HAUS',
        cells: [5, 6, 7, 8].map((col) => ({ row: 7, col })),
        why: 'BREAKS_BOARD',
      },
    ])
  })

  it('prüft das Restwort, das nach dem Verlängern von HAUS zu HAUSES übrig bleibt', () => {
    const letters = ['H', 'A', 'U', 'S', 'E', 'S']
    const board = applyMove(createEmptyBoard(), {
      placements: letters.map((letter, index) => place(7, 7 + index, letter)),
    })
    const state = game({
      scythes: true,
      board,
      history: [
        playEntry(
          'computer',
          [place(7, 7, 'H'), place(7, 8, 'A'), place(7, 9, 'U'), place(7, 10, 'S')],
          'HAUS',
          'across',
          15,
        ),
      ],
    })
    expect(scytheOptions(state, dictionary('HAUS', 'HAUSES')).blocked[0]?.why).toBe('BREAKS_BOARD')
    expect(scytheOptions(state, dictionary('HAUS', 'HAUSES', 'ES')).targets).toEqual([
      {
        targetIndex: 0,
        word: 'HAUS',
        cells: [7, 8, 9, 10].map((col) => ({ row: 7, col })),
        removed: [7, 8, 9, 10].map((col) => ({ row: 7, col })),
        kept: [],
        penalty: 15,
      },
    ])
  })

  it('nimmt bei fehlenden cells die Felder der Platzierungen', () => {
    const board = applyMove(createEmptyBoard(), {
      placements: [place(7, 7, 'H'), place(7, 8, 'I'), place(7, 9, 'S')],
    })
    const entry = playEntry('computer', [place(7, 8, 'I'), place(7, 9, 'S')], 'HIS', 'across', 5, [
      { row: 7, col: 7 },
      { row: 7, col: 8 },
      { row: 7, col: 9 },
    ])
    delete (entry.score.words[0] as { cells?: unknown }).cells
    const state = game({ scythes: true, board, history: [entry] })
    expect(scytheOptions(state, dictionary('HIS', 'H')).targets[0]?.cells).toEqual([
      { row: 7, col: 8 },
      { row: 7, col: 9 },
    ])
  })

  it('listet nur Züge des Gegners und ist ohne Variante oder nach dem Ende leer', () => {
    const history: TurnRecord[] = [
      playEntry('human', [place(7, 7, 'H'), place(7, 8, 'I')], 'HI', 'across', 4),
      playEntry('computer', [place(7, 9, 'N')], 'HIN', 'across', 3, [
        { row: 7, col: 7 },
        { row: 7, col: 8 },
        { row: 7, col: 9 },
      ]),
    ]
    const board = applyMove(createEmptyBoard(), {
      placements: [place(7, 7, 'H'), place(7, 8, 'I'), place(7, 9, 'N')],
    })
    const active = game({
      scythes: true,
      board,
      history,
      players: {
        human: { rack: ['A'], score: 0 },
        computer: { rack: ['E'], score: 0 },
      },
    })
    const dict = dictionary('HI', 'HIN')
    expect(scytheOptions(active, dict).targets.map((entry) => entry.targetIndex)).toEqual([1])
    expect(scytheOptions(active, dict).blocked).toEqual([])

    const computerTurn = { ...active, turn: 'computer' as const }
    expect(scytheOptions(computerTurn, dict).targets.map((entry) => entry.targetIndex)).toEqual([0])

    expect(scytheOptions({ ...active, scythes: false }, dict)).toEqual({ targets: [], blocked: [] })
    const legacy = structuredClone(active)
    delete legacy.scythes
    expect(scytheOptions(legacy, dict)).toEqual({ targets: [], blocked: [] })
    expect(
      scytheOptions(
        {
          ...active,
          result: { reason: 'STALLED', adjustments: { human: 0, computer: 0 }, winner: 'draw' },
        },
        dict,
      ),
    ).toEqual({ targets: [], blocked: [] })
  })
})

describe('useScythe', () => {
  function readyToCut(): { state: GameState; dict: Dictionary } {
    const dict = dictionary('AE', 'IJ')
    const played = must(
      playMove(
        game({
          scythes: true,
          bag: ['B', 'C', 'D', 'F', 'G', 'H', 'I', 'J'],
          scorelessTurns: 3,
          players: {
            human: { rack: [BLANK, 'E', 'N', 'S', 'T', 'U', 'R'], score: 0 },
            computer: { rack: [SCYTHE, 'A', 'B', 'C', 'D', 'F', 'G'], score: 5 },
          },
        }),
        { placements: [place(7, 7, 'A', true), place(7, 8, 'E')] },
        dict,
      ),
    )
    return {
      dict,
      state: {
        ...played,
        players: {
          ...played.players,
          human: { rack: played.players.human.rack, score: 1 },
        },
      },
    }
  }

  it('lehnt in der Reihenfolge Spielende, fehlende Sense, ungültiges Ziel ab', () => {
    const { state, dict } = readyToCut()
    const ended = {
      ...state,
      result: { reason: 'OUT' as const, adjustments: { human: 0, computer: 0 }, winner: 'draw' as const },
      players: {
        ...state.players,
        computer: { rack: ['A'], score: 5 },
      },
    }
    expect(useScythe(ended, 0, dict)).toEqual({ ok: false, reason: { code: 'GAME_OVER' } })

    expect(useScythe({ ...state, scythes: false }, 0, dict)).toEqual({
      ok: false,
      reason: { code: 'NO_SCYTHE' },
    })
    const legacy = structuredClone(state)
    delete legacy.scythes
    expect(useScythe(legacy, 0, dict)).toEqual({ ok: false, reason: { code: 'NO_SCYTHE' } })
    expect(
      useScythe(
        {
          ...state,
          players: {
            ...state.players,
            computer: { rack: ['A', 'B', 'C', 'D', 'F', 'G', 'E'], score: 5 },
          },
        },
        0,
        dict,
      ),
    ).toEqual({ ok: false, reason: { code: 'NO_SCYTHE' } })

    const before = structuredClone(state)
    expect(useScythe(state, 3, dict, () => 0)).toEqual({
      ok: false,
      reason: { code: 'SCYTHE_TARGET_INVALID' },
    })
    expect(useScythe(state, -1, dict)).toEqual({
      ok: false,
      reason: { code: 'SCYTHE_TARGET_INVALID' },
    })
    expect(state).toEqual(before)
  })

  it('nimmt den Zug vom Brett, zieht Punkte ab und lässt die Eingabe unverändert', () => {
    const { state, dict } = readyToCut()
    const before = structuredClone(state)
    const result = useScythe(state, 0, dict, () => 0)
    expect(state).toEqual(before)
    const next = must(result)

    expect(getTile(next.board, 7, 7)).toBeNull()
    expect(getTile(next.board, 7, 8)).toBeNull()
    expect(next.players.human.score).toBe(-1)
    expect(next.players.computer.score).toBe(5)
    expect(next.scorelessTurns).toBe(0)
    expect(next.turn).toBe('human')
    expect(next.result).toBeNull()
    expect(next.players.computer.rack).toHaveLength(7)
    expect(next.players.computer.rack).not.toContain(SCYTHE)

    const returned = shuffle([...before.bag, BLANK, 'E'], () => 0)
    const drawn = drawTiles(returned, 1)
    expect(next.bag).toEqual(drawn.bag)
    expect(next.players.computer.rack).toEqual(['A', 'B', 'C', 'D', 'F', 'G', ...drawn.drawn])
    expect([...next.bag, ...next.players.computer.rack]).toContain(BLANK)

    expect(next.history).toHaveLength(2)
    expect(next.history[0]).not.toBe(state.history[0])
    expect(next.history[0]).toMatchObject({ type: 'play', scythed: true })
    expect(state.history[0]).not.toHaveProperty('scythed')
    expect(next.history[1]).toEqual({
      type: 'scythe',
      player: 'computer',
      targetIndex: 0,
      word: 'AE',
      removed: [place(7, 7, 'A', true), place(7, 8, 'E')],
      kept: [],
      penalty: 2,
    })
    expect(JSON.parse(JSON.stringify(next))).toEqual(next)
  })

  it('verlangt nach einem leeren Brett wieder das Mittelfeld', () => {
    const { state, dict } = readyToCut()
    const next = must(useScythe(state, 0, dict, () => 0))
    expect(next.board.every((cell) => cell === null)).toBe(true)
    expect(playMove(next, { placements: [place(0, 0, 'N'), place(0, 1, 'S')] }, dict)).toEqual({
      ok: false,
      reason: { code: 'FIRST_MOVE_CENTER' },
    })
    const again = must(playMove(next, { placements: [place(7, 7, 'I'), place(7, 8, 'J')] }, dict))
    expect(getTile(again.board, 7, 7)).toEqual({ letter: 'I', blank: false })
  })

  it('lässt einen gesensten Zug kein zweites Mal zu', () => {
    const { state, dict } = readyToCut()
    const next = must(useScythe(state, 0, dict, () => 0))
    const passed = must(passTurn(next))
    const retry = {
      ...passed,
      players: {
        ...passed.players,
        computer: {
          rack: [SCYTHE, ...passed.players.computer.rack.filter((tile) => tile !== SCYTHE)].slice(0, 7),
          score: passed.players.computer.score,
        },
      },
    }
    expect(scytheOptions(retry, dict).blocked).toContainEqual(
      expect.objectContaining({ targetIndex: 0, why: 'ALREADY_CUT' }),
    )
    expect(useScythe(retry, 0, dict, () => 0)).toEqual({
      ok: false,
      reason: { code: 'SCYTHE_TARGET_INVALID' },
    })
  })

  it('beendet nach passTurn mit OUT, wenn die Sense der letzte Stein war und der Beutel leer ist', () => {
    const state = game({
      scythes: true,
      bag: [],
      scorelessTurns: 3,
      players: {
        human: { rack: [SCYTHE], score: 4 },
        computer: { rack: ['Q', BLANK], score: 20 },
      },
    })
    const next = must(passTurn(state))
    expect(next.players.human.rack).toEqual([])
    expect(next.bag).toEqual([])
    expect(next.players.computer.rack).toEqual(['Q', BLANK])
    expect(next.players.human.score).toBe(14)
    expect(next.players.computer.score).toBe(10)
    expect(next.scorelessTurns).toBe(4)
    expect(next.result).toEqual({
      reason: 'OUT',
      adjustments: { human: 10, computer: -10 },
      winner: 'human',
    })
  })

  it('füllt nach useScythe aus den zurückgelegten Steinen, statt bei leerem Beutel auszusteigen', () => {
    // Die Sense ist der letzte Stein und der Beutel ist leer. Die genommenen
    // Steine gehen aber zuerst zurück und werden gezogen, deshalb kein OUT.
    const dict = dictionary('HI')
    const state = game({
      scythes: true,
      bag: [],
      turn: 'computer',
      board: applyMove(createEmptyBoard(), {
        placements: [place(7, 7, 'H'), place(7, 8, 'I')],
      }),
      players: {
        human: { rack: ['Q'], score: 6 },
        computer: { rack: [SCYTHE], score: 0 },
      },
      history: [playEntry('human', [place(7, 7, 'H'), place(7, 8, 'I')], 'HI', 'across', 6)],
    })
    const next = must(useScythe(state, 0, dict, () => 0))
    expect(next.result).toBeNull()
    expect(next.players.computer.rack).toEqual(['I', 'H'])
    expect(next.bag).toEqual([])
    expect(next.players.human.score).toBe(0)
    expect(next.turn).toBe('human')
    expect(getTile(next.board, 7, 7)).toBeNull()
  })

  it('lässt beide Sensen des Spielers verfallen', () => {
    const dict = dictionary('HI')
    const state = game({
      scythes: true,
      bag: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'K'],
      turn: 'computer',
      board: applyMove(createEmptyBoard(), {
        placements: [place(7, 7, 'H'), place(7, 8, 'I')],
      }),
      players: {
        human: { rack: ['Q'], score: 8 },
        computer: { rack: [SCYTHE, SCYTHE, 'N', 'S', 'T', 'U', 'R'], score: 1 },
      },
      history: [playEntry('human', [place(7, 7, 'H'), place(7, 8, 'I')], 'HI', 'across', 4)],
    })
    const next = must(useScythe(state, 0, dict, () => 0))
    expect(next.players.computer.rack).toHaveLength(7)
    expect(next.players.computer.rack).not.toContain(SCYTHE)
    expect(next.bag).not.toContain(SCYTHE)
    expect(next.scorelessTurns).toBe(0)
  })
})

describe('Regression ohne Sensen', () => {
  it('spielt mit scythes false denselben Zustand wie ein Stand ohne das Feld', () => {
    const withField = newGame({ difficulty: 'easy', rng: () => 0, scythes: false })
    const legacy = structuredClone(withField)
    delete legacy.scythes
    const humanTiles = withField.players.human.rack.slice(0, 2)
    const computerTiles = withField.players.computer.rack.slice(0, 2)
    const opening = face(humanTiles[0] ?? 'A') + face(humanTiles[1] ?? 'A')
    const extended = opening + face(computerTiles[0] ?? 'A') + face(computerTiles[1] ?? 'A')
    const dict = dictionary(opening, extended)

    const run = (start: GameState): GameState => {
      let current = must(
        playMove(
          start,
          {
            placements: [
              placementFrom(humanTiles[0] ?? 'A', 7, 7),
              placementFrom(humanTiles[1] ?? 'A', 7, 8),
            ],
          },
          dict,
        ),
      )
      current = must(passTurn(current))
      const humanTile = current.players.human.rack[0]
      if (humanTile === undefined) throw new Error('leere Bank')
      current = must(exchangeTiles(current, [humanTile], () => 0))
      current = must(
        playMove(
          current,
          {
            placements: [
              placementFrom(computerTiles[0] ?? 'A', 7, 9),
              placementFrom(computerTiles[1] ?? 'A', 7, 10),
            ],
          },
          dict,
        ),
      )
      current = must(passTurn(current))
      const computerTile = current.players.computer.rack[0]
      if (computerTile === undefined) throw new Error('leere Bank')
      return must(exchangeTiles(current, [computerTile], () => 0))
    }

    const left = run(withField)
    const right = run(legacy)
    expect(left.history.map((entry) => entry.type)).toEqual([
      'play',
      'pass',
      'exchange',
      'play',
      'pass',
      'exchange',
    ])
    expect(left.scythes).toBe(false)
    expect(right.scythes).toBeUndefined()
    const without = (state: GameState): GameState => {
      const copy = structuredClone(state)
      delete copy.scythes
      return copy
    }
    expect(without(left)).toEqual(without(right))
  })
})
