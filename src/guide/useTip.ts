import { useEffect, useRef, useState } from 'react'
import type { AiClient } from '../aiClient.ts'
import type { GameState, GeneratedMove } from '../engine/types.ts'
import type { TipStage } from './tip.ts'

export type TipState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; move: GeneratedMove; stage: TipStage }
  | { status: 'none' }
  | { status: 'error' }

export interface TipController {
  state: TipState
  request(): void
  more(): void
  reset(): void
}

export function useTip(input: {
  enabled: boolean
  ai: AiClient | null
  game: GameState
  /** Mensch am Zug, Spiel läuft, Wortliste bereit. */
  canAsk: boolean
}): TipController {
  const { enabled, ai, game, canAsk } = input
  const [state, setState] = useState<TipState>({ status: 'idle' })
  const requestGen = useRef(0)
  const historyRef = useRef(game.history)
  const enabledRef = useRef(enabled)
  const canAskRef = useRef(canAsk)
  const aiRef = useRef(ai)
  const gameRef = useRef(game)

  enabledRef.current = enabled
  canAskRef.current = canAsk
  aiRef.current = ai
  gameRef.current = game

  useEffect(() => {
    if (historyRef.current === game.history) return
    historyRef.current = game.history
    requestGen.current += 1
    setState((current) => (current.status === 'idle' ? current : { status: 'idle' }))
  }, [game.history])

  useEffect(() => {
    if (enabled) return
    requestGen.current += 1
    setState((current) => (current.status === 'idle' ? current : { status: 'idle' }))
  }, [enabled])

  useEffect(() => {
    return () => {
      requestGen.current += 1
    }
  }, [])

  function request() {
    const client = aiRef.current
    if (!enabledRef.current || !canAskRef.current || client === null) return
    const gen = ++requestGen.current
    const current = gameRef.current
    const board = current.board
    const rack = current.players.human.rack
    setState({ status: 'loading' })
    void client.hint(board, rack).then(
      (move) => {
        if (gen !== requestGen.current) return
        setState(move === null ? { status: 'none' } : { status: 'ready', move, stage: 1 })
      },
      () => {
        if (gen !== requestGen.current) return
        setState({ status: 'error' })
      },
    )
  }

  function more() {
    setState((current) => {
      if (current.status !== 'ready' || current.stage >= 3) return current
      const stage: TipStage = current.stage === 1 ? 2 : 3
      return { status: 'ready', move: current.move, stage }
    })
  }

  function reset() {
    requestGen.current += 1
    setState({ status: 'idle' })
  }

  return { state, request, more, reset }
}
