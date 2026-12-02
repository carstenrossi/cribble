import type { GameResult, GameState } from '../engine/types.ts'
import { Dialog } from './Dialog.tsx'

export function GameOverDialog({
  game,
  onNewGame,
  onClose,
}: {
  game: GameState
  onNewGame(): void
  onClose(): void
}) {
  const result = game.result
  if (!result) return null
  return (
    <Dialog titleId="game-over-title" title={winnerTitle(result.winner)} onClose={onClose}>
      <p className="dialog-text final-score">
        Endstand: Du {game.players.human.score}, Computer {game.players.computer.score}
      </p>
      <p className="dialog-text">{settlementSentence(result)}</p>
      <div className="dialog-actions">
        <button type="button" className="button button-primary" onClick={onNewGame}>
          Neues Spiel
        </button>
        <button type="button" className="button button-quiet" onClick={onClose}>
          Brett ansehen
        </button>
      </div>
    </Dialog>
  )
}

function winnerTitle(winner: GameResult['winner']): string {
  if (winner === 'human') return 'Du hast gewonnen'
  if (winner === 'computer') return 'Der Computer hat gewonnen'
  return 'Unentschieden'
}

function settlementSentence(result: GameResult): string {
  const human = signed(result.adjustments.human)
  const computer = signed(result.adjustments.computer)
  if (result.reason === 'OUT') {
    return `Die Reststeine des Gegners sind verrechnet: Du ${human}, Computer ${computer}.`
  }
  return `Jeder gibt die Punkte seiner Reststeine ab: Du ${human}, Computer ${computer}.`
}

function signed(value: number): string {
  if (value > 0) return `+${value}`
  return String(value)
}
