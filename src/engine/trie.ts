import { ALPHABET, type Trie, type WordLevel } from './types.ts'

/**
 * Die geladene Wortdatei (public/dict.txt.gz) verbindet die Wortliste von
 * enz/german-wordlist (CC0 1.0) mit Häufigkeitsklassen, abgeleitet aus
 * hermitdave/FrequencyWords (CC BY-SA 4.0). Die Datei steht deshalb unter
 * CC BY-SA 4.0. Siehe NOTICE.md und scripts/build-dictionary.mjs.
 *
 * Buchstabenbaum in Typed Arrays, ein Eintrag je Knoten.
 * letters: Bits 0–4 sind der Index in ALPHABET (29 Buchstaben, 5 Bit),
 * Bits 5–6 die Häufigkeitsklasse (0x20 und 0x40), Bit 7 das Wortende (0x80).
 * Die Kinder eines Knotens bilden eine nach Buchstabe sortierte Liste über
 * firstChild und nextSibling. -1 heißt „kein Knoten“.
 */
const WORD_END = 0x80
const LEVEL_SHIFT = 5
const LEVEL_MASK = 0x60
const LETTER_MASK = 0x1f

const LETTER_INDEX = new Int8Array(256).fill(-1)
for (let i = 0; i < ALPHABET.length; i++) {
  LETTER_INDEX[ALPHABET.charCodeAt(i)] = i
}

export function parseWordList(text: string): string[] {
  const words: string[] = []
  const length = text.length
  let start = 0
  for (let i = 0; i <= length; i++) {
    if (i !== length && text.charCodeAt(i) !== 10) continue
    let end = i
    if (end > start && text.charCodeAt(end - 1) === 13) end--
    if (end > start) words.push(text.slice(start, end))
    start = i + 1
  }
  return words
}

export function buildTrie(words: Iterable<string>): Trie {
  let capacity = 1024
  let nodeCount = 1
  let letters = new Uint8Array(capacity)
  let firstChild = new Int32Array(capacity)
  let nextSibling = new Int32Array(capacity)
  firstChild.fill(-1)
  nextSibling.fill(-1)
  let wordCount = 0

  const grow = (): void => {
    const next = capacity * 2
    const nextLetters = new Uint8Array(next)
    const nextFirst = new Int32Array(next)
    const nextSiblingList = new Int32Array(next)
    nextLetters.set(letters)
    nextFirst.set(firstChild)
    nextSiblingList.set(nextSibling)
    nextFirst.fill(-1, nodeCount)
    nextSiblingList.fill(-1, nodeCount)
    letters = nextLetters
    firstChild = nextFirst
    nextSibling = nextSiblingList
    capacity = next
  }

  const allocate = (letterIndex: number, sibling: number): number => {
    if (nodeCount === capacity) grow()
    const id = nodeCount++
    letters[id] = letterIndex
    firstChild[id] = -1
    nextSibling[id] = sibling
    return id
  }

  const ensureChild = (parent: number, letterIndex: number): number => {
    let prev = -1
    let current = firstChild[parent]
    while (current !== -1) {
      const currentIndex = letters[current] & LETTER_MASK
      if (currentIndex === letterIndex) return current
      if (currentIndex > letterIndex) break
      prev = current
      current = nextSibling[current]
    }
    const created = allocate(letterIndex, current)
    if (prev === -1) firstChild[parent] = created
    else nextSibling[prev] = created
    return created
  }

  for (const entry of words) {
    const entryLength = entry.length
    if (entryLength === 0) continue
    const lastCode = entry.charCodeAt(entryLength - 1)
    const hasLevel = lastCode === 48 || lastCode === 49 || lastCode === 50
    const length = hasLevel ? entryLength - 1 : entryLength
    const wordLevel = hasLevel ? lastCode - 48 : 0
    if (length === 0) continue
    let node = 0
    let rejected = false
    for (let i = 0; i < length; i++) {
      const code = entry.charCodeAt(i)
      const letterIndex = code < 256 ? LETTER_INDEX[code] : -1
      if (letterIndex < 0) {
        rejected = true
        break
      }
      node = ensureChild(node, letterIndex)
    }
    if (rejected) continue
    const current = letters[node]
    if ((current & WORD_END) === 0) {
      letters[node] = current | WORD_END | (wordLevel << LEVEL_SHIFT)
      wordCount++
    } else if (wordLevel < (current & LEVEL_MASK) >> LEVEL_SHIFT) {
      letters[node] = (current & ~LEVEL_MASK) | (wordLevel << LEVEL_SHIFT)
    }
  }

  letters = letters.slice(0, nodeCount)
  firstChild = firstChild.slice(0, nodeCount)
  nextSibling = nextSibling.slice(0, nodeCount)

  const childByIndex = (node: number, letterIndex: number): number => {
    let current = firstChild[node]
    while (current !== -1) {
      const currentIndex = letters[current] & LETTER_MASK
      if (currentIndex === letterIndex) return current
      if (currentIndex > letterIndex) return -1
      current = nextSibling[current]
    }
    return -1
  }

  const isWord = (node: number): boolean =>
    node >= 0 && node < nodeCount && (letters[node] & WORD_END) !== 0

  const child = (node: number, letter: string): number => {
    if (node < 0 || node >= nodeCount || letter.length !== 1) return -1
    const code = letter.charCodeAt(0)
    if (code > 255) return -1
    const letterIndex = LETTER_INDEX[code]
    if (letterIndex < 0) return -1
    return childByIndex(node, letterIndex)
  }

  const has = (word: string): boolean => {
    if (word.length === 0) return false
    let node = 0
    for (let i = 0; i < word.length; i++) {
      const code = word.charCodeAt(i)
      const letterIndex = code < 256 ? LETTER_INDEX[code] : -1
      if (letterIndex < 0) return false
      node = childByIndex(node, letterIndex)
      if (node < 0) return false
    }
    return isWord(node)
  }

  const level = (node: number): WordLevel => {
    if (node < 0 || node >= nodeCount) return 0
    const value = (letters[node] & LEVEL_MASK) >> LEVEL_SHIFT
    if (value === 1) return 1
    if (value === 2) return 2
    return 0
  }

  const levelOf = (word: string): WordLevel | -1 => {
    if (word.length === 0) return -1
    let node = 0
    for (let i = 0; i < word.length; i++) {
      const code = word.charCodeAt(i)
      const letterIndex = code < 256 ? LETTER_INDEX[code] : -1
      if (letterIndex < 0) return -1
      node = childByIndex(node, letterIndex)
      if (node < 0) return -1
    }
    return isWord(node) ? level(node) : -1
  }

  return { root: 0, wordCount, has, child, isWord, level, levelOf }
}

export async function loadDictionary(url: string): Promise<Trie> {
  const response = await globalThis.fetch(url)
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error(`Wortliste konnte nicht geladen werden (HTTP ${response.status})`)
  }
  const bytes = new Uint8Array(await response.arrayBuffer())
  const text = await dictionaryText(bytes)
  return buildTrie(parseWordList(text))
}

async function dictionaryText(bytes: Uint8Array): Promise<string> {
  // 0x1f 0x8b ist der Gzip-Header. Manche Server liefern den Inhalt schon entpackt.
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    return new TextDecoder().decode(bytes)
  }
  const payload = new Uint8Array(bytes.byteLength)
  payload.set(bytes)
  const stream = new Blob([payload.buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
  const inflated = await new Response(stream).arrayBuffer()
  return new TextDecoder().decode(inflated)
}
