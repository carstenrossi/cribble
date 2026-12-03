import { useEffect, useMemo, useRef, useState } from 'react'
import { createAiClient } from '../aiClient.ts'
import type { AiClient } from '../aiClient.ts'
import {
  exchangeTiles,
  newGame as createGame,
  passTurn,
  playMove,
  scytheOptions as findScytheTargets,
  useScythe as cutWithScythe,
} from '../engine/game.ts'
import { scoreMove } from '../engine/score.ts'
import { loadDictionary } from '../engine/trie.ts'
import { SCYTHE } from '../engine/types.ts'
import { validateMove } from '../engine/validate.ts'
import type {
  ComputerAction,
  Dictionary,
  Difficulty,
  FormedWord,
  GameState,
  RejectionReason,
  Rng,
  ScoreBreakdown,
  ScytheOptions,
  Tile,
  Trie,
} from '../engine/types.ts'
import { createPlacement, recallAll, shuffleRack, toMove } from './placement.ts'
import type { PendingTile, PlacementState } from './placement.ts'
import {
  loadDifficulty,
  loadGame,
  loadScythes,
  saveDifficulty,
  saveGame,
  saveScythes,
} from './storage.ts'

const DEFAULT_DELAY_MS = 700

export interface GameDependencies {
  dictUrl: string
  createAi?: (dictUrl: string) => AiClient
  loadDict?: (url: string) => Promise<Trie>
  storage?: Storage
  rng?: Rng
  computerDelayMs?: number
}

/** Nichts gelegt, gültige Vorschau oder Ablehnung. Punkte kommen nur aus scoreMove. */
export type MovePreview =
  | { kind: 'empty' }
  | { kind: 'valid'; words: FormedWord[]; score: ScoreBreakdown }
  | { kind: 'invalid'; reason: RejectionReason }

export interface GameController {
  status: 'loading' | 'ready' | 'error'
  game: GameState
  placement: PlacementState
  preview: MovePreview
  lastRejection: RejectionReason | null
  thinking: boolean
  /** true, wenn beim Start ein gespeichertes Spiel geladen wurde. */
  resumed: boolean
  ai: AiClient | null
  dict: Trie | null
  setPlacement: (next: PlacementState) => void
  confirmMove: () => void
  recall: () => void
  shuffle: () => void
  exchange: (slotIds: number[]) => void
  pass: () => void
  /** Ziele der Sense. Nur gesetzt, wenn der Mensch am Zug ist und eine Sense hält. */
  scytheOptions: ScytheOptions | null
  scythe: (targetIndex: number) => void
  newGame: (difficulty: Difficulty, options?: { scythes?: boolean }) => void
  retry: () => void
}

