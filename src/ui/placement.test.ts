import { describe, expect, it } from 'vitest'
import type { PlacementState } from './placement.ts'
import {
  createPlacement,
  moveSlot,
  placeTile,
  rackSlots,
  recallAll,
  returnTile,
  selectSlot,
  shuffleRack,
  toMove,
} from './placement.ts'

function freeze(state: PlacementState): PlacementState {
  for (const slot of state.slots) Object.freeze(slot)
  for (const tile of state.pending) Object.freeze(tile)
  Object.freeze(state.slots)
  Object.freeze(state.pending)
  return Object.freeze(state)
}

describe('createPlacement', () => {
  it('vergibt stabile Ids in Bank-Reihenfolge', () => {
    const rack = ['E', '?', 'Ä']
    const state = createPlacement(rack)
    rack.push('X')
    expect(state).toEqual({
      slots: [
        { id: 0, tile: 'E' },
        { id: 1, tile: '?' },
        { id: 2, tile: 'Ä' },
      ],
      pending: [],
      selectedSlotId: null,
    })
  })
})

describe('rackSlots', () => {
  it('lässt gelegene Steine aus und behält die Reihenfolge', () => {
    const placed = placeTile(createPlacement(['E', 'R', 'N']), 1, { row: 2, col: 3 })
    expect(rackSlots(placed).map((slot) => slot.tile)).toEqual(['E', 'N'])
  })

  it('gibt Kopien zurück', () => {
    const state = createPlacement(['A'])
    const slots = rackSlots(state)
    slots[0]!.tile = 'Z'
    expect(state.slots[0]!.tile).toBe('A')
  })
})

describe('selectSlot', () => {
  it('wählt einen Slot und hebt die Auswahl wieder auf', () => {
    const state = createPlacement(['A', 'B'])
    const selected = selectSlot(state, 1)
    expect(selected.selectedSlotId).toBe(1)
    expect(selectSlot(selected, 1)).toBe(selected)
    expect(selectSlot(selected, null).selectedSlotId).toBeNull()
  })

  it('ignoriert unbekannte Ids', () => {
    const state = createPlacement(['A'])
    expect(selectSlot(state, 4)).toBe(state)
  })
})

describe('placeTile', () => {
  it('legt einen Stein und hebt die Auswahl auf', () => {
    const selected = selectSlot(createPlacement(['S', 'T']), 0)
    const placed = placeTile(selected, 0, { row: 4, col: 5 }, 'Ä')
    expect(placed.pending).toEqual([
      { slotId: 0, row: 4, col: 5, letter: 'S', blank: false },
    ])
    expect(placed.selectedSlotId).toBeNull()
    expect(placed.slots.map((slot) => slot.tile)).toEqual(['S', 'T'])
  })

  it('verschiebt einen schon gelegten Stein und behält die übrigen', () => {
    const first = placeTile(createPlacement(['A', 'B']), 0, { row: 1, col: 1 })
    const second = placeTile(first, 1, { row: 1, col: 2 })
    const moved = placeTile(second, 0, { row: 3, col: 3 })
    expect(moved.pending).toEqual([
      { slotId: 0, row: 3, col: 3, letter: 'A', blank: false },
      { slotId: 1, row: 1, col: 2, letter: 'B', blank: false },
    ])
  })

  it('schickt den bisherigen pending-Stein auf dem Zielfeld zurück', () => {
    const first = placeTile(createPlacement(['A', 'B']), 0, { row: 2, col: 2 })
    const swapped = placeTile(first, 1, { row: 2, col: 2 })
    expect(swapped.pending).toEqual([
      { slotId: 1, row: 2, col: 2, letter: 'B', blank: false },
    ])
    expect(rackSlots(swapped).map((slot) => slot.tile)).toEqual(['A'])
  })

  it('legt einen Blanko nur mit Buchstabe und normalisiert ihn', () => {
    const state = selectSlot(createPlacement(['?']), 0)
    expect(placeTile(state, 0, { row: 0, col: 1 })).toBe(state)
    expect(placeTile(state, 0, { row: 0, col: 1 }, '1')).toBe(state)
    const placed = placeTile(state, 0, { row: 0, col: 1 }, 'ä')
    expect(placed.pending).toEqual([
      { slotId: 0, row: 0, col: 1, letter: 'Ä', blank: true },
    ])
    expect(placed.selectedSlotId).toBeNull()
  })

  it('behält den Buchstaben eines gelegten Blankos beim Verschieben', () => {
    const placed = placeTile(createPlacement(['?']), 0, { row: 0, col: 0 }, 'Ö')
    const moved = placeTile(placed, 0, { row: 4, col: 4 })
    expect(moved.pending).toEqual([
      { slotId: 0, row: 4, col: 4, letter: 'Ö', blank: true },
    ])
    const changed = placeTile(placed, 0, { row: 5, col: 1 }, 'Ü')
    expect(changed.pending[0]).toMatchObject({ letter: 'Ü', blank: true, row: 5, col: 1 })
  })

  it('lässt zwei Blankos unabhängig voneinander zu', () => {
    const first = placeTile(createPlacement(['?', '?']), 0, { row: 0, col: 0 }, 'A')
    const second = placeTile(first, 1, { row: 0, col: 1 }, 'B')
    expect(second.pending.map((tile) => tile.letter)).toEqual(['A', 'B'])
    expect(second.pending.every((tile) => tile.blank)).toBe(true)
  })

  it('ignoriert unbekannte Slots', () => {
    const state = createPlacement(['E'])
    expect(placeTile(state, 3, { row: 0, col: 0 })).toBe(state)
  })
})

