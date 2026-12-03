import type { Difficulty, GameState } from '../engine/types.ts'

export const GAME_STORAGE_KEY = 'cribble.game.v1'
export const DIFFICULTY_STORAGE_KEY = 'cribble.difficulty.v1'
// v2: Der Standard ist seitdem „ohne Sensen“; alte Einträge aus v1 gelten nicht mehr.
export const SCYTHES_STORAGE_KEY = 'cribble.scythes.v2'

export function saveGame(storage: Storage, game: GameState): void {
  storage.setItem(GAME_STORAGE_KEY, JSON.stringify(game))
}

export function loadGame(storage: Storage): GameState | null {
  const raw = storage.getItem(GAME_STORAGE_KEY)
  if (raw === null) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isGameState(parsed)) return null
    return parsed
  } catch {
    return null
  }
}

export function clearGame(storage: Storage): void {
  storage.removeItem(GAME_STORAGE_KEY)
}

export function saveDifficulty(storage: Storage, difficulty: Difficulty): void {
  storage.setItem(DIFFICULTY_STORAGE_KEY, difficulty)
}

export function loadDifficulty(storage: Storage): Difficulty {
  const raw = storage.getItem(DIFFICULTY_STORAGE_KEY)
  if (raw === 'easy' || raw === 'medium' || raw === 'hard') return raw
  return 'easy'
}

export function saveScythes(storage: Storage, value: boolean): void {
  storage.setItem(SCYTHES_STORAGE_KEY, value ? '1' : '0')
}

/** Standard: ohne Sensen. */
export function loadScythes(storage: Storage): boolean {
  return storage.getItem(SCYTHES_STORAGE_KEY) === '1'
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false
  if (!isBoard(value.board)) return false
  if (!isRecord(value.players)) return false
  if (!isPlayer(value.players.human) || !isPlayer(value.players.computer)) return false
  if (value.turn !== 'human' && value.turn !== 'computer') return false
  if (!isStringList(value.bag)) return false
  if (!Array.isArray(value.history) || !value.history.every(isTurnRecord)) return false
  if (!isDifficulty(value.difficulty)) return false
  if (typeof value.scorelessTurns !== 'number') return false
  if (!isResult(value.result)) return false
  if (value.scythes !== undefined && typeof value.scythes !== 'boolean') return false
  return true
}

function isBoard(value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== 225) return false
  return value.every(isCell)
}

function isCell(value: unknown): boolean {
  if (value === null) return true
  if (!isRecord(value)) return false
  return typeof value.letter === 'string' && typeof value.blank === 'boolean'
}

function isPlayer(value: unknown): boolean {
  if (!isRecord(value)) return false
  return isStringList(value.rack) && typeof value.score === 'number'
}

function isTurnRecord(value: unknown): boolean {
  if (!isRecord(value)) return false
  if (value.player !== 'human' && value.player !== 'computer') return false
  if (value.type === 'pass') return true
  if (value.type === 'exchange') return typeof value.count === 'number'
  if (value.type === 'scythe') {
    return (
      typeof value.targetIndex === 'number' &&
      typeof value.word === 'string' &&
      typeof value.penalty === 'number' &&
      Array.isArray(value.removed) &&
      value.removed.every(isPlacement) &&
      Array.isArray(value.kept)
    )
  }
  if (value.type !== 'play') return false
  if (!isRecord(value.move) || !Array.isArray(value.move.placements)) return false
  if (!value.move.placements.every(isPlacement)) return false
  if (!isRecord(value.score) || typeof value.score.total !== 'number') return false
  if (typeof value.score.bingoBonus !== 'number' || !Array.isArray(value.score.words)) return false
  return value.score.words.every(
    (word) => isRecord(word) && typeof word.text === 'string',
  )
}

function isPlacement(value: unknown): boolean {
  if (!isRecord(value)) return false
  return (
    typeof value.row === 'number' &&
    typeof value.col === 'number' &&
    typeof value.letter === 'string' &&
    typeof value.blank === 'boolean'
  )
}

function isResult(value: unknown): boolean {
  if (value === null) return true
  if (!isRecord(value)) return false
  if (value.reason !== 'OUT' && value.reason !== 'STALLED') return false
  if (value.winner !== 'human' && value.winner !== 'computer' && value.winner !== 'draw') {
    return false
  }
  if (!isRecord(value.adjustments)) return false
  return typeof value.adjustments.human === 'number' && typeof value.adjustments.computer === 'number'
}

function isDifficulty(value: unknown): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard'
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