export function useGame(deps: GameDependencies): GameController {
  const { dictUrl } = deps
  const createAi = deps.createAi ?? createAiClient
  const loadDict = deps.loadDict ?? loadDictionary
  const storage = deps.storage ?? window.localStorage
  const rng = deps.rng ?? Math.random
  const computerDelayMs = deps.computerDelayMs ?? DEFAULT_DELAY_MS

  const [game, setGame] = useState<GameState>(
    () =>
      loadGame(storage) ??
      createGame({ difficulty: loadDifficulty(storage), rng, scythes: loadScythes(storage) }),
  )
  const [resumed] = useState(() => loadGame(storage) !== null)
  const [persist, setPersist] = useState(() => loadGame(storage) !== null)
  const [placement, setPlacementState] = useState<PlacementState>(() =>
    createPlacement(game.players.human.rack),
  )
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [lastRejection, setLastRejection] = useState<RejectionReason | null>(null)
  const [thinking, setThinking] = useState(false)
  const [ai, setAi] = useState<AiClient | null>(null)
  const [dict, setDict] = useState<Trie | null>(null)
  const [attempt, setAttempt] = useState(0)

  const gameRef = useRef(game)
  const placementRef = useRef(placement)
  const dictRef = useRef<Dictionary | null>(dict)
  const aiRef = useRef<AiClient | null>(ai)
  const statusRef = useRef(status)
  const thinkingRef = useRef(thinking)
  const rngRef = useRef(rng)
  const storageRef = useRef(storage)
  const createAiRef = useRef(createAi)
  const loadDictRef = useRef(loadDict)
  /** Verwirft Computerantworten aus einem überholten Effekt (StrictMode, Neues Spiel). */
  const generation = useRef(0)

  gameRef.current = game
  placementRef.current = placement
  dictRef.current = dict
  aiRef.current = ai
  statusRef.current = status
  thinkingRef.current = thinking
  rngRef.current = rng
  storageRef.current = storage
  createAiRef.current = createAi
  loadDictRef.current = loadDict

  useEffect(() => {
    if (!persist) return
    saveGame(storage, game)
  }, [persist, storage, game])

  useEffect(() => {
    let alive = true
    let disposed = false
    generation.current += 1
    setThinking(false)

    const load = loadDictRef.current
    let client: AiClient
    try {
      client = createAiRef.current(dictUrl)
    } catch {
      setAi(null)
      setDict(null)
      setStatus('error')
      return
    }

    const disposeClient = () => {
      if (disposed) return
      disposed = true
      client.dispose()
    }

    setStatus('loading')
    setAi(null)
    setDict(null)

    const pending = Promise.all([
      Promise.resolve().then(() => load(dictUrl)),
      client.ready,
    ])
    pending.then(
      ([trie]) => {
        if (!alive) {
          disposeClient()
          return
        }
        setDict(trie)
        setAi(client)
        setStatus('ready')
      },
      () => {
        disposeClient()
        if (!alive) return
        setAi(null)
        setDict(null)
        setStatus('error')
      },
    )

    return () => {
      alive = false
      disposeClient()
    }
  }, [attempt, dictUrl])

  useEffect(() => {
    if (status !== 'ready') return
    const snapshot = gameRef.current
    const client = aiRef.current
    const dictionary = dictRef.current
    if (!client || !dictionary) return
    if (snapshot.turn !== 'computer' || snapshot.result !== null) return

    const token = ++generation.current
    let cancelled = false
    thinkingRef.current = true
    setThinking(true)

    void (async () => {
      const started = Date.now()
      let action: ComputerAction = { type: 'pass' }
      try {
        action = normalizeAction(
          await client.bestMove(
            snapshot.board,
            snapshot.players.computer.rack,
            snapshot.bag.length,
            snapshot.difficulty,
            snapshot.scythes && snapshot.players.computer.rack.includes(SCYTHE)
              ? findScytheTargets(snapshot, dictionary).targets
              : undefined,
          ),
        )
      } catch {
        action = { type: 'pass' }
      }
      const remaining = Math.max(0, computerDelayMs - (Date.now() - started))
      await wait(remaining)
      if (cancelled || token !== generation.current || gameRef.current !== snapshot) return
      const next = applyComputer(snapshot, action, dictionary, rngRef.current)
      if (cancelled || token !== generation.current || gameRef.current !== snapshot) return
      thinkingRef.current = false
      setThinking(false)
      if (next === snapshot) return
      gameRef.current = next
      setGame(next)
    })()

    return () => {
      cancelled = true
      generation.current += 1
    }
  }, [status, game, computerDelayMs])

  const preview = useMemo(
    () => buildPreview(game.board, placement, dict),
    [game.board, placement, dict],
  )

  const scytheOptions = useMemo(() => {
    if (!dict || status !== 'ready' || thinking) return null
    if (!game.scythes || game.result !== null || game.turn !== 'human') return null
    if (!game.players.human.rack.includes(SCYTHE)) return null
    return findScytheTargets(game, dict)
  }, [game, dict, status, thinking])

  function updatePlacement(next: PlacementState) {
    if (pendingKey(placementRef.current.pending) !== pendingKey(next.pending)) {
      setLastRejection(null)
    }
    placementRef.current = next
    setPlacementState(next)
  }

  function commit(next: GameState) {
    const rack = createPlacement(next.players.human.rack)
    gameRef.current = next
    placementRef.current = rack
    setPersist(true)
    setLastRejection(null)
    setGame(next)
    setPlacementState(rack)
  }

  function humanMayAct(): boolean {
    const current = gameRef.current
    return (
      statusRef.current === 'ready' &&
      dictRef.current !== null &&
      current.turn === 'human' &&
      current.result === null &&
      !thinkingRef.current
    )
  }

  function confirmMove() {
    const dictionary = dictRef.current
    if (!humanMayAct() || !dictionary) return
    const result = playMove(gameRef.current, toMove(placementRef.current), dictionary)
    if (!result.ok) {
      setLastRejection(result.reason)
      return
    }
    commit(result.state)
  }

  function recall() {
    if (!humanMayAct()) return
    updatePlacement(recallAll(placementRef.current))
  }

  function shuffle() {
    if (!humanMayAct()) return
    updatePlacement(shuffleRack(placementRef.current, rngRef.current))
  }

  function exchange(slotIds: number[]) {
    if (!humanMayAct()) return
    const tiles = tilesForSlots(placementRef.current, slotIds)
    if (tiles === null) return
    const result = exchangeTiles(gameRef.current, tiles, rngRef.current)
    if (!result.ok) {
      setLastRejection(result.reason)
      return
    }
    commit(result.state)
  }

  function pass() {
    if (!humanMayAct()) return
    const result = passTurn(gameRef.current)
    if (!result.ok) {
      setLastRejection(result.reason)
      return
    }
    commit(result.state)
  }

  function scythe(targetIndex: number) {
    const dictionary = dictRef.current
    if (!humanMayAct() || !dictionary) return
    const result = cutWithScythe(gameRef.current, targetIndex, dictionary, rngRef.current)
    if (!result.ok) {
      setLastRejection(result.reason)
      return
    }
    commit(result.state)
  }

  function newGame(difficulty: Difficulty, options?: { scythes?: boolean }) {
    generation.current += 1
    saveDifficulty(storageRef.current, difficulty)
    const scythes = options?.scythes ?? loadScythes(storageRef.current)
    saveScythes(storageRef.current, scythes)
    const next = createGame({ difficulty, rng: rngRef.current, scythes })
    setThinking(false)
    thinkingRef.current = false
    commit(next)
  }

  function retry() {
    if (statusRef.current === 'loading') return
    setStatus('loading')
    setAttempt((value) => value + 1)
  }

  return {
    status,
    game,
    placement,
    preview,
    lastRejection,
    thinking,
    resumed,
    ai,
    dict,
    setPlacement: updatePlacement,
    confirmMove,
    recall,
    shuffle,
    exchange,
    pass,
    scytheOptions,
    scythe,
    newGame,
    retry,
  }
}

