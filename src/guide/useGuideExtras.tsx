import type { ReactNode } from 'react'
import type { ScytheTarget } from '../engine/types.ts'
import type { BoardHighlight } from '../ui/Board.tsx'
import type { GameController } from '../ui/useGame.ts'
import { explainRejection, explainScore, explainScythePlan, explainTurn } from './explain.ts'
import { highestScythePenalty } from './hints.ts'
import { RejectionCard, ScoreExplanation, ScythePlanCard, TurnCard } from './ScoreExplanation.tsx'
import { TipCard } from './TipCard.tsx'
import { noMoveTip, placeTip, tipView } from './tip.ts'
import { explainLabels, tipCopy } from './texts.ts'
import { useTip } from './useTip.ts'
import './explain.css'

export interface GuideScytheView {
  active: boolean
  chosen: ScytheTarget | null
}

export function useGuideExtras(
  model: GameController,
  guideEnabled: boolean,
  scythe: GuideScytheView,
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

  const penalty = highestScythePenalty(model.scytheOptions)
  const compare =
    penalty !== null && tip.state.status === 'ready' && tip.state.stage === 3
      ? tipCopy.scytheCompare(tip.state.move.score, penalty)
      : null

  return {
    explanation: <GuideExplanation model={model} scythe={scythe} />,
    tip: (
      <TipCard
        canAsk={canAsk}
        state={tip.state}
        view={view}
        none={tip.state.status === 'none' ? noMoveTip(model.game.bag.length) : null}
        scytheNote={penalty !== null ? tipCopy.scytheOption(penalty) : null}
        scytheCompare={compare}
        onRequest={tip.request}
        onMore={tip.more}
        onPlace={lay}
        onClose={tip.reset}
      />
    ),
    highlights,
  }
}

function GuideExplanation({ model, scythe }: { model: GameController; scythe: GuideScytheView }) {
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

  if (scythe.active && model.scytheOptions) {
    return (
      <ScythePlanCard plan={explainScythePlan(model.scytheOptions, scythe.chosen, game.board)} />
    )
  }

  // Bei Spielende erklärt die Hinweisleiste die Schlussverrechnung; die Karte
  // zeigt weiter den letzten Zug, damit nichts doppelt steht.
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
