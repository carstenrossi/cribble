import { generateMoves } from './movegen.ts'
import { MIN_BAG_FOR_EXCHANGE, SCYTHE, VOCABULARY_LEVEL } from './types.ts'
import type {
  ComputerAction,
  Difficulty,
  GeneratedMove,
  Rng,
  ScytheTarget,
  Tile,
  Trie,
  WorkerRequest,
  WorkerResponse,
} from './types.ts'

/**
 * Wählt den Computerzug aus einer Kopie der Rangliste.
 * Absteigend nach Punkten; bei gleichem Punktstand bleibt die ursprüngliche
 * Reihenfolge (über den Index, nicht nur über die Stabilität von sort).
 * hard: Index 0. medium: [0, ceil(n/3)). easy: [floor(0.4*n), max(floor(0.4*n)+1, ceil(0.7*n))).
 * Ohne Zug: ganze Bank tauschen, wenn der Beutel groß genug und nicht leer ist, sonst passen.
 */
export function chooseAction(
  moves: GeneratedMove[],
  rack: readonly Tile[],
  bagSize: number,
  difficulty: Difficulty,
  rng?: Rng,
  scytheTargets?: readonly ScytheTarget[],
): ComputerAction {
  const random = rng ?? Math.random
  const ranking = rankByScore(moves)
  const cut = chooseScythe(scytheTargets ?? [], ranking[0]?.score ?? 0, difficulty, random)
  if (cut !== null) return { type: 'scythe', targetIndex: cut.targetIndex }
  if (moves.length === 0) {
    // Sensen lassen sich nicht tauschen.
    const tiles = rack.filter((tile) => tile !== SCYTHE)
    if (bagSize >= MIN_BAG_FOR_EXCHANGE && tiles.length > 0) {
      return { type: 'exchange', tiles }
    }
    return { type: 'pass' }
  }
  const index = chooseIndex(ranking.length, difficulty, random)
  const chosen = ranking[index]
  if (chosen === undefined) return { type: 'pass' }
  return { type: 'play', move: chosen.move }
}

/** Zug bei 25 % der absteigenden Rangliste: Index floor(0.25*(n-1)). Ohne Züge null. */
export function chooseHint(moves: GeneratedMove[]): GeneratedMove | null {
  if (moves.length === 0) return null
  const ranking = rankByScore(moves)
  return ranking[Math.floor(0.25 * (ranking.length - 1))] ?? null
}

/**
 * Synchrone Verarbeitung von bestMove und hint. init setzt voraus, dass der
 * Trie schon geladen ist; das Laden und die Warteschlange macht der Worker.
 */
export function handleRequest(request: WorkerRequest, trie: Trie): WorkerResponse {
  try {
    if (request.type === 'init') return { type: 'ready', wordCount: trie.wordCount }
    if (request.type === 'bestMove') {
      const moves = generateMoves(request.board, request.rack, trie, {
        maxLevel: VOCABULARY_LEVEL[request.difficulty],
      })
      return {
        type: 'bestMove',
        id: request.id,
        action: chooseAction(
          moves,
          request.rack,
          request.bagSize,
          request.difficulty,
          undefined,
          request.scytheTargets,
        ),
      }
    }
    for (const maxLevel of [0, 1, 2] as const) {
      const moves = generateMoves(request.board, request.rack, trie, { maxLevel })
      const hint = chooseHint(moves)
      if (hint !== null) return { type: 'hint', id: request.id, move: hint }
    }
    return { type: 'hint', id: request.id, move: null }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Der Zug konnte nicht berechnet werden'
    if (request.type === 'init') return { type: 'error', message }
    return { type: 'error', id: request.id, message }
  }
}

/** Ab so vielen Punkten lohnt sich die Sense für die Stufe „Mittel“. */
export const MEDIUM_SCYTHE_MIN = 15

/**
 * Leicht senst nie. Mittel in der Hälfte der Fälle, wenn das teuerste Ziel
 * mindestens MEDIUM_SCYTHE_MIN kostet. Schwer, wenn das teuerste Ziel mehr
 * kostet, als der beste eigene Zug bringt.
 */
function chooseScythe(
  targets: readonly ScytheTarget[],
  bestOwnScore: number,
  difficulty: Difficulty,
  random: Rng,
): ScytheTarget | null {
  if (difficulty === 'easy' || targets.length === 0) return null
  let best = targets[0] as ScytheTarget
  for (const target of targets) {
    if (target.penalty > best.penalty) best = target
  }
  if (difficulty === 'medium') {
    return best.penalty >= MEDIUM_SCYTHE_MIN && random() < 0.5 ? best : null
  }
  return best.penalty > bestOwnScore ? best : null
}

function rankByScore(moves: readonly GeneratedMove[]): GeneratedMove[] {
  return moves
    .map((move, index) => ({ move, index }))
    .sort((left, right) => right.move.score - left.move.score || left.index - right.index)
    .map((entry) => entry.move)
}

function chooseIndex(count: number, difficulty: Difficulty, random: Rng): number {
  if (difficulty === 'hard') return 0
  const start = difficulty === 'medium' ? 0 : Math.floor(0.4 * count)
  const end =
    difficulty === 'medium' ? Math.ceil(count / 3) : Math.max(start + 1, Math.ceil(0.7 * count))
  // Exklusives Ende, gedeckelt auf n. Für die Formel oben ist das bereits der Fall.
  const span = Math.max(1, Math.min(count, end) - start)
  return start + Math.min(span - 1, Math.floor(random() * span))
}
