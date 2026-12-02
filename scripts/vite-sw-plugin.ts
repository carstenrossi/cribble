import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'
import { hashContent, precacheManifest, renderServiceWorker } from './precache.ts'

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await listFiles(full)))
    } else if (entry.isFile() && !entry.name.startsWith('.')) {
      files.push(full)
    }
  }
  return files
}

export function serviceWorkerPlugin(): Plugin {
  let outDir = ''
  return {
    name: 'cribble-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const hashed = []
      for (const file of await listFiles(outDir)) {
        const rel = path.relative(outDir, file).split(path.sep).join('/')
        if (rel === 'sw.js') continue
        hashed.push({ path: rel, hash: hashContent(await readFile(file)) })
      }
      const manifest = precacheManifest(hashed)
      await writeFile(path.join(outDir, 'sw.js'), renderServiceWorker(manifest.cacheName, manifest.urls), 'utf8')
    },
  }
}
