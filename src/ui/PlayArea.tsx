import { useState } from 'react'
import type { ReactNode } from 'react'
import { getTile } from '../engine/board.ts'
import { BLANK, SCYTHE } from '../engine/types.ts'
import type { Board, Cell, Letter } from '../engine/types.ts'
import { BlankDialog } from './BlankDialog.tsx'
import { Board as BoardGrid, type BoardHighlight, type DepartingBoardTile } from './Board.tsx'
import { Rack } from './Rack.tsx'
import { moveSlot, placeTile, rackSlots, returnTile, selectSlot } from './placement.ts'
import type { PlacementState } from './placement.ts'

interface BlankTarget {
  slotId: number
  cell: Cell
}

export function PlayArea({
  board,
  placement,
  onPlacementChange,
  highlights,
  departing,
  banner,
  dock,
  disabled = false,
  onTileClick,
  onScytheTap,
}: {
  board: Board
  placement: PlacementState
  onPlacementChange(next: PlacementState): void
  highlights?: BoardHighlight[]
  departing?: readonly DepartingBoardTile[]
  /** Leiste direkt über dem Brett, zum Beispiel der Sensenmodus. */
  banner?: ReactNode
  /** Aktionen unter der Bank. Auf schmalen Fenstern liegen beide in einer Leiste. */
  dock?: ReactNode
  disabled?: boolean
  onTileClick?(cell: Cell): void
  onScytheTap?(slotId: number): void
}) {
  const [blankTarget, setBlankTarget] = useState<BlankTarget | null>(null)
  if (disabled && blankTarget !== null) setBlankTarget(null)

  function tryPlace(slotId: number, cell: Cell) {
    if (disabled) return
    if (getTile(board, cell.row, cell.col)) return
    const slot = placement.slots.find((item) => item.id === slotId)
    if (!slot || slot.tile === SCYTHE) return
    const alreadyPending = placement.pending.some((tile) => tile.slotId === slotId)
    if (slot.tile === BLANK && !alreadyPending) {
      setBlankTarget({ slotId, cell })
      return
    }
    onPlacementChange(placeTile(placement, slotId, cell))
  }

  function handleCellClick(cell: Cell) {
    if (disabled || placement.selectedSlotId === null) return
    tryPlace(placement.selectedSlotId, cell)
  }

  function handlePendingClick(slotId: number) {
    if (disabled) return
    const selected = placement.selectedSlotId
    if (selected !== null && selected !== slotId) {
      const tile = placement.pending.find((item) => item.slotId === slotId)
      if (tile) {
        tryPlace(selected, { row: tile.row, col: tile.col })
        return
      }
    }
    onPlacementChange(returnTile(placement, slotId))
  }

  function handleChoose(letter: Letter) {
    if (!blankTarget || disabled) return
    if (getTile(board, blankTarget.cell.row, blankTarget.cell.col)) {
      setBlankTarget(null)
      return
    }
    onPlacementChange(placeTile(placement, blankTarget.slotId, blankTarget.cell, letter))
    setBlankTarget(null)
  }

  return (
    <div className="play-area">
      <div className="play-surface" inert={blankTarget !== null}>
        {banner}
        <BoardGrid
          board={board}
          pending={placement.pending}
          highlights={highlights}
          departing={departing}
          disabled={disabled}
          onCellClick={disabled ? undefined : handleCellClick}
          onCellDrop={disabled ? undefined : (cell, slotId) => tryPlace(slotId, cell)}
          onPendingClick={disabled ? undefined : handlePendingClick}
          onTileClick={onTileClick}
        />
        <div className="dock">
          <Rack
            slots={rackSlots(placement)}
            selectedSlotId={placement.selectedSlotId}
            disabled={disabled}
            scytheActive={onTileClick !== undefined}
            onScytheTap={onScytheTap}
            onSelect={(slotId) => {
              if (!disabled) onPlacementChange(selectSlot(placement, slotId))
            }}
            onDropFromBoard={(slotId) => {
              if (!disabled) onPlacementChange(returnTile(placement, slotId))
            }}
            onReorder={(slotId, toIndex) => {
              if (!disabled) onPlacementChange(moveSlot(placement, slotId, toIndex))
            }}
          />
          {dock}
        </div>
      </div>
      {blankTarget !== null && !disabled ? (
        <BlankDialog onChoose={handleChoose} onCancel={() => setBlankTarget(null)} />
      ) : null}
    </div>
  )
}
