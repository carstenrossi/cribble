import { useEffect, useRef, useState } from 'react'
import { MIN_BAG_FOR_EXCHANGE } from '../engine/types.ts'
import type { Cell, GameState, RejectionReason } from '../engine/types.ts'
import { GuidePanel } from '../guide/GuidePanel.tsx'
import { GuideToggle } from '../guide/GuideToggle.tsx'
import { RulesSummary } from '../guide/RulesSummary.tsx'
import { Tour } from '../guide/Tour.tsx'
import { currentHint } from '../guide/hints.ts'
import { useAutoTour, useGuide } from '../guide/useGuide.ts'
import { useGuideExtras } from '../guide/useGuideExtras.tsx'
import { InstallButton } from '../pwa/InstallButton.tsx'
import { AboutDialog } from './AboutDialog.tsx'
import { BagPanel } from './BagPanel.tsx'
import type { BoardHighlight } from './Board.tsx'
import { Controls } from './Controls.tsx'
import { ExchangeDialog } from './ExchangeDialog.tsx'
import { GameOverDialog } from './GameOverDialog.tsx'
import { NewGameDialog } from './NewGameDialog.tsx'
import { PassDialog } from './PassDialog.tsx'
import { PlayArea } from './PlayArea.tsx'
import { ScorePanel } from './ScorePanel.tsx'
import { ScytheBar } from './ScytheBar.tsx'
import { ScytheDialog } from './ScytheDialog.tsx'
import { MoveLog } from './MoveLog.tsx'
import { rackSlots } from './placement.ts'
import { ScytheIcon } from './ScytheTile.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'
import { useTheme } from './theme.ts'
import { loadScythes } from './storage.ts'
import { useGame } from './useGame.ts'
import type { GameDependencies } from './useGame.ts'
import { useScytheMode } from './useScytheMode.ts'
import './game.css'

