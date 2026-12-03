import { drawTiles, createBag, shuffle } from './bag.ts'
import { applyMove, createEmptyBoard, LETTER_VALUES } from './board.ts'
import { scoreMove } from './score.ts'
import {
  BLANK,
  MAX_SCORELESS_TURNS,
  MIN_BAG_FOR_EXCHANGE,
  RACK_SIZE,
} from './types.ts'
import type {
  ActionResult,
  Dictionary,
  Difficulty,
  GameResult,
  GameState,
  Move,
  PlayerId,
  PlayerState,
  Rng,
  ScytheOptions,
  Tile,
  TurnRecord,
} from './types.ts'
import { validateMove } from './validate.ts'

/**
 * Neues Spiel. Der Mensch zieht zuerst sieben Steine, danach der Computer.
 * `firstPlayer` legt nur fest, wer beginnt.
 */
export function newGame(options: {
  difficulty: Difficulty
  firstPlayer?: PlayerId
  rng?: Rng
  /** Variante „Mit Sensen“. Umsetzung in Paket E1. */
  scythes?: boolean
}): GameState {
  const human = drawTiles(createBag(options.rng), RACK_SIZE)
  const computer = drawTiles(human.bag, RACK_SIZE)
  return {
    board: createEmptyBoard(),
    bag: computer.bag,
    players: {
      human: { rack: human.drawn, score: 0 },
      computer: { rack: computer.drawn, score: 0 },
    },
    turn: options.firstPlayer ?? 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: options.difficulty,
    result: null,
  }
}

export function otherPlayer(player: PlayerId): PlayerId {
  return player === 'human' ? 'computer' : 'human'
}

/** `null`, wenn ein Stein fehlt. `blank` verbraucht `'?'`, sonst den Buchstaben. */
export function rackAfterMove(rack: readonly Tile[], move: Move): Tile[] | null {
  const needed = move.placements.map((placement) => (placement.blank ? BLANK : placement.letter))
  return takeTiles(rack, needed)
}

export function playMove(state: GameState, move: Move, dict: Dictionary): ActionResult {
  if (state.result !== null) return { ok: false, reason: { code: 'GAME_OVER' } }
  const player = state.turn
  const kept = rackAfterMove(state.players[player].rack, move)
  if (kept === null) return { ok: false, reason: { code: 'TILES_NOT_IN_RACK' } }
  const validation = validateMove(state.board, move, dict)
  if (!validation.ok) return { ok: false, reason: validation.reason }

  const score = scoreMove(validation.words)
  // Auffüllen auf sieben, nicht nur Ersatz der gelegten Steine.
  const drawn = drawTiles(state.bag, RACK_SIZE - kept.length)
  const rack = kept.concat(drawn.drawn)
  let players = withPlayer(state.players, player, {
    rack,
    score: state.players[player].score + score.total,
  })
  let result: GameResult | null = null
  if (rack.length === 0 && drawn.bag.length === 0) {
    const settled = applyOut(players, player)
    players = settled.players
    result = settled.result
  }

  return {
    ok: true,
    state: {
      board: applyMove(state.board, move),
      bag: drawn.bag,
      players,
      turn: otherPlayer(player),
      history: [...state.history, { type: 'play', player, move: cloneMove(move), score }],
      scorelessTurns: 0,
      difficulty: state.difficulty,
      result,
    },
  }
}

export function exchangeTiles(state: GameState, tiles: Tile[], rng?: Rng): ActionResult {
  if (state.result !== null) return { ok: false, reason: { code: 'GAME_OVER' } }
  if (tiles.length === 0) return { ok: false, reason: { code: 'NO_TILES' } }
  const player = state.turn
  const kept = takeTiles(state.players[player].rack, tiles)
  if (kept === null) return { ok: false, reason: { code: 'TILES_NOT_IN_RACK' } }
  if (state.bag.length < MIN_BAG_FOR_EXCHANGE) {
    return { ok: false, reason: { code: 'BAG_TOO_SMALL' } }
  }

  const drawn = drawTiles(state.bag, tiles.length)
  // Argumentreihenfolge ans Ende des Rests, danach mischen. Gezogene Steine bleiben draußen.
  const bag = shuffle(drawn.bag.concat(tiles), rng)
  const players = withPlayer(state.players, player, {
    rack: kept.concat(drawn.drawn),
    score: state.players[player].score,
  })
  return {
    ok: true,
    state: scorelessStep(state, { type: 'exchange', player, count: tiles.length }, players, bag),
  }
}

