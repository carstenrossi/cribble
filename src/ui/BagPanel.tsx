import { TILE_DISTRIBUTION } from '../engine/board.ts'
import { BLANK, RACK_SIZE, SCYTHE, SCYTHE_COUNT } from '../engine/types.ts'
import type { Board, GameState, Tile } from '../engine/types.ts'

export function BagPanel({ game }: { game: GameState }) {
  const unseen = unseenCounts(game.board, game.players.human.rack)
  const scythes = game.scythes ? unseenScytheCount(game) : null
  return (
    <section className="panel bag-panel" data-tour="bag">
      <h2>Beutel</h2>
      <p className="bag-count">Im Beutel: {steine(game.bag.length)}</p>
      <div className="bag-bar" aria-hidden="true">
        <div className="bag-bar-fill" style={{ width: `${bagShare(game) * 100}%` }} />
      </div>
      <details className="unseen">
        <summary>Noch nicht gesehen</summary>
        <ul className="unseen-grid">
          {unseen.map((entry) => (
            <li key={entry.tile} title={entry.tile === BLANK ? 'Blanko' : undefined}>
              <span className="unseen-letter">{entry.tile === BLANK ? '?' : entry.tile}</span>
              <span className="unseen-count">{entry.count}</span>
            </li>
          ))}
          {scythes !== null ? (
            <li className="unseen-scythe">
              <span className="unseen-letter">Sense</span>
              <span className="unseen-count">{scythes}</span>
            </li>
          ) : null}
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
  for (const tile of rack) {
    if (!left.has(tile)) continue
    left.set(tile, (left.get(tile) ?? 0) - 1)
  }
  return Object.keys(TILE_DISTRIBUTION).map((tile) => ({
    tile,
    count: Math.max(0, left.get(tile) ?? 0),
  }))
}

/** Sensen im Beutel plus auf der Bank des Computers. Die eigene Bank zählt nicht mit. */
export function unseenScytheCount(game: GameState): number {
  return countScythe(game.bag) + countScythe(game.players.computer.rack)
}

function countScythe(tiles: readonly Tile[]): number {
  let count = 0
  for (const tile of tiles) {
    if (tile === SCYTHE) count += 1
  }
  return count
}

/** Anteil des Beutels, der noch übrig ist, gemessen am Stand nach dem Austeilen. */
function bagShare(game: GameState): number {
  let total = 0
  for (const count of Object.values(TILE_DISTRIBUTION)) total += count
  if (game.scythes) total += SCYTHE_COUNT
  const start = total - 2 * RACK_SIZE
  if (start <= 0) return 0
  return Math.min(1, Math.max(0, game.bag.length / start))
}

function steine(count: number): string {
  return `${count} ${count === 1 ? 'Stein' : 'Steine'}`
}