function buildPreview(
  board: GameState['board'],
  placement: PlacementState,
  dict: Dictionary | null,
): MovePreview {
  if (!dict || placement.pending.length === 0) return { kind: 'empty' }
  const validation = validateMove(board, toMove(placement), dict)
  if (!validation.ok) return { kind: 'invalid', reason: validation.reason }
  return { kind: 'valid', words: validation.words, score: scoreMove(validation.words) }
}

function normalizeAction(value: ComputerAction): ComputerAction {
  if (
    value.type === 'play' ||
    value.type === 'exchange' ||
    value.type === 'pass' ||
    value.type === 'scythe'
  ) {
    return value
  }
  return { type: 'pass' }
}

function applyComputer(
  state: GameState,
  action: ComputerAction,
  dict: Dictionary,
  rng: Rng,
): GameState {
  if (state.result !== null) return state
  if (action.type === 'play') {
    const played = playMove(state, action.move, dict)
    if (played.ok) return played.state
  } else if (action.type === 'exchange') {
    const exchanged = exchangeTiles(state, action.tiles, rng)
    if (exchanged.ok) return exchanged.state
  } else if (action.type === 'scythe') {
    const cut = cutWithScythe(state, action.targetIndex, dict, rng)
    if (cut.ok) return cut.state
  } else {
    const passed = passTurn(state)
    return passed.ok ? passed.state : state
  }
  const fallback = passTurn(state)
  return fallback.ok ? fallback.state : state
}

function tilesForSlots(placement: PlacementState, slotIds: readonly number[]): Tile[] | null {
  const tiles: Tile[] = []
  for (const id of slotIds) {
    const slot = placement.slots.find((item) => item.id === id)
    if (!slot) return null
    tiles.push(slot.tile)
  }
  return tiles
}

function pendingKey(pending: readonly PendingTile[]): string {
  return pending
    .map((tile) => `${tile.slotId}:${tile.row}:${tile.col}:${tile.letter}:${tile.blank ? 1 : 0}`)
    .sort()
    .join('|')
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