export function passTurn(state: GameState): ActionResult {
  if (state.result !== null) return { ok: false, reason: { code: 'GAME_OVER' } }
  const player = state.turn
  return {
    ok: true,
    state: scorelessStep(state, { type: 'pass', player }, state.players, state.bag),
  }
}

function scorelessStep(
  state: GameState,
  record: TurnRecord,
  players: Record<PlayerId, PlayerState>,
  bag: Tile[],
): GameState {
  return endIfStalled({
    board: state.board,
    bag,
    players,
    turn: otherPlayer(state.turn),
    history: [...state.history, record],
    scorelessTurns: state.scorelessTurns + 1,
    difficulty: state.difficulty,
    result: null,
  })
}

function endIfStalled(state: GameState): GameState {
  if (state.scorelessTurns < MAX_SCORELESS_TURNS) return state
  const humanAdj = penalty(state.players.human.rack)
  const computerAdj = penalty(state.players.computer.rack)
  const players: Record<PlayerId, PlayerState> = {
    human: { rack: state.players.human.rack, score: state.players.human.score + humanAdj },
    computer: {
      rack: state.players.computer.rack,
      score: state.players.computer.score + computerAdj,
    },
  }
  return {
    ...state,
    players,
    result: {
      reason: 'STALLED',
      adjustments: { human: humanAdj, computer: computerAdj },
      winner: winnerOf(players),
    },
  }
}

/** Gegnerische Reststeine: dem Gegner abziehen, dem aussteigenden Spieler gutschreiben. */
function applyOut(
  players: Record<PlayerId, PlayerState>,
  player: PlayerId,
): { players: Record<PlayerId, PlayerState>; result: GameResult } {
  const opponent = otherPlayer(player)
  const bonus = rackValue(players[opponent].rack)
  const debit = bonus === 0 ? 0 : -bonus
  const next = withPlayer(
    withPlayer(players, player, {
      rack: players[player].rack,
      score: players[player].score + bonus,
    }),
    opponent,
    {
      rack: players[opponent].rack,
      score: players[opponent].score + debit,
    },
  )
  const adjustments: Record<PlayerId, number> =
    player === 'human' ? { human: bonus, computer: debit } : { human: debit, computer: bonus }
  return {
    players: next,
    result: { reason: 'OUT', adjustments, winner: winnerOf(next) },
  }
}

function withPlayer(
  players: Record<PlayerId, PlayerState>,
  player: PlayerId,
  next: PlayerState,
): Record<PlayerId, PlayerState> {
  return {
    human: player === 'human' ? next : players.human,
    computer: player === 'computer' ? next : players.computer,
  }
}

function winnerOf(players: Record<PlayerId, PlayerState>): PlayerId | 'draw' {
  if (players.human.score === players.computer.score) return 'draw'
  return players.human.score > players.computer.score ? 'human' : 'computer'
}

function rackValue(rack: readonly Tile[]): number {
  let sum = 0
  for (const tile of rack) sum += LETTER_VALUES[tile] ?? 0
  return sum
}

function penalty(rack: readonly Tile[]): number {
  const value = rackValue(rack)
  return value === 0 ? 0 : -value
}

function takeTiles(rack: readonly Tile[], tiles: readonly Tile[]): Tile[] | null {
  const remaining = rack.slice()
  for (const tile of tiles) {
    const index = remaining.indexOf(tile)
    if (index < 0) return null
    remaining.splice(index, 1)
  }
  return remaining
}

function cloneMove(move: Move): Move {
  return {
    placements: move.placements.map((placement) => ({
      row: placement.row,
      col: placement.col,
      letter: placement.letter,
      blank: placement.blank,
    })),
  }
}

/**
 * Platzhalter bis Paket E1. Vertrag: docs/CONTRACT.md, Abschnitt „Die Sense“.
 */
export function scytheOptions(_state: GameState, _dict: Dictionary): ScytheOptions {
  return { targets: [], blocked: [] }
}

export function useScythe(
  state: GameState,
  _targetIndex: number,
  _dict: Dictionary,
  _rng?: Rng,
): ActionResult {
  if (state.result !== null) return { ok: false, reason: { code: 'GAME_OVER' } }
  return { ok: false, reason: { code: 'NO_SCYTHE' } }
}
