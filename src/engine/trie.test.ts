/// <reference types="node" />
import { gzipSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { ALPHABET } from './types.ts'
import { buildTrie, loadDictionary, parseWordList } from './trie.ts'

const originalFetch = globalThis.fetch

function setFetch(next: typeof fetch): void {
  const target = globalThis as { fetch: typeof fetch }
  target.fetch = next
}

afterEach(() => {
  setFetch(originalFetch)
})

function wordAt(index: number): string {
  const base = ALPHABET.length
  let word = ''
  let step = 4
  while (step > 0) {
    word += ALPHABET[index % base]
    index = Math.floor(index / base)
    step--
  }
  return word
}

function wordsFromCounter(count: number): string[] {
  const words: string[] = []
  for (let i = 0; i < count; i++) words.push(wordAt(i))
  return words
}

describe('buildTrie', () => {
  it('findet vorhandene Wörter und lehnt fehlende ab', () => {
    const trie = buildTrie(['HAUS', 'BAUM'])
    expect(trie.has('HAUS')).toBe(true)
    expect(trie.has('BAUM')).toBe(true)
    expect(trie.has('AUTO')).toBe(false)
    expect(trie.has('XQZ')).toBe(false)
    expect(trie.has('')).toBe(false)
  })

  it('behandelt ein Präfix nicht als Wort', () => {
    const trie = buildTrie(['HAUS', 'HAUT'])
    expect(trie.has('HAUS')).toBe(true)
    expect(trie.has('HAUT')).toBe(true)
    expect(trie.has('HAU')).toBe(false)
    expect(trie.has('HA')).toBe(false)
    expect(trie.has('H')).toBe(false)
    expect(trie.has('HAUSEN')).toBe(false)
  })

  it('nimmt Umlaute auf', () => {
    const trie = buildTrie(['ÄPFEL', 'ÖL', 'ÜBER'])
    expect(trie.has('ÄPFEL')).toBe(true)
    expect(trie.has('ÖL')).toBe(true)
    expect(trie.has('ÜBER')).toBe(true)
    expect(trie.has('APFEL')).toBe(false)
    expect(trie.has('äpfel')).toBe(false)
    expect(trie.wordCount).toBe(3)
  })

  it('ignoriert Dubletten und leere Zeichenketten', () => {
    const trie = buildTrie(['HAUS', '', 'HAUS', 'ER', '', 'ER', 'ERDE'])
    expect(trie.wordCount).toBe(3)
    expect(trie.has('HAUS')).toBe(true)
    expect(trie.has('ER')).toBe(true)
    expect(trie.has('ERDE')).toBe(true)
    expect(trie.has('')).toBe(false)
    expect(buildTrie(['', '']).wordCount).toBe(0)
    expect(buildTrie([]).has('A')).toBe(false)
  })

  it('zählt jedes Wort genau einmal', () => {
    const trie = buildTrie(['ER', 'ERDE', 'ER', 'ES'])
    expect(trie.wordCount).toBe(3)
    expect(trie.has('ER')).toBe(true)
    expect(trie.has('E')).toBe(false)
  })

  it('lässt sich über root, child und isWord traversieren', () => {
    const trie = buildTrie(['ER', 'ES', 'AST'])
    expect(trie.root).toBe(0)
    expect(trie.isWord(trie.root)).toBe(false)
    expect(trie.isWord(-1)).toBe(false)

    const e = trie.child(trie.root, 'E')
    const a = trie.child(trie.root, 'A')
    expect(e).not.toBe(-1)
    expect(a).not.toBe(-1)
    expect(e).not.toBe(a)
    expect(trie.isWord(e)).toBe(false)
    expect(trie.child(trie.root, 'Z')).toBe(-1)
    expect(trie.child(trie.root, '?')).toBe(-1)
    expect(trie.child(trie.root, '')).toBe(-1)
    expect(trie.child(-1, 'E')).toBe(-1)

    const r = trie.child(e, 'R')
    const s = trie.child(e, 'S')
    expect(trie.isWord(r)).toBe(true)
    expect(trie.isWord(s)).toBe(true)
    expect(trie.child(e, 'X')).toBe(-1)
    expect(trie.child(e, 'ä')).toBe(-1)

    const st = trie.child(a, 'S')
    expect(trie.isWord(st)).toBe(false)
    expect(trie.isWord(trie.child(st, 'T'))).toBe(true)
    expect(trie.wordCount).toBe(3)
  })

  it('akzeptiert unsortierte Eingabe', () => {
    const words = ['ZEBRA', 'APFEL', 'HAUS', 'QUARK', 'ÖL', 'ÜBER', 'ÄRZTE']
    const trie = buildTrie(words)
    expect(trie.wordCount).toBe(words.length)
    for (const word of words) expect(trie.has(word)).toBe(true)
    expect(trie.has('HAU')).toBe(false)
    expect(trie.child(trie.root, 'A')).not.toBe(-1)
    expect(trie.child(trie.root, 'Z')).not.toBe(-1)
    expect(trie.child(trie.root, 'Ö')).not.toBe(-1)
    expect(trie.child(trie.root, 'Ä')).not.toBe(-1)
  })

  function endNode(trie: ReturnType<typeof buildTrie>, word: string): number {
    let node = trie.root
    for (const letter of word) node = trie.child(node, letter)
    return node
  }

  it('liest Klassenziffern und rechnet sie nicht zum Wort', () => {
    const trie = buildTrie(parseWordList('HAUS0\nFESE2\nÄPFEL1\nÖL2\nÜBER0\n'))
    expect(trie.has('HAUS')).toBe(true)
    expect(trie.has('HAUS0')).toBe(false)
    expect(trie.has('FESE')).toBe(true)
    expect(trie.has('ÄPFEL')).toBe(true)
    expect(trie.has('ÖL')).toBe(true)
    expect(trie.has('ÖL2')).toBe(false)
    expect(trie.has('ÜBER')).toBe(true)
    expect(trie.wordCount).toBe(5)
    expect(trie.levelOf('HAUS')).toBe(0)
    expect(trie.levelOf('FESE')).toBe(2)
    expect(trie.levelOf('ÄPFEL')).toBe(1)
    expect(trie.levelOf('ÖL')).toBe(2)
    expect(trie.levelOf('ÜBER')).toBe(0)
    expect(trie.level(endNode(trie, 'HAUS'))).toBe(0)
    expect(trie.level(endNode(trie, 'FESE'))).toBe(2)
    expect(trie.level(endNode(trie, 'ÄPFEL'))).toBe(1)
    expect(trie.level(endNode(trie, 'ÖL'))).toBe(2)
    expect(trie.levelOf('NEIN')).toBe(-1)
    expect(trie.levelOf('HAU')).toBe(-1)
    expect(trie.levelOf('')).toBe(-1)
    expect(trie.levelOf('HAUS0')).toBe(-1)

    const plain = buildTrie(['HAUS', 'ÖL', 'ÜBER'])
    expect(plain.wordCount).toBe(3)
    expect(plain.levelOf('HAUS')).toBe(0)
    expect(plain.levelOf('ÖL')).toBe(0)
    expect(plain.level(endNode(plain, 'ÜBER'))).toBe(0)
    expect(plain.has('HAUS0')).toBe(false)
  })

  it('behält bei Dubletten die niedrigste Klasse', () => {
    const trie = buildTrie(['FESE2', 'FESE0', 'FESE1', 'HAUS2', 'HAUS', 'MANEN2', 'MANEN1', 'ER2', 'ERDE0'])
    expect(trie.wordCount).toBe(5)
    expect(trie.levelOf('FESE')).toBe(0)
    expect(trie.levelOf('HAUS')).toBe(0)
    expect(trie.levelOf('MANEN')).toBe(1)
    expect(trie.level(endNode(trie, 'MANEN'))).toBe(1)
    expect(trie.levelOf('ER')).toBe(2)
    expect(trie.levelOf('ERDE')).toBe(0)
    expect(trie.level(endNode(trie, 'ER'))).toBe(2)
    expect(trie.level(endNode(trie, 'ERDE'))).toBe(0)
  })

  it('findet 50000 generierte Wörter wieder', () => {
    const words = wordsFromCounter(50_000)
    const trie = buildTrie(words)
    expect(trie.wordCount).toBe(50_000)
    const missing = words.find((word) => !trie.has(word))
    expect(missing).toBeUndefined()
    expect(trie.has('XQZ')).toBe(false)
  })
})

describe('parseWordList', () => {
  it('teilt an Zeilenumbrüchen und verwirft Leerzeilen', () => {
    expect(parseWordList('HAUS\r\n\r\nBAUM\nER')).toEqual(['HAUS', 'BAUM', 'ER'])
    expect(parseWordList('')).toEqual([])
    expect(parseWordList('\n\n')).toEqual([])
  })
})

describe('loadDictionary', () => {
  it('entpackt Gzip anhand der Magic-Bytes', async () => {
    const gz = gzipSync('ÄPFEL\nÖL\nÜBER\n')
    expect(gz[0]).toBe(0x1f)
    expect(gz[1]).toBe(0x8b)
    setFetch(async () => new Response(new Uint8Array(gz)))
    const trie = await loadDictionary('/dict.txt.gz')
    expect(trie.has('ÄPFEL')).toBe(true)
    expect(trie.has('ÖL')).toBe(true)
    expect(trie.has('ÜBER')).toBe(true)
    expect(trie.wordCount).toBe(3)
    expect(trie.has('HAUS')).toBe(false)
  })

  it('liest Klartext, wenn kein Gzip-Header vorliegt', async () => {
    setFetch(async () => new Response('HAUS\r\n\r\nQUARK\n'))
    const trie = await loadDictionary('/dict.txt')
    expect(trie.has('HAUS')).toBe(true)
    expect(trie.has('QUARK')).toBe(true)
    expect(trie.wordCount).toBe(2)
    expect(trie.has('ER')).toBe(false)
  })

  it('wirft bei einem HTTP-Fehler eine Error mit Status', async () => {
    setFetch(async () => new Response('nein', { status: 503 }))
    await expect(loadDictionary('/dict.txt.gz')).rejects.toThrow(/HTTP 503/)
  })
})
