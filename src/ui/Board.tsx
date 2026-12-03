import { useRef } from 'react'
import type { DragEvent } from 'react'
import { getTile, premiumAt } from '../engine/board.ts'
import { BOARD_SIZE, CENTER } from '../engine/types.ts'
import type { Board, Cell, Premium } from '../engine/types.ts'
import { Tile } from './Tile.tsx'
import type { PendingTile } from './placement.ts'
import './board.css'

export interface BoardHighlight {
  cells: Cell[]
  kind: 'error' | 'hint' | 'last' | 'scythe' | 'scythe-blocked' | 'scythe-cut'
}

export interface DepartingBoardTile extends Cell {
  letter: string
  blank: boolean
}

const COLUMNS = 'ABCDEFGHIJKLMNO'

const PREMIUM_TEXT: Record<Premium, { short: string; long: string }> = {
  TW: { short: '3W', long: 'dreifacher Wortwert' },
  DW: { short: '2W', long: 'doppelter Wortwert' },
  TL: { short: '3B', long: 'dreifacher Buchstabenwert' },
  DL: { short: '2B', long: 'doppelter Buchstabenwert' },
}

export function Board({
  board,
  pending,
  highlights,
  departing,
  disabled = false,
  onCellClick,
  onCellDrop,
  onPendingClick,
  onTileClick,
}: {
  board: Board
  pending: PendingTile[]
  highlights?: BoardHighlight[]
  /** Steine, die auf inzwischen leeren Feldern kurz ausblenden. */
  departing?: readonly DepartingBoardTile[]
  disabled?: boolean
  onCellClick?(cell: Cell): void
  onCellDrop?(cell: Cell, slotId: number): void
  onPendingClick?(slotId: number): void
  /** Klick auf einen fest liegenden Stein. Im normalen Spiel nicht gesetzt. */
  onTileClick?(cell: Cell): void
}) {
  const skipClick = useRef(false)
  const highlightClass = highlightClasses(highlights)

  function handleClick(row: number, col: number, fixed: boolean, pendingTile: PendingTile | null) {
    if (skipClick.current) {
      skipClick.current = false
      return
    }
    if (fixed && onTileClick) {
      onTileClick({ row, col })
      return
    }
    if (disabled) return
    if (pendingTile) onPendingClick?.(pendingTile.slotId)
    else onCellClick?.({ row, col })
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>, row: number, col: number, fixed: boolean) {
    if (disabled || fixed) return
    event.preventDefault()
    const slotId = readSlotId(event.dataTransfer.getData('text/plain'))
    if (slotId === null) return
    onCellDrop?.({ row, col }, slotId)
  }

  const cells = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => {
    const row = Math.floor(index / BOARD_SIZE)
    const col = index % BOARD_SIZE
    const fixed = getTile(board, row, col)
    const pendingTile = pending.find((tile) => tile.row === row && tile.col === col) ?? null
    const premium = premiumAt(row, col)
    const isCenter = row === CENTER && col === CENTER
    const occupant = fixed
      ? { letter: fixed.letter, blank: fixed.blank, pending: false }
      : pendingTile
        ? { letter: pendingTile.letter, blank: pendingTile.blank, pending: true }
        : null
    const ghost = occupant ? null : ghostAt(departing, row, col)
    const tileClickable = fixed !== null && onTileClick !== undefined
    const className = [
      'board-cell',
      premium ? `premium-${premium.toLowerCase()}` : '',
      isCenter ? 'is-center' : '',
      fixed ? 'has-fixed' : '',
      occupant?.pending ? 'has-pending' : '',
      highlightClass.get(cellKey(row, col)) ?? '',
    ]
      .filter((part) => part !== '')
      .join(' ')

    return (
      <button
        key={cellKey(row, col)}
        type="button"
        className={className}
        data-row={row}
        data-col={col}
        data-tour={isCenter ? 'center' : undefined}
        data-slot-id={pendingTile && !fixed ? pendingTile.slotId : undefined}
        data-pending={pendingTile && !fixed ? 'true' : undefined}
        disabled={disabled && !tileClickable}
        draggable={!disabled && pendingTile !== null && fixed === null}
        title={cellTitle(premium, isCenter)}
        aria-label={cellLabel(row, col, premium, isCenter, occupant)}
        onClick={() => handleClick(row, col, fixed !== null, pendingTile)}
        onDragStart={(event) => {
          if (!pendingTile || fixed) return
          event.dataTransfer.setData('text/plain', String(pendingTile.slotId))
          event.dataTransfer.effectAllowed = 'move'
          skipClick.current = true
        }}
        onDragEnd={() => {
          window.setTimeout(() => {
            skipClick.current = false
          }, 0)
        }}
        onDragOver={(event) => {
          if (disabled || fixed) return
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
        }}
        onDrop={(event) => handleDrop(event, row, col, fixed !== null)}
      >
        {occupant ? (
          <Tile letter={occupant.letter} blank={occupant.blank} pending={occupant.pending} />
        ) : ghost ? (
          <Tile letter={ghost.letter} blank={ghost.blank} departing />
        ) : premium ? (
          <span className={isCenter ? 'premium-mark is-star' : 'premium-mark'} aria-hidden="true">
            {isCenter ? '★' : PREMIUM_TEXT[premium].short}
          </span>
        ) : null}
      </button>
    )
  })

  return (
    <div className="board-wrap">
      <div className="coord-corner" aria-hidden="true" />
      <div className="coord-cols" aria-hidden="true">
        {COLUMNS.split('').map((letter) => (
          <span key={letter}>{letter}</span>
        ))}
      </div>
      <div className="coord-rows" aria-hidden="true">
        {Array.from({ length: BOARD_SIZE }, (_, row) => (
          <span key={row}>{row + 1}</span>
        ))}
      </div>
      <div className="board-grid" data-tour="board">
        {cells}
      </div>
    </div>
  )
}