describe('returnTile und recallAll', () => {
  it('holt einen Stein zurück und nimmt alle zurück', () => {
    const placed = placeTile(
      placeTile(createPlacement(['E', 'R']), 0, { row: 1, col: 1 }),
      1,
      { row: 1, col: 2 },
    )
    const selected = selectSlot(placed, 0)
    const returned = returnTile(selected, 1)
    expect(returned.pending.map((tile) => tile.slotId)).toEqual([0])
    expect(returned.selectedSlotId).toBe(0)
    expect(returnTile(returned, 1)).toBe(returned)
    const cleared = recallAll(returned)
    expect(cleared.pending).toEqual([])
    expect(cleared.slots.map((slot) => slot.tile)).toEqual(['E', 'R'])
    expect(recallAll(cleared)).toBe(cleared)
  })
})

describe('shuffleRack', () => {
  it('mischt nur die Slot-Reihenfolge', () => {
    const placed = placeTile(createPlacement(['E', 'R', 'N', 'S']), 1, { row: 4, col: 4 })
    const selected = selectSlot(placed, 0)
    const shuffled = shuffleRack(selected, () => 0)
    expect(shuffled.slots.map((slot) => slot.tile)).toEqual(['R', 'N', 'S', 'E'])
    expect(shuffled.pending).toEqual(selected.pending)
    expect(shuffled.selectedSlotId).toBe(0)
    expect(selected.slots.map((slot) => slot.tile)).toEqual(['E', 'R', 'N', 'S'])
    shuffled.slots[0]!.tile = 'X'
    expect(selected.slots[0]!.tile).toBe('E')
  })
})

describe('Sense', () => {
  it('landet nie auf dem Brett und lässt sich auf der Bank umsortieren', () => {
    const state = createPlacement(['E', '!', 'A'])
    const selected = selectSlot(state, 0)
    expect(placeTile(state, 1, { row: 7, col: 7 })).toBe(state)
    expect(placeTile(selected, 1, { row: 7, col: 7 }, 'A')).toBe(selected)
    expect(selected.pending).toEqual([])
    expect(selectSlot(state, 1)).toBe(state)
    expect(moveSlot(state, 1, 0).slots.map((slot) => slot.tile)).toEqual(['!', 'E', 'A'])
    expect(state.slots.map((slot) => slot.tile)).toEqual(['E', '!', 'A'])
  })
})

describe('moveSlot', () => {
  it('sortiert die sichtbare Bank um', () => {
    const state = createPlacement(['A', 'B', 'C', 'D'])
    expect(moveSlot(state, 0, 0)).toBe(state)
    expect(moveSlot(state, 0, 3).slots.map((slot) => slot.tile)).toEqual(['B', 'C', 'D', 'A'])
    expect(moveSlot(state, 3, 0).slots.map((slot) => slot.tile)).toEqual(['D', 'A', 'B', 'C'])
    expect(moveSlot(state, 0, 1).slots.map((slot) => slot.tile)).toEqual(['B', 'A', 'C', 'D'])
    expect(moveSlot(state, 9, 0)).toBe(state)
  })

  it('lässt gelegene Steine an ihrer Slot-Position', () => {
    const placed = placeTile(createPlacement(['A', 'B', 'C']), 1, { row: 0, col: 0 })
    const moved = moveSlot(placed, 2, 0)
    expect(moved.slots.map((slot) => slot.tile)).toEqual(['C', 'B', 'A'])
    expect(moved.pending).toEqual(placed.pending)
    expect(rackSlots(moved).map((slot) => slot.tile)).toEqual(['C', 'A'])
    expect(moveSlot(placed, 1, 0)).toBe(placed)
  })
})

describe('toMove', () => {
  it('übernimmt die gelegten Steine ohne Slot-Id', () => {
    expect(toMove(createPlacement(['A']))).toEqual({ placements: [] })
    const placed = placeTile(
      placeTile(createPlacement(['A', '?']), 0, { row: 2, col: 2 }),
      1,
      { row: 2, col: 3 },
      'Ä',
    )
    expect(toMove(placed)).toEqual({
      placements: [
        { row: 2, col: 2, letter: 'A', blank: false },
        { row: 2, col: 3, letter: 'Ä', blank: true },
      ],
    })
  })
})

describe('Reinheit', () => {
  it('verändert eingefrorene Zustände nicht', () => {
    const state = freeze(createPlacement(['A', '?', 'B', 'C']))
    expect(() => {
      const selected = freeze(selectSlot(state, 2))
      const placed = freeze(placeTile(selected, 2, { row: 2, col: 3 }))
      const blank = freeze(placeTile(placed, 1, { row: 2, col: 4 }, 'Ö'))
      const swapped = freeze(placeTile(blank, 0, { row: 2, col: 4 }))
      freeze(returnTile(swapped, 0))
      freeze(recallAll(swapped))
      freeze(shuffleRack(state, () => 0))
      freeze(moveSlot(state, 3, 0))
      toMove(blank)
      rackSlots(state)
    }).not.toThrow()
    expect(state.slots.map((slot) => slot.tile)).toEqual(['A', '?', 'B', 'C'])
    expect(state.pending).toEqual([])
    expect(state.selectedSlotId).toBeNull()
  })
})
