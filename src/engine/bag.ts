import { TILE_DISTRIBUTION } from './board.ts'
import type { Rng, Tile } from './types.ts'

/** 102 Steine in Vertragsreihenfolge, danach Fisher-Yates. Ohne rng: Math.random. */
export function createBag(rng?: Rng): Tile[] {
  const tiles: Tile[] = []
  for (const [tile, count] of Object.entries(TILE_DISTRIBUTION)) {
    for (let index = 0; index < count; index++) tiles.push(tile)
  }
  return shuffle(tiles, rng)
}

/** Fisher-Yates. Das Argument bleibt unverändert. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const result = items.slice()
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(rng() * (index + 1))
    const current = result[index] as T
    result[index] = result[swapIndex] as T
    result[swapIndex] = current
  }
  return result
}

/**
 * Nimmt die letzten `count` Steine, höchstens so viele, wie vorhanden sind.
 * `drawn` behält ihre Reihenfolge im Beutel, `bag` ist der vordere Rest.
 * Beide Arrays sind neu. Eine nicht positive Anzahl zieht nichts.
 */
export function drawTiles(
  bag: readonly Tile[],
  count: number,
): { drawn: Tile[]; bag: Tile[] } {
  const requested = Math.trunc(count)
  const taken =
    requested > 0 && Number.isFinite(requested) ? Math.min(bag.length, requested) : 0
  const start = bag.length - taken
  return {
    drawn: bag.slice(start),
    bag: bag.slice(0, start),
  }
}