export function Game({ deps }: { deps?: Partial<GameDependencies> }) {
  const model = useGame({
    dictUrl: deps?.dictUrl ?? `${import.meta.env.BASE_URL}dict.txt.gz`,
    createAi: deps?.createAi,
    loadDict: deps?.loadDict,
    storage: deps?.storage,
    rng: deps?.rng,
    computerDelayMs: deps?.computerDelayMs,
  })
  const { status, game, placement, preview, lastRejection, thinking, resumed, dict } = model
  const withScythes = game.scythes === true
  const scytheMode = useScytheMode(model)
  const theme = useTheme(deps?.storage ?? safeLocalStorage())
  const [newGameOpen, setNewGameOpen] = useState(false)
  const [passOpen, setPassOpen] = useState(false)
  const [exchangeOpen, setExchangeOpen] = useState(false)
  const [gameOverOpen, setGameOverOpen] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const autoOpened = useRef(false)
  const guide = useGuide(deps?.storage, { scythes: withScythes })
  useAutoTour({
    enabled: guide.enabled,
    tourSeen: guide.tourSeen,
    tourStep: guide.tourStep,
    startTour: guide.startTour,
    status,
    newGameOpen,
  })
  const modalOpen =
    newGameOpen ||
    passOpen ||
    exchangeOpen ||
    gameOverOpen ||
    rulesOpen ||
    aboutOpen ||
    scytheMode.chosen !== null
  const extras = useGuideExtras(model, guide.enabled, {
    active: scytheMode.active,
    chosen: scytheMode.chosen,
  })
  const hint = guide.enabled
    ? currentHint({
        status,
        game,
        preview,
        lastRejection,
        thinking,
        placedCount: placement.pending.length,
        rack: game.players.human.rack,
        scytheMode: scytheMode.chosen ? 'confirming' : scytheMode.active ? 'choosing' : 'off',
        scytheOptions: model.scytheOptions,
        scytheChosen: scytheMode.chosen,
      })
    : null

  useEffect(() => {
    if (status !== 'ready' || resumed || autoOpened.current) return
    autoOpened.current = true
    setNewGameOpen(true)
  }, [status, resumed])

  useEffect(() => {
    if (game.result) setGameOverOpen(true)
  }, [game.result])

  const yourTurn = status === 'ready' && game.turn === 'human' && game.result === null && !thinking
  const acting = yourTurn && !scytheMode.active
  const exchangeBlocked = game.bag.length < MIN_BAG_FOR_EXCHANGE
  const locked = !acting

  function openExchange() {
    model.recall()
    setExchangeOpen(true)
  }

  function startGame(difficulty: GameState['difficulty'], options: { scythes: boolean }) {
    scytheMode.cancel()
    model.newGame(difficulty, options)
    setNewGameOpen(false)
    setGameOverOpen(false)
    setPassOpen(false)
    setExchangeOpen(false)
  }

  function tapScythe() {
    if (scytheMode.active) scytheMode.cancel()
    else scytheMode.start()
  }

  return (
    <div className="game">
      <header className="topbar">
        <h1 className="brand">
          <img
            className="brand-logo"
            src={`${import.meta.env.BASE_URL}icons/icon.svg`}
            alt=""
            width="36"
            height="36"
          />
          <span className="brand-name">Cribble</span>
        </h1>
        <div className="topbar-tools">
          {withScythes ? (
            <button
              type="button"
              className="scythe-badge"
              title="Dieses Spiel läuft mit Sensen. Ändern kannst du das bei „Neues Spiel“."
              aria-label="Dieses Spiel läuft mit Sensen. Neues Spiel öffnen."
              onClick={() => setNewGameOpen(true)}
            >
              <ScytheIcon className="scythe-badge-icon" />
              <span>Mit Sensen</span>
            </button>
          ) : null}
          <ThemeToggle theme={theme.theme} onToggle={theme.toggle} />
          <div className="header-extras">
            <GuideToggle enabled={guide.enabled} onChange={guide.setEnabled} />
          </div>
          <InstallButton />
          <button
            type="button"
            className="button"
            aria-label="Neues Spiel"
            title="Neues Spiel"
            onClick={() => setNewGameOpen(true)}
          >
            Neu
          </button>
        </div>
      </header>
      <main className={guide.enabled ? 'game-main has-guide' : 'game-main'}>
        {guide.enabled && hint ? (
          <GuidePanel
            className="guide-slot"
            hint={hint}
            onOpenRules={() => setRulesOpen(true)}
            onStartTour={guide.startTour}
            explanation={extras.explanation}
            tip={extras.tip}
          />
        ) : null}
        <section className="stage">
          <div className="stage-board">
            {status === 'loading' ? (
              <p className="stage-note" role="status">
                Wortliste wird geladen …
              </p>
            ) : null}
            {status === 'error' ? (
              <div className="stage-note is-error" role="alert">
                <p>Die Wortliste konnte nicht geladen werden.</p>
                <button type="button" className="button button-primary" onClick={model.retry}>
                  Erneut versuchen
                </button>
              </div>
            ) : null}
            <PlayArea
              board={game.board}
              placement={placement}
              onPlacementChange={model.setPlacement}
              highlights={[
                ...boardHighlights(game, lastRejection),
                ...extras.highlights,
                ...scytheMode.highlights,
              ]}
              departing={scytheMode.departing}
              banner={
                scytheMode.active && model.scytheOptions ? (
                  <ScytheBar options={model.scytheOptions} onCancel={scytheMode.cancel} />
                ) : null
              }
              dock={
                <Controls
                  preview={preview}
                  lastRejection={lastRejection}
                  canConfirm={acting && placement.pending.length > 0}
                  canRecall={acting && placement.pending.length > 0}
                  canShuffle={acting}
                  canPass={acting}
                  canExchange={acting && !exchangeBlocked}
                  scytheHint={acting && model.scytheOptions !== null}
                  exchangeTitle={
                    exchangeBlocked
                      ? `Tauschen geht erst ab ${MIN_BAG_FOR_EXCHANGE} Steinen im Beutel.`
                      : undefined
                  }
                  onConfirm={model.confirmMove}
                  onRecall={model.recall}
                  onShuffle={model.shuffle}
                  onExchange={openExchange}
                  onPass={() => setPassOpen(true)}
                />
              }
              disabled={locked || status !== 'ready'}
              onTileClick={scytheMode.active ? scytheMode.pick : undefined}
              onScytheTap={yourTurn && model.scytheOptions !== null ? tapScythe : undefined}
            />
          </div>
        </section>
        <aside className="sidebar">
          <ScorePanel game={game} thinking={thinking} />
          <BagPanel game={game} />
          <MoveLog history={game.history} />
          <footer className="credits-line">
            <button type="button" className="credits-link" onClick={() => setAboutOpen(true)}>
              Quellen und Lizenzen
            </button>
            <span lang="en">Not affiliated with Hasbro or Mattel.</span>
          </footer>
        </aside>
      </main>
      {newGameOpen ? (
        <NewGameDialog
          initialDifficulty={game.difficulty}
          initialScythes={loadScythes(deps?.storage ?? window.localStorage)}
          warn={game.history.length > 0}
          onStart={startGame}
          onClose={() => setNewGameOpen(false)}
        />
      ) : null}
      {passOpen ? (
        <PassDialog
          onConfirm={() => {
            model.pass()
            setPassOpen(false)
          }}
          onCancel={() => setPassOpen(false)}
        />
      ) : null}
      {exchangeOpen ? (
        <ExchangeDialog
          slots={rackSlots(placement)}
          onConfirm={(slotIds) => {
            model.exchange(slotIds)
            setExchangeOpen(false)
          }}
          onCancel={() => setExchangeOpen(false)}
        />
      ) : null}
      {scytheMode.chosen ? (
        <ScytheDialog
          target={scytheMode.chosen}
          board={game.board}
          onConfirm={scytheMode.confirm}
          onCancel={scytheMode.dismiss}
        />
      ) : null}
      {gameOverOpen && game.result ? (
        <GameOverDialog
          game={game}
          onNewGame={() => {
            setGameOverOpen(false)
            setNewGameOpen(true)
          }}
          onClose={() => setGameOverOpen(false)}
        />
      ) : null}
      {aboutOpen ? <AboutDialog onClose={() => setAboutOpen(false)} /> : null}
      {guide.enabled && rulesOpen ? (
        <RulesSummary dict={dict} scythes={withScythes} onClose={() => setRulesOpen(false)} />
      ) : null}
      {guide.enabled && guide.tourStep !== null && !modalOpen ? (
        <Tour
          step={guide.tourStep}
          scythes={withScythes}
          onNext={guide.nextStep}
          onPrev={guide.prevStep}
          onEnd={guide.endTour}
        />
      ) : null}
    </div>
  )
}