function ghostAt(
  departing: readonly DepartingBoardTile[] | undefined,
  row: number,
  col: number,
): DepartingBoardTile | null {
  if (!departing) return null
  return departing.find((tile) => tile.row === row && tile.col === col) ?? null
}

function cellKey(row: number, col: number): string {
  return `${row}:${col}`
}

function highlightClasses(highlights: BoardHighlight[] | undefined): Map<string, string> {
  const map = new Map<string, string[]>()
  for (const highlight of highlights ?? []) {
    const className = `hl-${highlight.kind}`
    for (const cell of highlight.cells) {
      const key = cellKey(cell.row, cell.col)
      const existing = map.get(key)
      if (existing) {
        if (!existing.includes(className)) existing.push(className)
      } else {
        map.set(key, [className])
      }
    }
  }
  const joined = new Map<string, string>()
  for (const [key, names] of map) joined.set(key, names.join(' '))
  return joined
}

function cellTitle(premium: Premium | null, isCenter: boolean): string | undefined {
  if (isCenter) return 'Mittelfeld, doppelter Wortwert'
  if (premium) return PREMIUM_TEXT[premium].long
  return undefined
}

function cellLabel(
  row: number,
  col: number,
  premium: Premium | null,
  isCenter: boolean,
  occupant: { letter: string; blank: boolean; pending: boolean } | null,
): string {
  const column = COLUMNS[col] ?? ''
  const parts = [`${column}${row + 1}`]
  if (isCenter) parts.push('Mittelfeld')
  if (premium) parts.push(PREMIUM_TEXT[premium].long)
  if (occupant) {
    parts.push(occupant.blank ? `Blanko ${occupant.letter}` : `Stein ${occupant.letter}`)
    if (occupant.pending) parts.push('neu gelegt')
  }
  return parts.join(', ')
}

function readSlotId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null
  return Number(value)
}
