import { drawTiles, createBag, shuffle } from './bag.ts'
import { applyMove, cellIndex, createEmptyBoard, getTile, inBounds, LETTER_VALUES } from './board.ts'
import { scoreMove } from './score.ts'
import {
  BLANK,
  BOARD_SIZE,
  MAX_SCORELESS_TURNS,
  MIN_BAG_FOR_EXCHANGE,
  RACK_SIZE,
  SCYTHE,
  SCYTHE_COUNT,
} from './types.ts'
import type {
  ActionResult,
  Board,
  Cell,
  Dictionary,
  Difficulty,
  Direction,
  GameResult,
  GameState,
  Move,
  Placement,
  PlayerId,
  PlayerState,
  Rng,
  ScytheBlock,
  ScytheOptions,
  Tile,
  TurnRecord,
} from './types.ts'
import { validateMove } from './validate.ts'

type PlayRecord = Extract<TurnRecord, { type: 'play' }>

/**
 * Neues Spiel. Der Mensch zieht zuerst sieben Steine, danach der Computer.
 * `firstPlayer` legt nur fest, wer beginnt.
 * Mit `scythes` kommen danach zwei Sensen in den Beutel; der Beutel wird erneut gemischt.
 */
export function newGame(options: {
  difficulty: Difficulty
  firstPlayer?: PlayerId
  rng?: Rng
  /** Variante „Mit Sensen“. */
  scythes?: boolean
}): GameState {
  const human = drawTiles(createBag(options.rng), RACK_SIZE)
  const computer = drawTiles(human.bag, RACK_SIZE)
  const scythes = options.scythes === true
  const scytheTiles = Array.from({ length: SCYTHE_COUNT }, () => SCYTHE)
  return {
    board: createEmptyBoard(),
    bag: scythes ? shuffle(computer.bag.concat(scytheTiles), options.rng) : computer.bag,
    players: {
      human: { rack: human.drawn, score: 0 },
      computer: { rack: computer.drawn, score: 0 },
    },
    turn: options.firstPlayer ?? 'human',
    history: [],
    scorelessTurns: 0,
    difficulty: options.difficulty,
    result: null,
    scythes,
  }
}

export function otherPlayer(player: PlayerId): PlayerId {
  return player === 'human' ? 'computer' : 'human'
}

/** Liegt mindestens eine Sense auf der Bank? */
export function hasScythe(rack: readonly Tile[]): boolean {
  return rack.includes(SCYTHE)
}

/**
 * `null`, wenn ein Stein fehlt. `blank` verbraucht `'?'`, sonst den Buchstaben.
 * Eine Sense ist kein Buchstabe und lässt sich nicht legen.
 */
export function rackAfterMove(rack: readonly Tile[], move: Move): Tile[] | null {
  const needed: Tile[] = []
  for (const placement of move.placements) {
    const tile = placement.blank ? BLANK : placement.letter
    if (tile === SCYTHE) return null
    needed.push(tile)
  }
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
  // Sensen, die schon zu Zugbeginn auf der Bank lagen, verlassen das Spiel.
  // Aufgefüllt wird die Bank ohne diese Sensen.
  const remaining = state.scythes === true ? withoutScythes(kept) : kept
  const drawn = drawTiles(state.bag, RACK_SIZE - remaining.length)
  const rack = remaining.concat(drawn.drawn)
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
    state: stamp(state, {
      board: applyMove(state.board, move),
      bag: drawn.bag,
      players,
      turn: otherPlayer(player),
      history: [...state.history, { type: 'play', player, move: cloneMove(move), score }],
      scorelessTurns: 0,
      difficulty: state.difficulty,
      result,
    }),
  }
}

