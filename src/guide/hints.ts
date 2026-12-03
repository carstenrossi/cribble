import { isBoardEmpty } from '../engine/board.ts'
import { BLANK, MIN_BAG_FOR_EXCHANGE, SCYTHE } from '../engine/types.ts'
import type {
  GameState,
  RejectionReason,
  ScytheOptions,
  ScytheTarget,
  Tile,
  TurnRecord,
} from '../engine/types.ts'
import type { MovePreview } from '../ui/useGame.ts'
import type { AwkwardKind, ComputerNews, HintCopy } from './texts.ts'
import { hintTexts } from './texts.ts'

export interface HintContext {
  status: 'loading' | 'ready' | 'error'
  game: GameState
  preview: MovePreview
  lastRejection: RejectionReason | null
  thinking: boolean
  /** Steine, die in diesem Zug schon auf dem Brett liegen, aber noch nicht fest sind. */
  placedCount: number
  /** Steine der eigenen Bank, inklusive der gerade aufgelegten. */
  rack: readonly Tile[]
  /** Sensenmodus der Oberfläche. */
  scytheMode: 'off' | 'choosing' | 'confirming'
  /** Nur gesetzt, wenn du am Zug bist und eine Sense hältst. */
  scytheOptions: ScytheOptions | null
  /** Gewähltes Ziel, solange du das Sensen bestätigst. */
  scytheChosen: ScytheTarget | null
}

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U', 'Ä', 'Ö', 'Ü'])

export function currentHint(ctx: HintContext): HintCopy {
  if (ctx.status === 'loading') return hintTexts.loading()
  if (ctx.status === 'error') return hintTexts.error()
  if (ctx.game.result) return hintTexts.gameOver(ctx.game.result)
  if (ctx.thinking) return hintTexts.thinking()
  if (ctx.lastRejection) return hintTexts.rejected()
  if (ctx.scytheMode !== 'off') {
    return hintTexts.scytheMode(ctx.scytheMode, ctx.scytheOptions, ctx.scytheChosen)
  }

  const yours = isYourTurn(ctx)
  if (yours && ctx.placedCount > 0 && ctx.preview.kind === 'valid') {
    return hintTexts.valid(
      ctx.preview.words.map((word) => word.text),
      ctx.preview.score.total,
    )
  }
  if (yours && ctx.placedCount > 0 && ctx.preview.kind === 'invalid') {
    return hintTexts.invalid(ctx.preview.reason)
  }
  if (yours && ctx.placedCount === 0 && isBoardEmpty(ctx.game.board)) {
    return hintTexts.firstMove()
  }
  if (yours && ctx.placedCount === 0 && ctx.scytheOptions !== null) {
    return hintTexts.holdingScythe(ctx.scytheOptions)
  }

  const news = yours && ctx.placedCount === 0 ? lastComputerNews(ctx.game) : null
  if (news) return hintTexts.afterComputer(news)

  const awkward = yours ? awkwardKind(ctx.rack) : null
  if (awkward && ctx.game.bag.length >= MIN_BAG_FOR_EXCHANGE) {
    return hintTexts.awkward(awkward, MIN_BAG_FOR_EXCHANGE)
  }
  if (ctx.game.bag.length > 0 && ctx.game.bag.length < MIN_BAG_FOR_EXCHANGE) {
    return hintTexts.lowBag(ctx.game.bag.length)
  }
  if (ctx.game.bag.length === 0) return hintTexts.emptyBag()
  if (yours) return hintTexts.general()
  return hintTexts.computerTurn()
}

function isYourTurn(ctx: HintContext): boolean {
  return (
    ctx.status === 'ready' &&
    ctx.game.turn === 'human' &&
    ctx.game.result === null &&
    !ctx.thinking
  )
}

function lastComputerNews(game: GameState): ComputerNews | null {
  const last = game.history[game.history.length - 1]
  if (!last || last.player !== 'computer') return null
  return newsFrom(last)
}

function newsFrom(record: TurnRecord): ComputerNews {
  if (record.type === 'exchange') return { type: 'exchange', count: record.count }
  if (record.type === 'pass') return { type: 'pass' }
  if (record.type === 'scythe') {
    return {
      type: 'scythe',
      word: record.word,
      penalty: record.penalty,
      removed: record.removed.length,
      kept: record.kept.length,
    }
  }
  return {
    type: 'play',
    words: record.score.words.map((word) => word.text),
    points: record.score.total,
  }
}

/**
 * Bank ohne Vokal, ohne Mitlaut, oder ein Buchstabe mindestens dreimal.
 * Joker und Sense zählen weder als Vokal noch als Mitlaut.
 */
function awkwardKind(rack: readonly Tile[]): AwkwardKind | null {
  if (rack.length === 0) return null
  let vowels = 0
  let consonants = 0
  const counts = new Map<string, number>()
  for (const tile of rack) {
    if (tile === BLANK || tile === SCYTHE) continue
    if (VOWELS.has(tile)) vowels += 1
    else consonants += 1
    counts.set(tile, (counts.get(tile) ?? 0) + 1)
  }
  if (vowels === 0 && consonants === 0) return null
  if (vowels === 0) return 'vowel'
  if (consonants === 0) return 'consonant'
  for (const count of counts.values()) {
    if (count >= 3) return 'repeat'
  }
  return null
}

/** Höchster Abzug aus den Zielen. null, wenn es kein Ziel gibt. Rechnet die Punkte nicht neu. */
export function highestScythePenalty(options: ScytheOptions | null): number | null {
  if (options === null || options.targets.length === 0) return null
  let best = options.targets[0]?.penalty ?? 0
  for (const target of options.targets) {
    if (target.penalty > best) best = target.penalty
  }
  return best
}
