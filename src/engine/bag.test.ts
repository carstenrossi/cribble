import { describe, expect, it } from 'vitest'
import { createBag, drawTiles, shuffle } from './bag.ts'
import { TILE_DISTRIBUTION } from './board.ts'
import type { Rng } from './types.ts'

function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value = (value + Math.imul(value ^ (value >>> 7), value | 61)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function tally(tiles: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const tile of tiles) counts[tile] = (counts[tile] ?? 0) + 1
  return counts
}

describe('createBag', () => {
  it('enthält genau die Verteilung', () => {
    expect(tally(createBag(mulberry32(7)))).toEqual(TILE_DISTRIBUTION)
    expect(createBag(mulberry32(7))).toHaveLength(102)
    expect(tally(createBag())).toEqual(TILE_DISTRIBUTION)
  })

  it('mischt bei gleichem Zufallsgenerator gleich', () => {
    expect(createBag(mulberry32(42))).toEqual(createBag(mulberry32(42)))
    expect(createBag(mulberry32(42))).not.toEqual(createBag(mulberry32(43)))
  })
})

describe('shuffle', () => {
  it('mischt Fisher-Yates, ohne das Argument zu verändern', () => {
    const items = [1, 2, 3, 4]
    const shuffled = shuffle(items, () => 0)
    expect(items).toEqual([1, 2, 3, 4])
    expect(shuffled).not.toBe(items)
    expect(shuffled).toEqual([2, 3, 4, 1])
    expect(shuffle([1, 2, 3, 4], () => 0.999999)).toEqual([1, 2, 3, 4])
  })
})

describe('drawTiles', () => {
  it('nimmt die Steine am Ende und lässt den Beutel unverändert', () => {
    const bag = ['E', 'N', 'S', 'I', 'R']
    const drawn = drawTiles(bag, 3)
    expect(drawn.drawn).toEqual(['S', 'I', 'R'])
    expect(drawn.bag).toEqual(['E', 'N'])
    expect(drawn.bag).not.toBe(bag)
    expect(bag).toEqual(['E', 'N', 'S', 'I', 'R'])
    expect([...drawn.bag, ...drawn.drawn]).toEqual(bag)
  })

  it('zieht am Ende höchstens so viele Steine, wie noch da sind', () => {
    const bag = ['A', 'B', 'C']
    expect(drawTiles(bag, 10)).toEqual({ drawn: ['A', 'B', 'C'], bag: [] })
    expect(drawTiles(bag, 0)).toEqual({ drawn: [], bag: ['A', 'B', 'C'] })
    expect(drawTiles(bag, 0).bag).not.toBe(bag)
    expect(bag).toEqual(['A', 'B', 'C'])

    const first = drawTiles(bag, 1)
    const second = drawTiles(first.bag, 5)
    expect(first.drawn).toEqual(['C'])
    expect(second.drawn).toEqual(['A', 'B'])
    expect(second.bag).toEqual([])
  })
})
