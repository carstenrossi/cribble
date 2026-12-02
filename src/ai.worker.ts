import { handleRequest } from './engine/ai.ts'
import { loadDictionary } from './engine/trie.ts'
import type { Trie, WorkerRequest, WorkerResponse } from './engine/types.ts'

/**
 * lib enthält DOM, nicht WebWorker. self ist dort Window; der Worker braucht
 * nur Nachricht empfangen und senden.
 */
interface WorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void
  postMessage(message: WorkerResponse): void
}

type MoveRequest = Exclude<WorkerRequest, { type: 'init' }>
type Phase = 'idle' | 'loading' | 'ready' | 'failed'

const scope = self as unknown as WorkerScope

let phase: Phase = 'idle'
let trie: Trie | null = null
let failure = 'Die Wortliste konnte nicht geladen werden'
const queue: MoveRequest[] = []

function post(response: WorkerResponse): void {
  scope.postMessage(response)
}

async function load(dictUrl: string): Promise<void> {
  if (phase !== 'idle') return
  phase = 'loading'
  try {
    const loaded = await loadDictionary(dictUrl)
    trie = loaded
    phase = 'ready'
    post({ type: 'ready', wordCount: loaded.wordCount })
    const waiting = queue.splice(0, queue.length)
    for (const request of waiting) post(handleRequest(request, loaded))
  } catch (error) {
    phase = 'failed'
    failure = error instanceof Error ? error.message : failure
    post({ type: 'error', message: failure })
    const waiting = queue.splice(0, queue.length)
    for (const request of waiting) post({ type: 'error', id: request.id, message: failure })
  }
}

function answer(request: MoveRequest): void {
  if (phase === 'ready' && trie !== null) {
    post(handleRequest(request, trie))
    return
  }
  if (phase === 'failed') {
    post({ type: 'error', id: request.id, message: failure })
    return
  }
  queue.push(request)
}

scope.addEventListener('message', (event) => {
  const data: unknown = event.data
  try {
    if (!isRequest(data)) {
      post({ type: 'error', message: 'Unbekannte Anfrage' })
      return
    }
    if (data.type === 'init') {
      void load(data.dictUrl)
      return
    }
    answer(data)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannte Anfrage'
    if (isRequest(data) && data.type !== 'init') {
      post({ type: 'error', id: data.id, message })
      return
    }
    post({ type: 'error', message })
  }
})

function isRequest(data: unknown): data is WorkerRequest {
  if (typeof data !== 'object' || data === null || !('type' in data)) return false
  if (data.type === 'init') return 'dictUrl' in data && typeof data.dictUrl === 'string'
  if (data.type === 'bestMove' || data.type === 'hint') return 'id' in data && typeof data.id === 'number'
  return false
}
