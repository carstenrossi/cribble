import { shuffle } from '../engine/bag.ts'
import { ALPHABET, BLANK, SCYTHE } from '../engine/types.ts'
import type { Cell, Letter, Move, Rng, Tile } from '../engine/types.ts'

/** Ein Stein auf der Bank. `id` bleibt stabil, solange der Stein zur Bank gehört. */
export interface RackSlot {
  id: number
  tile: Tile
}

/** Ein Stein, der in diesem Zug auf dem Brett liegt, aber noch nicht fest ist. */
export interface PendingTile {
  slotId: number
  row: number
  col: number
  letter: Letter
  blank: boolean
}

export interface PlacementState {
  /** Alle Steine der Bank, auch die gerade auf dem Brett liegenden. */
  slots: RackSlot[]
  pending: PendingTile[]
  selectedSlotId: number | null
}

export function createPlacement(rack: readonly Tile[]): PlacementState {
  return {
    slots: rack.map((tile, id) => ({ id, tile })),
    pending: [],
    selectedSlotId: null,
  }
}

/** Slots, die noch auf der Bank liegen, in Bank-Reihenfolge. */
export function rackSlots(state: PlacementState): RackSlot[] {
  const pendingIds = new Set(state.pending.map((tile) => tile.slotId))
  const visible: RackSlot[] = []
  for (const slot of state.slots) {
    if (!pendingIds.has(slot.id)) visible.push({ id: slot.id, tile: slot.tile })
  }
  return visible
}

export function selectSlot(state: PlacementState, slotId: number | null): PlacementState {
  if (slotId === state.selectedSlotId) return state
  if (slotId !== null) {
    const slot = state.slots.find((item) => item.id === slotId)
    if (!slot || slot.tile === SCYTHE) return state
  }
  return copyState(state, { selectedSlotId: slotId })
}

/**
 * Legt den Slot auf `cell` oder verschiebt ihn dorthin.
 * Ein anderer pending-Stein auf dem Zielfeld geht zurück auf die Bank.
 * Ein Blanko braucht `blankLetter`, außer er liegt schon und behält seinen Buchstaben.
 * Ob das Feld auf dem Brett frei ist, prüft die Oberfläche.
 */
export function placeTile(
  state: PlacementState,
  slotId: number,
  cell: Cell,
  blankLetter?: Letter,
): PlacementState {
  const slot = state.slots.find((item) => item.id === slotId)
  if (!slot || slot.tile === SCYTHE) return state

  const existing = state.pending.find((tile) => tile.slotId === slotId)
  const resolved = resolveLetter(slot.tile, existing, blankLetter)
  if (!resolved) return state

  const pending: PendingTile[] = []
  let placed = false
  for (const tile of state.pending) {
    if (tile.slotId === slotId) {
      pending.push({
        slotId,
        row: cell.row,
        col: cell.col,
        letter: resolved.letter,
        blank: resolved.blank,
      })
      placed = true
      continue
    }
    if (tile.row === cell.row && tile.col === cell.col) continue
    pending.push({
      slotId: tile.slotId,
      row: tile.row,
      col: tile.col,
      letter: tile.letter,
      blank: tile.blank,
    })
  }
  if (!placed) {
    pending.push({
      slotId,
      row: cell.row,
      col: cell.col,
      letter: resolved.letter,
      blank: resolved.blank,
    })
  }

  return copyState(state, { pending, selectedSlotId: null })
}

export function returnTile(state: PlacementState, slotId: number): PlacementState {
  if (!state.pending.some((tile) => tile.slotId === slotId)) return state
  return copyState(state, {
    pending: state.pending.filter((tile) => tile.slotId !== slotId),
  })
}

export function recallAll(state: PlacementState): PlacementState {
  if (state.pending.length === 0) return state
  return copyState(state, { pending: [] })
}

/** Mischt nur die Reihenfolge der Slots. Pending und Auswahl bleiben. */
export function shuffleRack(state: PlacementState, rng?: Rng): PlacementState {
  const slots = state.slots.map((slot) => ({ id: slot.id, tile: slot.tile }))
  return copyState(state, { slots: shuffle(slots, rng) })
}

/**
 * Setzt den Slot an die Stelle `toIndex` in der sichtbaren Bank (`rackSlots`).
 * Steine, die gerade auf dem Brett liegen, behalten ihre Position im Slot-Array.
 */
export function moveSlot(state: PlacementState, slotId: number, toIndex: number): PlacementState {
  const pendingIds = new Set(state.pending.map((tile) => tile.slotId))
  const rack = state.slots.filter((slot) => !pendingIds.has(slot.id))
  const fromIndex = rack.findIndex((slot) => slot.id === slotId)
  if (fromIndex < 0) return state

  const target = clampIndex(toIndex, rack.length)
  if (target === fromIndex) return state

  const nextRack = rack.slice()
  const removed = nextRack.splice(fromIndex, 1)
  const moved = removed[0]
  if (moved === undefined) return state
  nextRack.splice(target, 0, moved)

  let rackIndex = 0
  const slots = state.slots.map((slot) => {
    if (pendingIds.has(slot.id)) return { id: slot.id, tile: slot.tile }
    const replacement = nextRack[rackIndex]
    rackIndex += 1
    if (replacement === undefined) return { id: slot.id, tile: slot.tile }
    return { id: replacement.id, tile: replacement.tile }
  })
  return copyState(state, { slots })
}

export function toMove(state: PlacementState): Move {
  return {
    placements: state.pending.map((tile) => ({
      row: tile.row,
      col: tile.col,
      letter: tile.letter,
      blank: tile.blank,
    })),
  }
}

function resolveLetter(
  tile: Tile,
  existing: PendingTile | undefined,
  blankLetter: Letter | undefined,
): { letter: Letter; blank: boolean } | null {
  if (tile !== BLANK) return { letter: tile, blank: false }
  if (blankLetter !== undefined) {
    const normalized = normalizeLetter(blankLetter)
    if (normalized) return { letter: normalized, blank: true }
  }
  if (existing) return { letter: existing.letter, blank: true }
  return null
}

function normalizeLetter(letter: Letter): Letter | null {
  const upper = letter.trim().toLocaleUpperCase('de-DE')
  if (upper.length !== 1 || !ALPHABET.includes(upper)) return null
  return upper
}

function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0
  const truncated = Number.isFinite(index) ? Math.trunc(index) : 0
  if (truncated < 0) return 0
  if (truncated > length - 1) return length - 1
  return truncated
}

function copyState(
  state: PlacementState,
  patch: {
    slots?: RackSlot[]
    pending?: PendingTile[]
    selectedSlotId?: number | null
  },
): PlacementState {
  const slots = patch.slots ?? state.slots
  const pending = patch.pending ?? state.pending
  return {
    slots: slots.map((slot) => ({ id: slot.id, tile: slot.tile })),
    pending: pending.map((tile) => ({
      slotId: tile.slotId,
      row: tile.row,
      col: tile.col,
      letter: tile.letter,
      blank: tile.blank,
    })),
    selectedSlotId:
      patch.selectedSlotId === undefined ? state.selectedSlotId : patch.selectedSlotId,
  }
}
