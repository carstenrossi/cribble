import { createHash } from 'node:crypto'

export interface PrecacheFile {
  path: string
  hash: string
}

export function hashContent(content: Buffer | string): string {
  return createHash('sha256').update(content).digest('hex')
}

export function precacheManifest(files: readonly PrecacheFile[]): { cacheName: string; urls: string[] } {
  const ordered = files
    .map((file) => ({
      path: file.path.replace(/^\.\//, '').replace(/^\/+/, ''),
      hash: file.hash,
    }))
    .sort((a, b) => a.path.localeCompare(b.path))
  const urls = ordered.map((file) => `./${file.path}`)
  const fingerprint = createHash('sha256')
    .update(ordered.map((file) => `${file.path}\n${file.hash}`).join('\n'))
    .digest('hex')
    .slice(0, 16)
  return { cacheName: `cribble-${fingerprint}`, urls }
}

export function renderServiceWorker(cacheName: string, urls: readonly string[]): string {
  return `/* Cribble: beim Build erzeugt. */
const CACHE = ${JSON.stringify(cacheName)}
const PRECACHE = ${JSON.stringify(urls)}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const scope = self.registration.scope
    await Promise.all(PRECACHE.map(async (item) => {
      const url = new URL(item, scope).href
      const response = await fetch(url)
      if (!response.ok) throw new Error(url)
      const headers = new Headers(response.headers)
      // fetch entpackt Content-Encoding, lässt den Header aber stehen.
      // Ohne Entfernen dekodiert der Browser den Klartext beim Ausliefern erneut.
      headers.delete('content-encoding')
      headers.delete('content-length')
      headers.delete('vary')
      await cache.put(url, new Response(await response.arrayBuffer(), {
        status: response.status,
        statusText: response.statusText,
        headers,
      }))
    }))
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  const data = event.data
  if (data && data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(cachedIndex(request))
    return
  }
  event.respondWith(cacheFirst(request))
})

async function cachedIndex(request) {
  const cache = await caches.open(CACHE)
  const indexUrl = new URL('./index.html', self.registration.scope).href
  const cached = await cache.match(indexUrl)
  if (cached) return cached
  return fetch(request)
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(request)
  if (cached) return cached
  return fetch(request)
}
`
}