function boardHighlights(game: GameState, lastRejection: RejectionReason | null): BoardHighlight[] {
  const highlights: BoardHighlight[] = []
  const last = lastComputerCells(game)
  if (last.length > 0) highlights.push({ kind: 'last', cells: last })
  const errors = rejectionCells(lastRejection)
  if (errors.length > 0) highlights.push({ kind: 'error', cells: errors })
  return highlights
}

/**
 * Bleibt stehen, bis der Mensch einen Zug bestätigt oder der Computer neu legt.
 * Ein gesenster Zug und eine Sense (vor allem die des Computers) markieren nichts.
 */
export function lastComputerCells(game: GameState): Cell[] {
  let cells: Cell[] = []
  for (const record of game.history) {
    if (record.type === 'scythe' || (record.type === 'play' && (record.player === 'human' || record.scythed))) {
      cells = []
      continue
    }
    if (record.type !== 'play') continue
    cells = record.move.placements.map((placement) => ({ row: placement.row, col: placement.col }))
  }
  return cells
}

function rejectionCells(reason: RejectionReason | null): Cell[] {
  if (!reason) return []
  if (reason.code === 'OCCUPIED' || reason.code === 'GAP') return reason.cells
  if (reason.code === 'INVALID_WORD') {
    const cells: Cell[] = []
    for (const word of reason.words) {
      for (const cell of word.cells) cells.push({ row: cell.row, col: cell.col })
    }
    return cells
  }
  return []
}

function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}
