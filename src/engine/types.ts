/**
 * Eingefrorene Verträge der Spiellogik. Erläuterungen: docs/CONTRACT.md.
 * Änderungen nur durch den Leader.
 */

export const BOARD_SIZE = 15
export const CENTER = 7
export const RACK_SIZE = 7
export const BINGO_BONUS = 50
/** Ab dieser Beutelgröße darf getauscht werden. */
export const MIN_BAG_FOR_EXCHANGE = 7
/** So viele Züge ohne Punkte in Folge beenden das Spiel (jeder zweimal). */
export const MAX_SCORELESS_TURNS = 4

/** Alle Buchstaben, die auf dem Brett liegen können. Immer groß. */
export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'
/** Der Blanko-Stein auf der Bank und im Beutel. */
export const BLANK = '?'

/**
 * Die Sense: ein Sonderstein der Variante „Mit Sensen“. Liegt nur auf Bank und
 * im Beutel, nie auf dem Brett. Wert 0, nicht legbar, nicht tauschbar.
 */
export const SCYTHE = '!'
export const SCYTHE_COUNT = 2

/** Ein Zeichen aus ALPHABET. */
export type Letter = string
/** Ein Stein auf der Bank oder im Beutel: ein Letter, BLANK oder SCYTHE. */
export type Tile = string

export interface Cell {
  /** 0 bis 14, von oben. */
  row: number
  /** 0 bis 14, von links. */
  col: number
}

/** Ein liegender Stein. Bei blank = true zählt er 0 Punkte. */
export interface PlacedTile {
  letter: Letter
  blank: boolean
}

/** 225 Felder, Index = row * BOARD_SIZE + col. */
export type Board = (PlacedTile | null)[]

/** Ein neu gelegter Stein. Bei blank = true ist letter der gewählte Buchstabe. */
export interface Placement extends Cell {
  letter: Letter
  blank: boolean
}

export interface Move {
  placements: Placement[]
}

export type Premium = 'DL' | 'TL' | 'DW' | 'TW'
export type Direction = 'across' | 'down'

export interface WordCell extends Cell {
  letter: Letter
  blank: boolean
  /** true, wenn der Stein in diesem Zug gelegt wurde. */
  isNew: boolean
}

export interface FormedWord {
  text: string
  direction: Direction
  cells: WordCell[]
}

// ---------------------------------------------------------------------------
// Wörterbuch
// ---------------------------------------------------------------------------

export interface Dictionary {
  /** Erwartet Großbuchstaben aus ALPHABET. */
  has(word: string): boolean
}

export type WordLevel = 0 | 1 | 2
/** Höchste Klasse, die der Computer auf dieser Stufe legt. */
export const VOCABULARY_LEVEL: Record<Difficulty, WordLevel> = { easy: 0, medium: 1, hard: 2 }

/** Buchstabenbaum. Knoten sind Zahlen, -1 heißt "gibt es nicht". */
export interface Trie extends Dictionary {
  readonly root: number
  readonly wordCount: number
  /** Kindknoten für den Buchstaben oder -1. */
  child(node: number, letter: Letter): number
  /** true, wenn an diesem Knoten ein Wort endet. */
  isWord(node: number): boolean
  /** Klasse des Worts, das an diesem Knoten endet. Nur sinnvoll bei isWord(node). */
  level(node: number): WordLevel
  /** Klasse eines Worts oder -1, wenn es nicht in der Liste steht. */
  levelOf(word: string): WordLevel | -1
}

// ---------------------------------------------------------------------------
// Zugprüfung
// ---------------------------------------------------------------------------

export type RejectionReason =
  /** Kein Stein gelegt. */
  | { code: 'NO_TILES' }
  /** Ein Feld ist schon belegt, liegt außerhalb oder wird doppelt belegt. */
  | { code: 'OCCUPIED'; cells: Cell[] }
  /** Die Steine liegen nicht alle in einer Zeile oder Spalte. */
  | { code: 'NOT_IN_LINE' }
  /** Zwischen den gelegten Steinen sind Felder leer. */
  | { code: 'GAP'; cells: Cell[] }
  /** Erster Zug bedeckt das Mittelfeld nicht. */
  | { code: 'FIRST_MOVE_CENTER' }
  /** Erster Zug besteht aus nur einem Stein. */
  | { code: 'SINGLE_TILE_FIRST_MOVE' }
  /** Kein Anschluss an vorhandene Steine. */
  | { code: 'NOT_CONNECTED' }
  /** Mindestens ein gebildetes Wort steht nicht in der Wortliste. */
  | { code: 'INVALID_WORD'; words: FormedWord[] }
  /** Nur aus game.ts: Die Steine liegen nicht auf der Bank. */
  | { code: 'TILES_NOT_IN_RACK' }
  /** Nur aus game.ts: Tauschen mit zu kleinem Beutel. */
  | { code: 'BAG_TOO_SMALL' }
  /** Nur aus game.ts: Das Spiel ist beendet. */
  | { code: 'GAME_OVER' }
  /** Nur aus game.ts: Sensen ohne Sense auf der Bank oder in einem Spiel ohne Sensen. */
  | { code: 'NO_SCYTHE' }
  /** Nur aus game.ts: Dieser Zug lässt sich nicht sensen. */
  | { code: 'SCYTHE_TARGET_INVALID' }

export type ValidationResult =
  /** words[0] ist das Hauptwort (enthält alle neuen Steine). */
  | { ok: true; words: FormedWord[] }
  | { ok: false; reason: RejectionReason }

