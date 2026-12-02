import { useState } from 'react'
import { getTile } from '../engine/board.ts'
import { BLANK } from '../engine/types.ts'
import type { Board, Cell, Letter } from '../engine/types.ts'
import { BlankDialog } from './BlankDialog.tsx'
import { Board as BoardGrid, type BoardHighlight } from './Board.tsx'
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
  disabled = false,
}: {
  board: Board
  placement: PlacementState
  onPlacementChange(next: PlacementState): void
  highlights?: BoardHighlight[]
  disabled?: boolean
}) {
  const [blankTarget, setBlankTarget] = useState<BlankTarget | null>(null)
  if (disabled && blankTarget !== null) setBlankTarget(null)

  function tryPlace(slotId: number, cell: Cell) {
    if (disabled) return
    if (getTile(board, cell.row, cell.col)) return
    const slot = placement.slots.find((item) => item.id === slotId)
    if (!slot) return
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
        <BoardGrid
          board={board}
          pending={placement.pending}
          highlights={highlights}
          disabled={disabled}
          onCellClick={handleCellClick}
          onCellDrop={(cell, slotId) => tryPlace(slotId, cell)}
          onPendingClick={handlePendingClick}
        />
        <Rack
          slots={rackSlots(placement)}
          selectedSlotId={placement.selectedSlotId}
          disabled={disabled}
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
      </div>
      {blankTarget !== null && !disabled ? (
        <BlankDialog onChoose={handleChoose} onCancel={() => setBlankTarget(null)} />
      ) : null}
    </div>
  )
}
