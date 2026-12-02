import { isBoardEmpty } from './board.ts'
import { scoreMove } from './score.ts'
import { ALPHABET, BLANK, BOARD_SIZE, CENTER } from './types.ts'
import type {
  Board,
  Direction,
  GeneratedMove,
  PlacedTile,
  Placement,
  Tile,
  Trie,
  WordLevel,
} from './types.ts'
import { validateMove } from './validate.ts'

const N = BOARD_SIZE
const LETTERS = ALPHABET.length
const ALL_LETTERS = (1 << LETTERS) - 1

interface StackTile {
  letter: string
  blank: boolean
  isNew: boolean
}

/**
 * Quelle des Verfahrens: A. W. Appel, G. J. Jacobson, „The World's Fastest
 * Scrabble Program“, Communications of the ACM 31(5), 1988, S. 572–578.
 * Eigene Umsetzung, kein fremder Code. Siehe NOTICE.md.
 *
 * Alle legalen Züge nach Appel/Jacobson: je Zeile Ankerfelder suchen, links davon
 * einen Wortanfang aus der Bank aufbauen, nach rechts über den Trie verlängern.
 * Kreuzprüfungen schränken je leerem Feld die Buchstaben ein, die mit den Steinen
 * darüber und darunter ein Wort ergeben. Senkrechte Züge laufen über das
 * gespiegelte Brett.
 */
