import type { ReactNode } from 'react'
import type { BoardHighlight } from '../ui/Board.tsx'
import type { GameController } from '../ui/useGame.ts'
import { explainRejection, explainResult, explainScore, explainTurn } from './explain.ts'
import { RejectionCard, ScoreExplanation, TurnCard } from './ScoreExplanation.tsx'
import { TipCard } from './TipCard.tsx'
import { noMoveTip, placeTip, tipView } from './tip.ts'
import { explainLabels } from './texts.ts'
import { useTip } from './useTip.ts'
import './explain.css'

export function useGuideExtras(
  model: GameController,
  guideEnabled: boolean,
): { explanation: ReactNode; tip: ReactNode; highlights: BoardHighlight[] } {
  const canAsk =
    model.status === 'ready' &&
    model.game.turn === 'human' &&
    model.game.result === null &&
    !model.thinking
  const tip = useTip({
    enabled: guideEnabled,
    ai: model.ai,
    game: model.game,
    canAsk,
  })

  if (!guideEnabled) {
    return { explanation: null, tip: null, highlights: [] }
  }

  const highlights: BoardHighlight[] = []
  if (model.lastRejection) {
    const cells = explainRejection(model.lastRejection).cells
    if (cells.length > 0) highlights.push({ kind: 'error', cells })
  }
  const view =
    tip.state.status === 'ready'
      ? tipView(tip.state.move, tip.state.stage, model.game.players.human.rack)
      : null
  if (view && view.cells.length > 0) highlights.push({ kind: 'hint', cells: view.cells })

  function lay() {
    if (tip.state.status !== 'ready') return
    const next = placeTip(model.placement, tip.state.move)
    if (next) model.setPlacement(next)
  }

  return {
    explanation: <GuideExplanation model={model} />,
    tip: (
      <TipCard
        canAsk={canAsk}
        state={tip.state}
        view={view}
        none={tip.state.status === 'none' ? noMoveTip(model.game.bag.length) : null}
        onRequest={tip.request}
        onMore={tip.more}
        onPlace={lay}
        onClose={tip.reset}
      />
    ),
    highlights,
  }
}

function GuideExplanation({ model }: { model: GameController }) {
  const { game, lastRejection, preview, placement, status, thinking } = model
  if (lastRejection) {
    return <RejectionCard explanation={explainRejection(lastRejection)} />
  }

  const yourTurn = status === 'ready' && game.turn === 'human' && game.result === null && !thinking
  if (yourTurn && placement.pending.length > 0 && preview.kind === 'valid') {
    return (
      <section className="ex-card">
        <h3 className="ex-title">{explainLabels.scoreTitle}</h3>
        <ScoreExplanation explanation={explainScore(preview.score)} compact />
      </section>
    )
  }

  if (game.result) {
    const result = explainResult(game)
    if (result) {
      return (
        <section className="ex-card">
          <h3 className="ex-title">{result.title}</h3>
          <p className="ex-text">{result.text}</p>
        </section>
      )
    }
  }

  const last = game.history[game.history.length - 1]
  if (!last) return null
  const earlier = last.player === 'computer' ? previousHuman(game.history) : null
  return (
    <>
      <TurnCard explanation={explainTurn(last)} />
      {earlier ? (
        <details className="guide-earlier">
          <summary>{explainLabels.yourLastTurn}</summary>
          <TurnCard explanation={explainTurn(earlier)} />
        </details>
      ) : null}
    </>
  )
}

function previousHuman(history: GameController['game']['history']) {
  for (let index = history.length - 2; index >= 0; index -= 1) {
    const record = history[index]
    if (record && record.player === 'human') return record
  }
  return null
}