// ---------------------------------------------------------------------------
// Wertung
// ---------------------------------------------------------------------------

export interface ScoredCell extends WordCell {
  /** Steinwert, 0 bei Blanko. */
  value: number
  /** Prämienfeld, das für diesen Stein zählt. Nur bei isNew, sonst null. */
  premium: Premium | null
  /** value mal Buchstabenfaktor (DL 2, TL 3, sonst 1). */
  points: number
}

export interface WordScore {
  text: string
  direction: Direction
  cells: ScoredCell[]
  /** Summe der points aller Felder. */
  letterSum: number
  /** Produkt der Wortfaktoren (DW 2, TW 3) unter neuen Steinen. */
  wordMultiplier: number
  /** letterSum mal wordMultiplier. */
  total: number
}

export interface ScoreBreakdown {
  /** Gleiche Reihenfolge wie in ValidationResult.words. */
  words: WordScore[]
  /** BINGO_BONUS, wenn alle sieben Steine gelegt wurden, sonst 0. */
  bingoBonus: number
  total: number
}

// ---------------------------------------------------------------------------
// Spielzustand
// ---------------------------------------------------------------------------

export type PlayerId = 'human' | 'computer'
export type Difficulty = 'easy' | 'medium' | 'hard'
/** Liefert Zahlen in [0, 1), wie Math.random. */
export type Rng = () => number

export interface PlayerState {
  rack: Tile[]
  score: number
}

export type TurnRecord =
  /** scythed: Dieser Zug wurde später gesenst. Punkte und Steine sind schon verrechnet. */
  | { type: 'play'; player: PlayerId; move: Move; score: ScoreBreakdown; scythed?: boolean }
  | { type: 'exchange'; player: PlayerId; count: number }
  | { type: 'pass'; player: PlayerId }
  | {
      type: 'scythe'
      player: PlayerId
      /** Index des gesensten Zugs in history. */
      targetIndex: number
      /** Hauptwort des gesensten Zugs. */
      word: string
      /** Vom Brett genommene Steine. */
      removed: Placement[]
      /** Steine des Zugs, die liegen bleiben, weil sie in einem Querwort stecken. */
      kept: Cell[]
      /** Punkte, die dem Gegner abgezogen wurden (positiv). */
      penalty: number
    }

/** Ein Zug des Gegners, der sich sensen lässt. */
export interface ScytheTarget {
  targetIndex: number
  word: string
  /** Alle Felder des Hauptworts, zum Anzeigen und Auswählen. */
  cells: Cell[]
  removed: Cell[]
  kept: Cell[]
  penalty: number
}

/**
 * Warum ein Zug des Gegners nicht gesenst werden kann.
 * ALREADY_CUT: schon gesenst. NOTHING_TO_REMOVE: jeder Stein steckt in einem Querwort.
 * BREAKS_BOARD: danach hinge das Brett nicht mehr zusammen oder es blieben Nicht-Wörter.
 */
export type ScytheBlock = 'ALREADY_CUT' | 'NOTHING_TO_REMOVE' | 'BREAKS_BOARD'

export interface ScytheOptions {
  targets: ScytheTarget[]
  blocked: { targetIndex: number; word: string; cells: Cell[]; why: ScytheBlock }[]
}

export interface GameResult {
  /** OUT: ein Spieler hat bei leerem Beutel alle Steine gelegt. STALLED: MAX_SCORELESS_TURNS erreicht. */
  reason: 'OUT' | 'STALLED'
  /** Schlussverrechnung, bereits in players[..].score enthalten. */
  adjustments: Record<PlayerId, number>
  winner: PlayerId | 'draw'
}

/** Muss JSON-serialisierbar bleiben (localStorage). */
export interface GameState {
  board: Board
  bag: Tile[]
  players: Record<PlayerId, PlayerState>
  turn: PlayerId
  history: TurnRecord[]
  /** Züge ohne Punkte in Folge (Passen, Tauschen). */
  scorelessTurns: number
  difficulty: Difficulty
  /** null, solange gespielt wird. */
  result: GameResult | null
  /** Variante „Mit Sensen“. Fehlt in alten Spielständen und gilt dann als false. */
  scythes?: boolean
}

export type ActionResult =
  | { ok: true; state: GameState }
  | { ok: false; reason: RejectionReason }

// ---------------------------------------------------------------------------
// Zuggenerator und Computer-Gegner
// ---------------------------------------------------------------------------

export interface GeneratedMove {
  move: Move
  words: FormedWord[]
  /** Gesamtpunkte des Zugs inklusive Bonus. */
  score: number
}

export type ComputerAction =
  | { type: 'play'; move: Move }
  | { type: 'exchange'; tiles: Tile[] }
  | { type: 'pass' }
  | { type: 'scythe'; targetIndex: number }

/** Nachrichten an den Web Worker (src/ai.worker.ts). */
export type WorkerRequest =
  | { type: 'init'; dictUrl: string }
  | {
      type: 'bestMove'
      id: number
      board: Board
      rack: Tile[]
      bagSize: number
      difficulty: Difficulty
      /** Nur gesetzt, wenn der Computer eine Sense hält: die Ziele aus scytheOptions. */
      scytheTargets?: ScytheTarget[]
    }
  | { type: 'hint'; id: number; board: Board; rack: Tile[] }

/** Antworten des Web Workers. */
export type WorkerResponse =
  | { type: 'ready'; wordCount: number }
  | { type: 'bestMove'; id: number; action: ComputerAction }
  | { type: 'hint'; id: number; move: GeneratedMove | null }
  | { type: 'error'; id?: number; message: string }
