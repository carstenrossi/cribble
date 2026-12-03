import { getTile } from '../engine/board.ts'
import type { Board, Cell, ScytheTarget } from '../engine/types.ts'
import { Dialog } from './Dialog.tsx'

export function ScytheDialog({
  target,
  board,
  onConfirm,
  onCancel,
}: {
  target: ScytheTarget
  board: Board
  onConfirm(): void
  onCancel(): void
}) {
  const removed = lettersOn(board, target.removed)
  const kept = lettersOn(board, target.kept)
  return (
    <Dialog titleId="scythe-title" title={`${target.word} sensen?`} onClose={onCancel}>
      <p className="dialog-text">{removedSentence(target.removed.length, removed)}</p>
      {target.kept.length > 0 ? <p className="dialog-text">{keptSentence(kept)}</p> : null}
      <p className="dialog-text">{penaltySentence(target.penalty)}</p>
      <p className="dialog-text">Das ist dein Zug. Die Sense ist danach weg.</p>
      <div className="dialog-actions">
        <button type="button" className="button button-scythe" onClick={onConfirm}>
          Sensen
        </button>
        <button type="button" className="button button-quiet" onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </Dialog>
  )
}

function lettersOn(board: Board, cells: readonly Cell[]): string[] {
  const letters: string[] = []
  for (const cell of cells) {
    const tile = getTile(board, cell.row, cell.col)
    if (tile) letters.push(tile.letter)
  }
  return letters
}

function removedSentence(count: number, letters: readonly string[]): string {
  const list = letters.length > 0 ? `: ${joinList(letters)}` : ''
  if (count === 1) return `Vom Brett geht 1 Stein${list}.`
  return `Vom Brett gehen ${count} Steine${list}.`
}

function keptSentence(letters: readonly string[]): string {
  if (letters.length === 0) {
    return 'Einzelne Steine bleiben liegen, sie stecken auch in einem anderen Wort.'
  }
  if (letters.length === 1) {
    return `${letters[0]} bleibt liegen und steckt auch in einem anderen Wort.`
  }
  return `${joinList(letters)} bleiben liegen, sie stecken auch in einem anderen Wort.`
}

function penaltySentence(penalty: number): string {
  if (penalty === 1) return 'Dem Computer wird 1 Punkt abgezogen.'
  return `Dem Computer werden ${penalty} Punkte abgezogen.`
}

function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  const head = items.slice(0, -1).join(', ')
  return `${head} und ${items[items.length - 1]}`
}
