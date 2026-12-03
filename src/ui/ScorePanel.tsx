import type { GameState } from '../engine/types.ts'

export function ScorePanel({ game, thinking }: { game: GameState; thinking: boolean }) {
  const finished = game.result !== null
  const humanTurn = !finished && game.turn === 'human' && !thinking
  const computerTurn = !finished && (game.turn === 'computer' || thinking)

  return (
    <section className="panel score-panel" data-tour="score" aria-busy={thinking}>
      <h2>Punktestand</h2>
      <div className={humanTurn ? 'score-player is-turn' : 'score-player'}>
        <span className="score-name">Du</span>
        <span
          className={game.players.human.score < 0 ? 'score-points is-negative' : 'score-points'}
          data-player="human"
        >
          {game.players.human.score}
        </span>
        {humanTurn ? <span className="score-tag">am Zug</span> : null}
      </div>
      <div className={computerTurn ? 'score-player is-turn' : 'score-player'}>
        <span className="score-name">Computer</span>
        <span
          className={game.players.computer.score < 0 ? 'score-points is-negative' : 'score-points'}
          data-player="computer"
        >
          {game.players.computer.score}
        </span>
        {thinking && !finished ? (
          <span className="score-tag" aria-live="polite">
            Computer überlegt …
          </span>
        ) : computerTurn ? (
          <span className="score-tag">am Zug</span>
        ) : null}
      </div>
    </section>
  )
}
