import { describe, expect, it } from 'vitest'
import { hashContent, precacheManifest, renderServiceWorker } from './precache.ts'

describe('precacheManifest', () => {
  const files = [
    { path: 'index.html', hash: 'aaa' },
    { path: 'assets/app.js', hash: 'bbb' },
    { path: 'dict.txt.gz', hash: 'ccc' },
  ]

  it('baut relative URLs und einen Hash über die Datei-Hashes', () => {
    const first = precacheManifest(files)
    expect(first.urls).toEqual(['./assets/app.js', './dict.txt.gz', './index.html'])
    expect(first.cacheName).toMatch(/^cribble-[a-f0-9]{16}$/)

    const changed = precacheManifest([
      { path: 'index.html', hash: 'aaa' },
      { path: 'assets/app.js', hash: 'bbb' },
      { path: 'dict.txt.gz', hash: hashContent('anderer-inhalt') },
    ])
    expect(changed.cacheName).not.toBe(first.cacheName)

    const reordered = precacheManifest([
      { path: './dict.txt.gz', hash: 'ccc' },
      { path: '/index.html', hash: 'aaa' },
      { path: 'assets/app.js', hash: 'bbb' },
    ])
    expect(reordered).toEqual(first)
  })
})

describe('renderServiceWorker', () => {
  it('nimmt die Precache-Liste auf und wartet mit skipWaiting auf die Nachricht', () => {
    const source = renderServiceWorker('cribble-abc', [
      './index.html',
      './dict.txt.gz',
      './assets/ai.worker-test.js',
    ])
    expect(source).toContain('cribble-abc')
    expect(source).toContain('./index.html')
    expect(source).toContain('./dict.txt.gz')
    expect(source).toContain('./assets/ai.worker-test.js')
    expect(source).toContain("headers.delete('content-encoding')")
    expect(source).toContain("headers.delete('content-length')")
    expect(source).toContain("request.method !== 'GET'")
    expect(source).toContain('url.origin !== self.location.origin')
    expect(source).toContain('clients.claim()')
    expect(source).toContain("data.type === 'SKIP_WAITING'")
    expect(source.match(/self\.skipWaiting\(\)/g)).toEqual(['self.skipWaiting()'])
  })
})
