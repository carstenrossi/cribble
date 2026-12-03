import { useEffect, useMemo, useState } from 'react'
import { getTile } from '../engine/board.ts'
import type { Board, Cell, GameState, ScytheOptions, ScytheTarget } from '../engine/types.ts'
import type { BoardHighlight } from './Board.tsx'

const DEPART_MS = 360

export interface DepartingTile {
  row: number
  col: number
  letter: string
  blank: boolean
}

/** Der Teil des GameControllers, den der Sensenmodus braucht. */
export interface ScytheModeModel {
  scytheOptions: ScytheOptions | null
  scythe: (targetIndex: number) => void
  recall: () => void
  game: GameState
}

export interface ScytheMode {
  active: boolean
  start: () => void
  cancel: () => void
  /** Schließt nur die Auswahl. Der Sensenmodus bleibt. */
  dismiss: () => void
  pick: (cell: Cell) => void
  chosen: ScytheTarget | null
  confirm: () => void
  highlights: BoardHighlight[]
  /** Steine, die gerade ausblenden. Leer, wenn Bewegungen reduziert sind. */
  departing: DepartingTile[]
}

export function useScytheMode(model: ScytheModeModel): ScytheMode {
  const [active, setActive] = useState(false)
  const [chosen, setChosen] = useState<ScytheTarget | null>(null)
  const [departing, setDeparting] = useState<DepartingTile[]>([])

  useEffect(() => {
    if (!active || model.scytheOptions !== null) return
    setActive(false)
    setChosen(null)
  }, [active, model.scytheOptions])

  useEffect(() => {
    if (!active || chosen) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setActive(false)
      setChosen(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [active, chosen])

  useEffect(() => {
    if (departing.length === 0) return
    const timer = window.setTimeout(() => setDeparting([]), DEPART_MS)
    return () => window.clearTimeout(timer)
  }, [departing])

  function start() {
    if (model.scytheOptions === null) return
    model.recall()
    setChosen(null)
    setActive(true)
  }

  function cancel() {
    setChosen(null)
    setActive(false)
  }

  function dismiss() {
    setChosen(null)
  }

  function pick(cell: Cell) {
    if (!active || model.scytheOptions === null) return
    const target = chooseTarget(model.scytheOptions, cell)
    if (target) setChosen(target)
  }

  function confirm() {
    if (!active || !chosen) return
    const ghosts = prefersReducedMotion() ? [] : departingTiles(model.game.board, chosen)
    const targetIndex = chosen.targetIndex
    setChosen(null)
    setActive(false)
    if (ghosts.length > 0) setDeparting(ghosts)
    model.scythe(targetIndex)
  }

  const highlights = useMemo(
    () => buildHighlights(active, model.scytheOptions, chosen),
    [active, model.scytheOptions, chosen],
  )

  return { active, start, cancel, dismiss, pick, chosen, confirm, highlights, departing }
}

function chooseTarget(options: ScytheOptions, cell: Cell): ScytheTarget | null {
  const hits = options.targets.filter((target) => hasCell(target.cells, cell))
  if (hits.length === 0) return null
  const only = hits[0]
  if (hits.length === 1) return only ?? null
  const removedHits = hits.filter((target) => hasCell(target.removed, cell))
  const pool = removedHits.length > 0 ? removedHits : hits
  return pool.reduce((best, target) => (target.penalty > best.penalty ? target : best))
}

function hasCell(cells: readonly Cell[], cell: Cell): boolean {
  return cells.some((item) => item.row === cell.row && item.col === cell.col)
}

function buildHighlights(
  active: boolean,
  options: ScytheOptions | null,
  chosen: ScytheTarget | null,
): BoardHighlight[] {
  if (!active || !options) return []
  const highlights: BoardHighlight[] = []
  for (const blocked of options.blocked) {
    highlights.push({ kind: 'scythe-blocked', cells: blocked.cells })
  }
  for (const target of options.targets) {
    highlights.push({ kind: 'scythe', cells: target.cells })
  }
  if (chosen) highlights.push({ kind: 'scythe-cut', cells: chosen.removed })
  return highlights
}

function departingTiles(board: Board, target: ScytheTarget): DepartingTile[] {
  const tiles: DepartingTile[] = []
  for (const cell of target.removed) {
    const tile = getTile(board, cell.row, cell.col)
    if (!tile) continue
    tiles.push({ row: cell.row, col: cell.col, letter: tile.letter, blank: tile.blank })
  }
  return tiles
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
