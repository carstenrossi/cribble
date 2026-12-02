import { TILE_DISTRIBUTION } from '../engine/board.ts'
import { BLANK } from '../engine/types.ts'
import type { Board, GameState, Tile } from '../engine/types.ts'

export function BagPanel({ game }: { game: GameState }) {
  const unseen = unseenCounts(game.board, game.players.human.rack)
  return (
    <section className="panel bag-panel" data-tour="bag">
      <h2>Beutel</h2>
      <p className="bag-count">Im Beutel: {steine(game.bag.length)}</p>
      <details className="unseen">
        <summary>Noch nicht gesehen</summary>
        <ul className="unseen-grid">
          {unseen.map((entry) => (
            <li key={entry.tile} title={entry.tile === BLANK ? 'Blanko' : undefined}>
              <span className="unseen-letter">{entry.tile === BLANK ? '?' : entry.tile}</span>
              <span className="unseen-count">{entry.count}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}

/** Beutel plus Bank des Computers: Verteilung minus Brett (Blanko zählt als ?) minus eigene Bank. */
export function unseenCounts(board: Board, rack: readonly Tile[]): { tile: Tile; count: number }[] {
  const left = new Map<string, number>()
  for (const [tile, count] of Object.entries(TILE_DISTRIBUTION)) left.set(tile, count)
  for (const cell of board) {
    if (!cell) continue
    const tile = cell.blank ? BLANK : cell.letter
    left.set(tile, (left.get(tile) ?? 0) - 1)
  }
  for (const tile of rack) left.set(tile, (left.get(tile) ?? 0) - 1)
  return Object.keys(TILE_DISTRIBUTION).map((tile) => ({
    tile,
    count: Math.max(0, left.get(tile) ?? 0),
  }))
}

function steine(count: number): string {
  return `${count} ${count === 1 ? 'Stein' : 'Steine'}`
}
