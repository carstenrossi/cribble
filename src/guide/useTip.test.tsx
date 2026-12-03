// @vitest-environment jsdom
import { act, cleanup, render, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AiClient } from '../aiClient.ts'
import { createEmptyBoard } from '../engine/board.ts'
import type { GameState, GeneratedMove, TurnRecord } from '../engine/types.ts'
import { TipCard } from './TipCard.tsx'
import { tipView } from './tip.ts'
import { useTip } from './useTip.ts'

afterEach(() => {
  cleanup()
})

function game(history: TurnRecord[] = []): GameState {
  return {
    board: createEmptyBoard(),
    bag: ['E', 'E', 'E', 'E', 'E', 'E', 'E'],
    players: {
      human: { rack: ['H', 'A', 'U', 'S', 'E', 'R', 'N'], score: 0 },
      computer: { rack: ['T', 'I', 'L', 'O', 'D', 'M', 'B'], score: 0 },
    },
    turn: 'human',
    history,
    scorelessTurns: 0,
    difficulty: 'easy',
    result: null,
  }
}

function sample(): GeneratedMove {
  return {
    move: {
      placements: [
        { row: 7, col: 7, letter: 'H', blank: false },
        { row: 7, col: 8, letter: 'A', blank: false },
      ],
    },
    words: [
      {
        text: 'HA',
        direction: 'across',
        cells: [
          { row: 7, col: 7, letter: 'H', blank: false, isNew: true },
          { row: 7, col: 8, letter: 'A', blank: false, isNew: true },
        ],
      },
    ],
    score: 5,
  }
}

function client(hint: AiClient['hint']): AiClient {
  return {
    ready: Promise.resolve(),
    bestMove: async () => ({ type: 'pass' }),
    hint,
    dispose() {},
  }
}

describe('useTip', () => {
  it('steigt von Stufe 1 auf 3, ohne neu anzufragen', async () => {
    const move = sample()
    const current = game()
    let calls = 0
    const ai = client(async () => {
      calls += 1
      return move
    })
    const { result } = renderHook(() =>
      useTip({ enabled: true, ai, game: current, canAsk: true }),
    )
    await act(async () => {
      result.current.request()
    })
    expect(result.current.state).toEqual({ status: 'ready', move, stage: 1 })
    act(() => result.current.more())
    expect(result.current.state).toEqual({ status: 'ready', move, stage: 2 })
    act(() => result.current.more())
    expect(result.current.state).toEqual({ status: 'ready', move, stage: 3 })
    act(() => result.current.more())
    expect(result.current.state).toEqual({ status: 'ready', move, stage: 3 })
    expect(calls).toBe(1)
  })

  it('meldet, wenn kein Zug möglich ist', async () => {
    const current = game()
    const ai = client(async () => null)
    const { result } = renderHook(() =>
      useTip({ enabled: true, ai, game: current, canAsk: true }),
    )
    await act(async () => {
      result.current.request()
    })
    expect(result.current.state.status).toBe('none')
  })

  it('verwirft den Tipp bei einem neuen Zug und bei einem neuen Spiel', async () => {
    const move = sample()
    const ai = client(async () => move)
    const { result, rerender } = renderHook(
      ({ current }: { current: GameState }) =>
        useTip({ enabled: true, ai, game: current, canAsk: true }),
      { initialProps: { current: game() } },
    )
    await act(async () => {
      result.current.request()
    })
    expect(result.current.state.status).toBe('ready')

    rerender({ current: game([{ type: 'pass', player: 'human' }]) })
    expect(result.current.state.status).toBe('idle')

    await act(async () => {
      result.current.request()
    })
    expect(result.current.state.status).toBe('ready')
    rerender({ current: game() })
    expect(result.current.state.status).toBe('idle')
  })

  it('ignoriert eine veraltete Antwort', async () => {
    let resolveHint: (move: GeneratedMove | null) => void = () => {}
    const ai = client(
      () =>
        new Promise((resolve) => {
          resolveHint = resolve
        }),
    )
    const { result, rerender } = renderHook(
      ({ current }: { current: GameState }) =>
        useTip({ enabled: true, ai, game: current, canAsk: true }),
      { initialProps: { current: game() } },
    )
    act(() => result.current.request())
    expect(result.current.state.status).toBe('loading')

    rerender({ current: game([{ type: 'pass', player: 'computer' }]) })
    expect(result.current.state.status).toBe('idle')

    await act(async () => {
      resolveHint(sample())
    })
    await waitFor(() => {
      expect(result.current.state.status).toBe('idle')
    })
  })
})

describe('TipCard und Sense', () => {
  const note = 'Auch die Sense ist eine Möglichkeit. Der höchste Abzug wäre 18 Punkte.'
  const compare = 'Dieser Zug bringt dir 5 Punkte, die Sense kostet den Computer bis zu 18 Punkte.'
  const handlers = {
    onRequest() {},
    onMore() {},
    onPlace() {},
    onClose() {},
  }

  it('nennt die Sense im Leerlauf und auf Stufe 3 den Vergleich, ohne zu raten', () => {
    const idle = render(
      <TipCard canAsk state={{ status: 'idle' }} view={null} none={null} scytheNote={note} scytheCompare={compare} {...handlers} />,
    )
    expect(idle.container.textContent).toContain(note)
    expect(idle.container.textContent).not.toContain('Dieser Zug bringt')
    idle.unmount()

    const move = sample()
    const early = render(
      <TipCard
        canAsk
        state={{ status: 'ready', move, stage: 1 }}
        view={tipView(move, 1, ['H', 'A'])}
        none={null}
        scytheNote={note}
        scytheCompare={compare}
        {...handlers}
      />,
    )
    expect(early.container.textContent).toContain(note)
    expect(early.container.textContent).not.toContain('Dieser Zug bringt')
    early.unmount()

    const ready = render(
      <TipCard
        canAsk
        state={{ status: 'ready', move, stage: 3 }}
        view={tipView(move, 3, ['H', 'A'])}
        none={null}
        scytheNote={note}
        scytheCompare={compare}
        {...handlers}
      />,
    )
    expect(ready.container.textContent).toContain(note)
    expect(ready.container.textContent).toContain(compare)
    expect(note).not.toMatch(/besser|nimm|solltest/i)
    expect(compare).not.toMatch(/besser|nimm|solltest/i)
  })
})