export function generateMoves(
  board: Board,
  rack: readonly Tile[],
  trie: Trie,
  options?: { maxLevel?: WordLevel },
): GeneratedMove[] {
  const maxLevel = options?.maxLevel ?? 2
  const counts = new Array<number>(LETTERS).fill(0)
  let blanks = 0
  for (const tile of rack) {
    if (tile === BLANK) {
      blanks++
      continue
    }
    const index = ALPHABET.indexOf(tile)
    if (index >= 0) counts[index]++
  }

  const results: GeneratedMove[] = []
  /** Ein einzelner Stein kann in beiden Richtungen gefunden werden. */
  const singles = new Set<string>()
  const boardEmpty = isBoardEmpty(board)

  const emit = (placements: Placement[]): void => {
    if (placements.length === 1) {
      const only = placements[0]
      const key = `${only.row},${only.col},${only.letter},${only.blank ? 1 : 0}`
      if (singles.has(key)) return
      singles.add(key)
    }
    const move = { placements }
    const validation = validateMove(board, move, trie)
    if (!validation.ok) return
    if (maxLevel < 2) {
      for (const word of validation.words) {
        const wordLevel = trie.levelOf(word.text)
        if (wordLevel < 0 || wordLevel > maxLevel) return
      }
    }
    results.push({ move, words: validation.words, score: scoreMove(validation.words).total })
  }

  const directions: Direction[] = ['across', 'down']
  for (const direction of directions) {
    const across = direction === 'across'
    // grid[line * N + pos]: bei 'down' sind Zeile und Spalte vertauscht.
    const grid: (PlacedTile | null)[] = new Array(N * N)
    for (let line = 0; line < N; line++) {
      for (let pos = 0; pos < N; pos++) {
        grid[line * N + pos] = (across ? board[line * N + pos] : board[pos * N + line]) ?? null
      }
    }

    const cross = new Int32Array(N * N)
    const anchor = new Uint8Array(N * N)
    for (let line = 0; line < N; line++) {
      for (let pos = 0; pos < N; pos++) {
        const index = line * N + pos
        if (grid[index] !== null) continue
        const above = line > 0 && grid[index - N] !== null
        const below = line < N - 1 && grid[index + N] !== null
        const before = pos > 0 && grid[index - 1] !== null
        const after = pos < N - 1 && grid[index + 1] !== null
        if (above || below || before || after) anchor[index] = 1
        cross[index] = above || below ? crossMask(grid, trie, line, pos) : ALL_LETTERS
      }
    }
    if (boardEmpty) anchor[CENTER * N + CENTER] = 1

    for (let line = 0; line < N; line++) {
      const stack: StackTile[] = []

      const record = (endPos: number, node: number): void => {
        if (trie.level(node) > maxLevel) return
        const start = endPos - stack.length
        const placements: Placement[] = []
        for (let offset = 0; offset < stack.length; offset++) {
          const tile = stack[offset]
          if (!tile.isNew) continue
          const pos = start + offset
          placements.push({
            row: across ? line : pos,
            col: across ? pos : line,
            letter: tile.letter,
            blank: tile.blank,
          })
        }
        emit(placements)
      }

      const extendRight = (node: number, pos: number, anchorPos: number): void => {
        const cell = pos < N ? grid[line * N + pos] : null
        if (pos < N && cell !== null) {
          const next = trie.child(node, cell.letter)
          if (next < 0) return
          stack.push({ letter: cell.letter, blank: cell.blank, isNew: false })
          extendRight(next, pos + 1, anchorPos)
          stack.pop()
          return
        }
        // Hier ist das Feld leer oder der Rand erreicht: Das Wort darf enden.
        if (pos > anchorPos && trie.isWord(node)) record(pos, node)
        if (pos === N) return
        const mask = cross[line * N + pos]
        if (mask === 0) return
        for (let i = 0; i < LETTERS; i++) {
          if ((mask & (1 << i)) === 0) continue
          if (counts[i] === 0 && blanks === 0) continue
          const letter = ALPHABET[i]
          const next = trie.child(node, letter)
          if (next < 0) continue
          if (counts[i] > 0) {
            counts[i]--
            stack.push({ letter, blank: false, isNew: true })
            extendRight(next, pos + 1, anchorPos)
            stack.pop()
            counts[i]++
          }
          if (blanks > 0) {
            blanks--
            stack.push({ letter, blank: true, isNew: true })
            extendRight(next, pos + 1, anchorPos)
            stack.pop()
            blanks++
          }
        }
      }

      const leftPart = (node: number, limit: number, anchorPos: number): void => {
        extendRight(node, anchorPos, anchorPos)
        if (limit === 0) return
        for (let i = 0; i < LETTERS; i++) {
          if (counts[i] === 0 && blanks === 0) continue
          const letter = ALPHABET[i]
          const next = trie.child(node, letter)
          if (next < 0) continue
          if (counts[i] > 0) {
            counts[i]--
            stack.push({ letter, blank: false, isNew: true })
            leftPart(next, limit - 1, anchorPos)
            stack.pop()
            counts[i]++
          }
          if (blanks > 0) {
            blanks--
            stack.push({ letter, blank: true, isNew: true })
            leftPart(next, limit - 1, anchorPos)
            stack.pop()
            blanks++
          }
        }
      }

      for (let pos = 0; pos < N; pos++) {
        if (anchor[line * N + pos] === 0) continue
        if (pos > 0 && grid[line * N + pos - 1] !== null) {
          // Links liegen schon Steine: Sie bilden den Wortanfang.
          let start = pos - 1
          while (start > 0 && grid[line * N + start - 1] !== null) start--
          let node = trie.root
          for (let p = start; p < pos && node >= 0; p++) {
            const tile = grid[line * N + p] as PlacedTile
            node = trie.child(node, tile.letter)
            stack.push({ letter: tile.letter, blank: tile.blank, isNew: false })
          }
          if (node >= 0) extendRight(node, pos, pos)
          stack.length = 0
        } else {
          // Freie Felder links, bis zum nächsten Anker oder Rand.
          let limit = 0
          let p = pos - 1
          while (p >= 0 && grid[line * N + p] === null && anchor[line * N + p] === 0) {
            limit++
            p--
          }
          leftPart(trie.root, limit, pos)
        }
      }
    }
  }

  return results
}

/** Bitmaske der Buchstaben, die mit den Steinen über und unter dem Feld ein Wort bilden. */
function crossMask(grid: (PlacedTile | null)[], trie: Trie, line: number, pos: number): number {
  let start = line
  while (start > 0 && grid[(start - 1) * N + pos] !== null) start--
  let node = trie.root
  for (let l = start; l < line; l++) {
    node = trie.child(node, (grid[l * N + pos] as PlacedTile).letter)
    if (node < 0) return 0
  }
  let mask = 0
  for (let i = 0; i < LETTERS; i++) {
    let next = trie.child(node, ALPHABET[i])
    let l = line + 1
    while (next >= 0 && l < N && grid[l * N + pos] !== null) {
      next = trie.child(next, (grid[l * N + pos] as PlacedTile).letter)
      l++
    }
    if (next >= 0 && trie.isWord(next)) mask |= 1 << i
  }
  return mask
}