export function exchangeTiles(state: GameState, tiles: Tile[], rng?: Rng): ActionResult {
  if (state.result !== null) return { ok: false, reason: { code: 'GAME_OVER' } }
  if (tiles.length === 0) return { ok: false, reason: { code: 'NO_TILES' } }
  const player = state.turn
  // Sensen lassen sich nicht tauschen, auch wenn sie auf der Bank liegen.
  if (state.scythes === true && tiles.some((tile) => tile === SCYTHE)) {
    return { ok: false, reason: { code: 'TILES_NOT_IN_RACK' } }
  }
  const kept = takeTiles(state.players[player].rack, tiles)
  if (kept === null) return { ok: false, reason: { code: 'TILES_NOT_IN_RACK' } }
  if (state.bag.length < MIN_BAG_FOR_EXCHANGE) {
    return { ok: false, reason: { code: 'BAG_TOO_SMALL' } }
  }

  const expired = state.scythes === true ? countScythes(kept) : 0
  const remaining = expired > 0 ? withoutScythes(kept) : kept
  // Ersatz der getauschten Steine plus ein Stein je verfallener Sense.
  const drawn = drawTiles(state.bag, tiles.length + expired)
  const bag = shuffle(drawn.bag.concat(tiles), rng)
  const players = withPlayer(state.players, player, {
    rack: remaining.concat(drawn.drawn),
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
  if (state.scythes !== true) {
    return {
      ok: true,
      state: scorelessStep(state, { type: 'pass', player }, state.players, state.bag),
    }
  }
  const expired = countScythes(state.players[player].rack)
  const remaining = expired > 0 ? withoutScythes(state.players[player].rack) : state.players[player].rack
  const drawn = drawTiles(state.bag, expired)
  const players = withPlayer(state.players, player, {
    rack: remaining.concat(drawn.drawn),
    score: state.players[player].score,
  })
  return {
    ok: true,
    state: scorelessStep(state, { type: 'pass', player }, players, drawn.bag),
  }
}

/**
 * Züge des Gegners, die sich mit einer Sense nehmen lassen.
 * Prüft nicht, ob der Spieler am Zug eine Sense hält.
 */
export function scytheOptions(state: GameState, dict: Dictionary): ScytheOptions {
  if (state.scythes !== true || state.result !== null) return { targets: [], blocked: [] }
  const opponent = otherPlayer(state.turn)
  const targets: ScytheOptions['targets'] = []
  const blocked: ScytheOptions['blocked'] = []
  for (let index = 0; index < state.history.length; index++) {
    const entry = state.history[index]
    if (entry === undefined || entry.type !== 'play' || entry.player !== opponent) continue
    const word = entry.score.words[0]?.text ?? ''
    const cells = mainCells(entry)
    const judged = judgePlay(state.board, entry, dict)
    if (judged.ok) {
      targets.push({
        targetIndex: index,
        word,
        cells,
        removed: judged.removed.map((placement) => ({ row: placement.row, col: placement.col })),
        kept: judged.kept.map((cell) => ({ row: cell.row, col: cell.col })),
        penalty: entry.score.total,
      })
    } else {
      blocked.push({ targetIndex: index, word, cells, why: judged.why })
    }
  }
  return { targets, blocked }
}

export function useScythe(
  state: GameState,
  targetIndex: number,
  dict: Dictionary,
  rng?: Rng,
): ActionResult {
  if (state.result !== null) return { ok: false, reason: { code: 'GAME_OVER' } }
  const player = state.turn
  if (state.scythes !== true || !hasScythe(state.players[player].rack)) {
    return { ok: false, reason: { code: 'NO_SCYTHE' } }
  }
  const target = scytheOptions(state, dict).targets.find((candidate) => candidate.targetIndex === targetIndex)
  const entry = state.history[targetIndex]
  if (target === undefined || entry === undefined || entry.type !== 'play') {
    return { ok: false, reason: { code: 'SCYTHE_TARGET_INVALID' } }
  }
  const judged = judgePlay(state.board, entry, dict)
  if (!judged.ok) return { ok: false, reason: { code: 'SCYTHE_TARGET_INVALID' } }

  const board = removePlacements(state.board, judged.removed)
  const returned = judged.removed.map((placement) => (placement.blank ? BLANK : placement.letter))
  const shuffled = shuffle(state.bag.concat(returned), rng)
  const opponent = otherPlayer(player)
  const history: TurnRecord[] = state.history.map((item, index) => {
    if (index !== targetIndex || item.type !== 'play') return item
    return { ...item, scythed: true }
  })
  history.push({
    type: 'scythe',
    player,
    targetIndex,
    word: target.word,
    removed: judged.removed,
    kept: judged.kept,
    penalty: target.penalty,
  })
  let players = withPlayer(state.players, opponent, {
    rack: state.players[opponent].rack,
    score: state.players[opponent].score - target.penalty,
  })
  // Verfall erst nach dem Mischen, damit eine nachgezogene Sense liegen bleibt.
  const remaining = withoutScythes(state.players[player].rack)
  const drawn = drawTiles(shuffled, RACK_SIZE - remaining.length)
  players = withPlayer(players, player, {
    rack: remaining.concat(drawn.drawn),
    score: state.players[player].score,
  })
  let result: GameResult | null = null
  if (players[player].rack.length === 0 && drawn.bag.length === 0) {
    const settled = applyOut(players, player)
    players = settled.players
    result = settled.result
  }
  return {
    ok: true,
    state: stamp(state, {
      board,
      bag: drawn.bag,
      players,
      turn: opponent,
      history,
      scorelessTurns: 0,
      difficulty: state.difficulty,
      result,
    }),
  }
}

function scorelessStep(
  state: GameState,
  record: TurnRecord,
  players: Record<PlayerId, PlayerState>,
  bag: Tile[],
): GameState {
  const player = state.turn
  const next = stamp(state, {
    board: state.board,
    bag,
    players,
    turn: otherPlayer(player),
    history: [...state.history, record],
    scorelessTurns: state.scorelessTurns + 1,
    difficulty: state.difficulty,
    result: null,
  })
  // OUT schlägt STALLED, wenn beides zugleich zutrifft.
  if (players[player].rack.length === 0 && bag.length === 0) {
    const settled = applyOut(players, player)
    return { ...next, players: settled.players, result: settled.result }
  }
  return endIfStalled(next)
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

/** Alte Spielstände ohne das Feld bleiben ohne das Feld. */
function stamp(origin: GameState, next: GameState): GameState {
  if (origin.scythes === undefined) return next
  return { ...next, scythes: origin.scythes }
}

function withoutScythes(rack: readonly Tile[]): Tile[] {
  return rack.filter((tile) => tile !== SCYTHE)
}

function countScythes(rack: readonly Tile[]): number {
  let count = 0
  for (const tile of rack) if (tile === SCYTHE) count += 1
  return count
}

function judgePlay(
  board: Board,
  entry: PlayRecord,
  dict: Dictionary,
): { ok: true; removed: Placement[]; kept: Cell[] } | { ok: false; why: ScytheBlock } {
  if (entry.scythed === true) return { ok: false, why: 'ALREADY_CUT' }
  const direction = mainDirection(entry)
  const removed: Placement[] = []
  const kept: Cell[] = []
  for (const placement of entry.move.placements) {
    if (getTile(board, placement.row, placement.col) === null) continue
    if (hasCrossNeighbor(board, placement.row, placement.col, direction)) {
      kept.push({ row: placement.row, col: placement.col })
    } else {
      removed.push({
        row: placement.row,
        col: placement.col,
        letter: placement.letter,
        blank: placement.blank,
      })
    }
  }
  if (removed.length === 0) return { ok: false, why: 'NOTHING_TO_REMOVE' }
  if (!boardAllows(removePlacements(board, removed), dict)) {
    return { ok: false, why: 'BREAKS_BOARD' }
  }
  return { ok: true, removed, kept }
}

/** Quer zur Legerichtung: across oben/unten, down links/rechts. */
function hasCrossNeighbor(board: Board, row: number, col: number, direction: Direction): boolean {
  if (direction === 'across') {
    return getTile(board, row - 1, col) !== null || getTile(board, row + 1, col) !== null
  }
  return getTile(board, row, col - 1) !== null || getTile(board, row, col + 1) !== null
}

function mainDirection(entry: PlayRecord): Direction {
  const direction = entry.score.words[0]?.direction
  if (direction === 'across' || direction === 'down') return direction
  const anchor = entry.move.placements[0]
  if (anchor === undefined) return 'across'
  return entry.move.placements.every((placement) => placement.row === anchor.row) ? 'across' : 'down'
}

function mainCells(entry: PlayRecord): Cell[] {
  const cells = entry.score.words[0]?.cells
  if (cells !== undefined && cells.length > 0) {
    return cells.map((cell) => ({ row: cell.row, col: cell.col }))
  }
  return entry.move.placements.map((placement) => ({ row: placement.row, col: placement.col }))
}

function removePlacements(board: Board, placements: readonly Cell[]): Board {
  const next = board.slice()
  for (const placement of placements) {
    if (!inBounds(placement.row, placement.col)) continue
    next[cellIndex(placement.row, placement.col)] = null
  }
  return next
}

/** Leer, oder ein orthogonaler Zusammenhang und jedes Restwort steht im Wörterbuch. */
function boardAllows(board: Board, dict: Dictionary): boolean {
  const occupied: Cell[] = []
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (board[cellIndex(row, col)] !== null) occupied.push({ row, col })
    }
  }
  if (occupied.length === 0) return true
  if (!isConnected(board, occupied)) return false
  for (let row = 0; row < BOARD_SIZE; row++) {
    if (!runsAreWords(board, row, true, dict)) return false
  }
  for (let col = 0; col < BOARD_SIZE; col++) {
    if (!runsAreWords(board, col, false, dict)) return false
  }
  return true
}

function isConnected(board: Board, occupied: readonly Cell[]): boolean {
  const start = occupied[0]
  if (start === undefined) return true
  const seen = new Set<string>()
  const stack: Cell[] = [start]
  while (stack.length > 0) {
    const cell = stack.pop()
    if (cell === undefined) break
    const key = `${cell.row},${cell.col}`
    if (seen.has(key)) continue
    seen.add(key)
    const neighbors = [
      { row: cell.row - 1, col: cell.col },
      { row: cell.row + 1, col: cell.col },
      { row: cell.row, col: cell.col - 1 },
      { row: cell.row, col: cell.col + 1 },
    ]
    for (const neighbor of neighbors) {
      if (getTile(board, neighbor.row, neighbor.col) !== null) stack.push(neighbor)
    }
  }
  return seen.size === occupied.length
}

function runsAreWords(board: Board, fixed: number, across: boolean, dict: Dictionary): boolean {
  let word = ''
  for (let index = 0; index < BOARD_SIZE; index++) {
    const row = across ? fixed : index
    const col = across ? index : fixed
    const tile = board[cellIndex(row, col)]
    if (tile === null) {
      if (word.length >= 2 && !dict.has(word)) return false
      word = ''
    } else {
      word += tile.letter
    }
  }
  return word.length < 2 || dict.has(word)
}
