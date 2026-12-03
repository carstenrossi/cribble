import { useState } from 'react'
import { SCYTHE } from '../engine/types.ts'
import { Tile } from './Tile.tsx'
import { Dialog } from './Dialog.tsx'
import type { RackSlot } from './placement.ts'

export function ExchangeDialog({
  slots,
  onConfirm,
  onCancel,
}: {
  slots: RackSlot[]
  onConfirm(slotIds: number[]): void
  onCancel(): void
}) {
  const [selected, setSelected] = useState<number[]>([])
  const offered = slots.filter((slot) => slot.tile !== SCYTHE)

  function toggle(id: number) {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  return (
    <Dialog titleId="exchange-title" title="Steine tauschen" onClose={onCancel}>
      <p className="dialog-text">Wähle die Steine, die zurück in den Beutel sollen.</p>
      <div className="exchange-tiles" role="group" aria-label="Bank zum Tauschen">
        {offered.map((slot) => {
          const on = selected.includes(slot.id)
          const label = slot.tile === '?' ? 'Blanko' : `Stein ${slot.tile}`
          return (
            <button
              key={slot.id}
              type="button"
              className={on ? 'exchange-tile is-selected' : 'exchange-tile'}
              aria-pressed={on}
              aria-label={label}
              onClick={() => toggle(slot.id)}
            >
              <Tile letter={slot.tile} blank={slot.tile === '?'} />
            </button>
          )
        })}
      </div>
      <div className="dialog-actions">
        <button
          type="button"
          className="button button-primary"
          disabled={selected.length === 0}
          onClick={() => onConfirm(selected)}
        >
          Tauschen
        </button>
        <button type="button" className="button button-quiet" onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </Dialog>
  )
}
