import type {
  Board,
  ComputerAction,
  Difficulty,
  GeneratedMove,
  ScytheTarget,
  Tile,
  WorkerRequest,
  WorkerResponse,
} from './engine/types.ts'

/**
 * Schmale Hülle um den echten Worker, damit Tests einen Fake einsetzen können.
 * Der DOM-Worker ist strukturell nicht deckungsgleich (postMessage, onmessage).
 */
export interface WorkerLike {
  postMessage(message: WorkerRequest): void
  terminate(): void
  onmessage: ((event: { data: WorkerResponse }) => void) | null
  onerror: ((event: unknown) => void) | null
}

export interface AiClient {
  ready: Promise<void>
  bestMove(
    board: Board,
    rack: Tile[],
    bagSize: number,
    difficulty: Difficulty,
    scytheTargets?: ScytheTarget[],
  ): Promise<ComputerAction>
  hint(board: Board, rack: Tile[]): Promise<GeneratedMove | null>
  dispose(): void
}

interface Pending {
  resolve: (value: ComputerAction | GeneratedMove | null) => void
  reject: (error: Error) => void
}

export function createAiClient(dictUrl: string, createWorker?: () => WorkerLike): AiClient {
  const worker = (createWorker ?? defaultWorker)()
  const pending = new Map<number, Pending>()
  let nextId = 1
  let disposed = false

  let settleReady: (value: void) => void = () => {}
  let rejectReady: (error: Error) => void = () => {}
  const ready = new Promise<void>((resolve, reject) => {
    settleReady = resolve
    rejectReady = reject
  })
  // Ablehnung bleibt für Aufrufer sichtbar, gilt aber als behandelt.
  void ready.catch(() => undefined)

  const rejectPending = (error: Error): void => {
    for (const entry of pending.values()) entry.reject(error)
    pending.clear()
  }

  const finish = (id: number, value: ComputerAction | GeneratedMove | null): void => {
    const entry = pending.get(id)
    if (entry === undefined) return
    pending.delete(id)
    entry.resolve(value)
  }

  worker.onmessage = (event) => {
    if (disposed) return
    const message = event.data
    if (message.type === 'ready') {
      settleReady()
      return
    }
    if (message.type === 'error') {
      const error = new Error(message.message)
      if (message.id === undefined) {
        rejectReady(error)
        rejectPending(error)
        return
      }
      const entry = pending.get(message.id)
      if (entry === undefined) return
      pending.delete(message.id)
      entry.reject(error)
      return
    }
    if (message.type === 'bestMove') {
      finish(message.id, message.action)
      return
    }
    finish(message.id, message.move)
  }

  worker.onerror = (event) => {
    if (disposed) return
    const error = new Error(crashMessage(event))
    rejectReady(error)
    rejectPending(error)
  }

  // Der Worker würde eine relative Adresse gegen sein eigenes Script auflösen,
  // nicht gegen die Seite. Deshalb bekommt er die Adresse absolut.
  const absoluteDictUrl =
    typeof location === 'undefined' ? dictUrl : new URL(dictUrl, location.href).href
  worker.postMessage({ type: 'init', dictUrl: absoluteDictUrl })

  const enqueue = <T extends ComputerAction | GeneratedMove | null>(
    message: WorkerRequest & { id: number },
  ): Promise<T> => {
    if (disposed) return Promise.reject(new Error(CLOSED))
    return new Promise<T>((resolve, reject) => {
      pending.set(message.id, {
        resolve: (value) => resolve(value as T),
        reject,
      })
      worker.postMessage(message)
    })
  }

  return {
    ready,
    bestMove(board, rack, bagSize, difficulty, scytheTargets) {
      const id = nextId++
      return enqueue<ComputerAction>({
        type: 'bestMove',
        id,
        board,
        rack,
        bagSize,
        difficulty,
        ...(scytheTargets && scytheTargets.length > 0 ? { scytheTargets } : {}),
      })
    },
    hint(board, rack) {
      const id = nextId++
      return enqueue<GeneratedMove | null>({ type: 'hint', id, board, rack })
    },
    dispose() {
      if (disposed) return
      disposed = true
      worker.onmessage = null
      worker.onerror = null
      worker.terminate()
      const error = new Error(CLOSED)
      rejectReady(error)
      rejectPending(error)
    },
  }
}

const CLOSED = 'Der Computer-Gegner wurde beendet'

function crashMessage(event: unknown): string {
  if (
    typeof event === 'object' &&
    event !== null &&
    'message' in event &&
    typeof event.message === 'string' &&
    event.message !== ''
  ) {
    return event.message
  }
  return 'Der Computer-Gegner ist abgestürzt'
}

function defaultWorker(): WorkerLike {
  return new Worker(new URL('./ai.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike
}
