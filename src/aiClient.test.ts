import { describe, expect, it } from 'vitest'
import { createAiClient } from './aiClient.ts'
import type { WorkerLike } from './aiClient.ts'
import { createEmptyBoard } from './engine/board.ts'
import type { WorkerRequest, WorkerResponse } from './engine/types.ts'

interface FakeWorker {
  readonly worker: WorkerLike
  readonly sent: WorkerRequest[]
  terminated: boolean
  reply(response: WorkerResponse): void
  fail(event?: unknown): void
}

function fakeWorker(): FakeWorker {
  const sent: WorkerRequest[] = []
  const fake: WorkerLike = {
    postMessage(message) {
      sent.push(message)
    },
    terminate() {
      handle.terminated = true
    },
    onmessage: null,
    onerror: null,
  }
  const handle: FakeWorker = {
    worker: fake,
    sent,
    terminated: false,
    reply(response) {
      fake.onmessage?.({ data: response })
    },
    fail(event) {
      fake.onerror?.(event ?? new Event('error'))
    },
  }
  return handle
}

describe('createAiClient', () => {
  it('wird bereit, sobald der Worker ready meldet', async () => {
    const fake = fakeWorker()
    const client = createAiClient('/dict.txt.gz', () => fake.worker)
    expect(fake.sent).toEqual([{ type: 'init', dictUrl: '/dict.txt.gz' }])
    const pending = expect(client.ready).resolves.toBeUndefined()
    fake.reply({ type: 'ready', wordCount: 12 })
    await pending
  })

  it('lehnt ready ab, wenn das Laden scheitert', async () => {
    const fake = fakeWorker()
    const client = createAiClient('/dict.txt.gz', () => fake.worker)
    const board = createEmptyBoard()
    const move = client.bestMove(board, ['A'], 10, 'hard')
    const readyError = expect(client.ready).rejects.toThrow('Wortliste fehlt')
    const moveError = expect(move).rejects.toThrow('Wortliste fehlt')
    fake.reply({ type: 'error', message: 'Wortliste fehlt' })
    await readyError
    await moveError
  })

  it('löst bestMove und hint über die id auf, auch bei vertauschter Reihenfolge', async () => {
    const fake = fakeWorker()
    const client = createAiClient('/dict.txt.gz', () => fake.worker)
    fake.reply({ type: 'ready', wordCount: 3 })
    await client.ready

    const board = createEmptyBoard()
    const rack = ['A', 'B']
    const first = client.bestMove(board, rack, 11, 'medium')
    const second = client.hint(board, ['C'])
    const best = fake.sent[1]
    const hint = fake.sent[2]
    expect(best).toEqual({
      type: 'bestMove',
      id: 1,
      board,
      rack,
      bagSize: 11,
      difficulty: 'medium',
    })
    expect(hint).toEqual({ type: 'hint', id: 2, board, rack: ['C'] })
    if (best?.type !== 'bestMove' || hint?.type !== 'hint') return

    const hinted = expect(second).resolves.toBeNull()
    fake.reply({ type: 'hint', id: hint.id, move: null })
    await hinted
    const action = { type: 'pass' as const }
    const played = expect(first).resolves.toEqual(action)
    fake.reply({ type: 'bestMove', id: best.id, action })
    await played
  })

  it('lehnt nur das Promise mit der genannten id ab', async () => {
    const fake = fakeWorker()
    const client = createAiClient('/dict.txt.gz', () => fake.worker)
    fake.reply({ type: 'ready', wordCount: 1 })
    await client.ready

    const board = createEmptyBoard()
    const move = client.bestMove(board, ['A'], 3, 'easy')
    const hint = client.hint(board, ['B'])
    const best = fake.sent[1]
    const hinted = fake.sent[2]
    expect(best?.type).toBe('bestMove')
    expect(hinted?.type).toBe('hint')
    if (best?.type !== 'bestMove' || hinted?.type !== 'hint') return

    const rejected = expect(move).rejects.toThrow('keine Züge')
    fake.reply({ type: 'error', id: best.id, message: 'keine Züge' })
    await rejected
    const resolved = expect(hint).resolves.toBeNull()
    fake.reply({ type: 'hint', id: hinted.id, move: null })
    await resolved
  })

  it('lehnt offene Promises ab, wenn der Client beendet wird', async () => {
    const fake = fakeWorker()
    const client = createAiClient('/dict.txt.gz', () => fake.worker)
    const ready = expect(client.ready).rejects.toThrow('Der Computer-Gegner wurde beendet')
    const board = createEmptyBoard()
    const move = client.bestMove(board, ['A'], 4, 'hard')
    const rejected = expect(move).rejects.toThrow('Der Computer-Gegner wurde beendet')
    client.dispose()
    expect(fake.terminated).toBe(true)
    await ready
    await rejected
    client.dispose()
    await expect(client.hint(board, ['A'])).rejects.toThrow('Der Computer-Gegner wurde beendet')
    expect(fake.sent).toEqual([{ type: 'init', dictUrl: '/dict.txt.gz' }, expect.objectContaining({ type: 'bestMove' })])
  })

  it('lehnt ready ab, wenn der Worker abstürzt', async () => {
    const fake = fakeWorker()
    const client = createAiClient('/dict.txt.gz', () => fake.worker)
    const rejected = expect(client.ready).rejects.toThrow('Skript fehlt')
    fake.fail({ message: 'Skript fehlt' })
    await rejected
  })
})
