type UpdateListener = (waiting: ServiceWorker | null) => void

let waitingWorker: ServiceWorker | null = null
const listeners = new Set<UpdateListener>()

function notify(): void {
  for (const listener of listeners) listener(waitingWorker)
}

export function onUpdateReady(listener: UpdateListener): () => void {
  listeners.add(listener)
  listener(waitingWorker)
  return () => {
    listeners.delete(listener)
  }
}

export function getWaitingWorker(): ServiceWorker | null {
  return waitingWorker
}

function watch(worker: ServiceWorker | null): void {
  if (worker === null) return
  const report = (): void => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller !== null) {
      waitingWorker = worker
      notify()
    }
  }
  report()
  worker.addEventListener('statechange', report)
}

function register(): void {
  void navigator.serviceWorker.register('./sw.js').then(
    (registration) => {
      watch(registration.waiting)
      watch(registration.installing)
      registration.addEventListener('updatefound', () => {
        watch(registration.installing)
      })
    },
    () => undefined,
  )
}

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return
  if (!('serviceWorker' in navigator)) return
  if (document.readyState === 'complete') {
    register()
    return
  }
  window.addEventListener('load', register, { once: true })
}
