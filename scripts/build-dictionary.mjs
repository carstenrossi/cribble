// Erzeugt public/dict.txt.gz. Ablauf: docs/CONTRACT.md, Abschnitte „Wortliste (S1)“
// und „Wortschatz je Stärkestufe (S6)“.
//
// Quellen:
// - Wortliste: https://raw.githubusercontent.com/enz/german-wordlist/master/words
//   Lizenz: CC0-1.0
// - Häufigkeiten: https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/de/de_full.txt
//   Lizenz: CC-BY-SA 4.0, Daten aus OpenSubtitles 2018
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const COMMON_MIN = 100
const USUAL_MIN = 5

const SOURCE = 'https://raw.githubusercontent.com/enz/german-wordlist/master/words'
const FREQ_SOURCE =
  'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/de/de_full.txt'
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'

const root = fileURLToPath(new URL('..', import.meta.url))
const cachePath = join(root, '.cache', 'words.txt')
const freqCachePath = join(root, '.cache', 'de_full.txt')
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

if (!existsSync(freqCachePath)) {
  mkdirSync(dirname(freqCachePath), { recursive: true })
  const response = await fetch(FREQ_SOURCE)
  if (!response.ok) {
    throw new Error(`Häufigkeiten konnten nicht geladen werden (HTTP ${response.status})`)
  }
  const text = await response.text()
  const tmpPath = `${freqCachePath}.tmp`
  writeFileSync(tmpPath, text)
  renameSync(tmpPath, freqCachePath)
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

const freqRaw = readFileSync(freqCachePath, 'utf8')
const frequencies = new Map()
for (const line of freqRaw.split('\n')) {
  const trimmed = line.trim()
  if (trimmed.length === 0) continue
  const splitAt = trimmed.search(/\s/)
  if (splitAt <= 0) continue
  const count = Number(trimmed.slice(splitAt).trim().split(/\s+/)[0])
  if (!Number.isFinite(count)) continue
  const counted = trimmed.slice(0, splitAt).replaceAll('ß', 'ss').toLocaleUpperCase('de-DE')
  frequencies.set(counted, (frequencies.get(counted) ?? 0) + count)
}

const byLength = new Array(16).fill(0)
const byClass = [0, 0, 0]
const lines = []
for (const word of words) {
  byLength[word.length]++
  const count = frequencies.get(word) ?? 0
  const level = count >= COMMON_MIN ? 0 : count >= USUAL_MIN ? 1 : 2
  byClass[level]++
  lines.push(`${word}${level}`)
}

const gz = gzipSync(`${lines.join('\n')}\n`, { level: 9 })
mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, gz)

const parts = []
for (let length = 2; length <= 15; length++) parts.push(`${length}: ${byLength[length]}`)
console.log(`Wörter: ${words.length}`)
console.log(`Klasse 0: ${byClass[0]}`)
console.log(`Klasse 1: ${byClass[1]}`)
console.log(`Klasse 2: ${byClass[2]}`)
console.log(`Verteilung nach Wortlänge: ${parts.join(', ')}`)
console.log(`Dateigröße: ${statSync(outPath).size} Bytes`)
