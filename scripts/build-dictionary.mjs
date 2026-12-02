// Erzeugt public/dict.txt.gz. Ablauf: docs/CONTRACT.md, Abschnitt „Wortliste (S1)“.
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const SOURCE = 'https://raw.githubusercontent.com/enz/german-wordlist/master/words'
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'

const root = fileURLToPath(new URL('..', import.meta.url))
const cachePath = join(root, '.cache', 'words.txt')
const outPath = join(root, 'public', 'dict.txt.gz')

const letterOk = new Uint8Array(256)
for (const char of ALPHABET) letterOk[char.charCodeAt(0)] = 1

function inAlphabet(word) {
  for (let i = 0; i < word.length; i++) {
    const code = word.charCodeAt(i)
    if (code > 255 || letterOk[code] === 0) return false
  }
  return true
}

if (!existsSync(cachePath)) {
  mkdirSync(dirname(cachePath), { recursive: true })
  const response = await fetch(SOURCE)
  if (!response.ok) {
    throw new Error(`Wortliste konnte nicht geladen werden (HTTP ${response.status})`)
  }
  const text = await response.text()
  const tmpPath = `${cachePath}.tmp`
  writeFileSync(tmpPath, text)
  renameSync(tmpPath, cachePath)
}

const raw = readFileSync(cachePath, 'utf8')
const unique = new Set()
for (const line of raw.split('\n')) {
  // trim entfernt auch ein vorangestelltes BOM; ß wird vor dem Großschreiben zu ss.
  const word = line.trim().replaceAll('ß', 'ss').toLocaleUpperCase('de-DE')
  if (word.length < 2 || word.length > 15) continue
  if (!inAlphabet(word)) continue
  unique.add(word)
}

// Alle Zeichen liegen im BMP, daher ist die UTF-16-Sortierung die Codepoint-Reihenfolge.
const words = [...unique].sort()
if (words.length === 0) {
  throw new Error('Wortliste ist leer. Liegt in .cache/words.txt eine gültige Quelle?')
}

const byLength = new Array(16).fill(0)
for (const word of words) byLength[word.length]++

const gz = gzipSync(`${words.join('\n')}\n`, { level: 9 })
mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, gz)

const parts = []
for (let length = 2; length <= 15; length++) parts.push(`${length}: ${byLength[length]}`)
console.log(`Wörter: ${words.length}`)
console.log(`Verteilung nach Wortlänge: ${parts.join(', ')}`)
console.log(`Dateigröße: ${statSync(outPath).size} Bytes`)
