import { useRef } from 'react'
import type { DragEvent } from 'react'
import { Tile } from './Tile.tsx'
import type { RackSlot } from './placement.ts'

export function Rack({
  slots,
  selectedSlotId,
  disabled = false,
  onSelect,
  onDropFromBoard,
  onReorder,
}: {
  slots: RackSlot[]
  selectedSlotId: number | null
  disabled?: boolean
  onSelect?(slotId: number | null): void
  onDropFromBoard?(slotId: number): void
  onReorder?(slotId: number, toIndex: number): void
}) {
  const skipClick = useRef(false)

  function handleDragStart(event: DragEvent<HTMLButtonElement>, slotId: number) {
    event.dataTransfer.setData('text/plain', String(slotId))
    event.dataTransfer.effectAllowed = 'move'
    skipClick.current = true
  }

  function handleDragEnd() {
    window.setTimeout(() => {
      skipClick.current = false
    }, 0)
  }

  function handleClick(slotId: number) {
    if (skipClick.current) {
      skipClick.current = false
      return
    }
    if (disabled) return
    onSelect?.(selectedSlotId === slotId ? null : slotId)
  }

  function handleSlotDrop(event: DragEvent<HTMLButtonElement>, toIndex: number) {
    event.preventDefault()
    event.stopPropagation()
    const slotId = readSlotId(event.dataTransfer.getData('text/plain'))
    if (slotId === null || disabled) return
    if (slots.some((slot) => slot.id === slotId)) onReorder?.(slotId, toIndex)
    else onDropFromBoard?.(slotId)
  }

  function handleRackDrop(event: DragEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || disabled) return
    event.preventDefault()
    const slotId = readSlotId(event.dataTransfer.getData('text/plain'))
    if (slotId === null) return
    if (!slots.some((slot) => slot.id === slotId)) onDropFromBoard?.(slotId)
  }

  return (
    <div
      className="rack"
      data-tour="rack"
      role="group"
      aria-label="Bank"
      onDragOver={(event) => {
        if (!disabled) event.preventDefault()
      }}
      onDrop={handleRackDrop}
    >
      {slots.map((slot, index) => {
        const selected = slot.id === selectedSlotId
        return (
          <button
            key={slot.id}
            type="button"
            className={selected ? 'rack-slot is-selected' : 'rack-slot'}
            data-slot-id={slot.id}
            disabled={disabled}
            draggable={!disabled}
            aria-pressed={selected}
            aria-label={slot.tile === '?' ? 'Blanko' : `Stein ${slot.tile}`}
            onClick={() => handleClick(slot.id)}
            onDragStart={(event) => handleDragStart(event, slot.id)}
            onDragEnd={handleDragEnd}
            onDragOver={(event) => {
              if (!disabled) event.preventDefault()
            }}
            onDrop={(event) => handleSlotDrop(event, index)}
          >
            <Tile letter={slot.tile} blank={slot.tile === '?'} />
          </button>
        )
      })}
    </div>
  )
}

function readSlotId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null
  return Number(value)
}
