# Verträge

Diese Datei und `src/engine/types.ts` sind eingefroren. Wer ein Paket baut, hält sich an die Signaturen hier und ändert weder sie noch `types.ts`. Fehlt etwas, meldet der Worker das im Abschlussbericht, statt es selbst zu ergänzen.

## Grundsätze

- Die gesamte Regel-Logik liegt in `src/engine`. Dort gibt es kein React, kein DOM, kein `window`. Ausnahme: `loadDictionary` nutzt `fetch` und `DecompressionStream`.
- Alle Funktionen der Spiellogik sind rein: Sie verändern ihre Argumente nicht und geben neue Objekte zurück.
- `GameState` bleibt JSON-serialisierbar.
- Buchstaben sind immer Großbuchstaben aus `ALPHABET` (A–Z, Ä, Ö, Ü). Der Blanko auf Bank und im Beutel ist `'?'`.
- Oberfläche (`src/ui`) und Guide (`src/guide`) rechnen nichts selbst nach. Sie rufen die Spiellogik auf und stellen deren Ergebnis dar.
- TypeScript: `verbatimModuleSyntax` (Typen mit `import type`), `erasableSyntaxOnly` (keine `enum`, keine Parameter-Properties), Importe mit Endung (`./types.ts`).
- Tests liegen neben der Datei (`foo.test.ts`), laufen mit Vitest, importieren `describe`, `it`, `expect` aus `vitest`. Tests der Oberfläche beginnen mit `// @vitest-environment jsdom`.
- Texte für Menschen sind deutsch, Bezeichner im Code englisch.

## Dateien und Zuständigkeit

| Datei | Paket | Inhalt |
|---|---|---|
| `src/engine/types.ts` | L1 | alle Typen und Konstanten |
| `scripts/build-dictionary.mjs` | S1 | erzeugt `public/dict.txt.gz` |
| `src/engine/trie.ts` | S1 | `buildTrie`, `loadDictionary` |
| `src/engine/board.ts` | S2 | Brett, Prämienfelder, Steinwerte, Verteilung |
| `src/engine/bag.ts` | S2 | Beutel |
| `src/engine/validate.ts` | S2 | `validateMove` |
| `src/engine/score.ts` | S3 | `scoreMove` |
| `src/engine/game.ts` | S3 | Spielablauf |
| `src/engine/movegen.ts` | S4 | `generateMoves` |
| `src/engine/ai.ts` | S5 | Zugwahl je Stärke, Tipp-Auswahl |
| `src/ai.worker.ts`, `src/aiClient.ts` | S5 | Web Worker und Promise-Hülle |
| `src/ui/*` | U1, U2 | Oberfläche |
| `src/guide/*` | G1 bis G3 | Guide |

## Wortliste (S1)

Quelle: `https://raw.githubusercontent.com/enz/german-wordlist/master/words` (CC0), ein Wort je Zeile, gemischte Schreibung.

`scripts/build-dictionary.mjs` (`npm run dict`):

1. Lädt die Quelle nach `.cache/words.txt`, falls dort noch nichts liegt.
2. Je Zeile: trimmen, `ß` durch `ss` ersetzen, mit `toLocaleUpperCase('de-DE')` großschreiben.
3. Behält nur Wörter mit 2 bis 15 Zeichen, die ausschließlich aus `ALPHABET` bestehen.
4. Entfernt Dubletten, sortiert nach Codepoint.
5. Schreibt `public/dict.txt.gz` (gzip, Wörter mit `\n` getrennt) und gibt Anzahl und Dateigröße aus.

`src/engine/trie.ts`:

```ts
export function buildTrie(words: Iterable<string>): Trie
export async function loadDictionary(url: string): Promise<Trie>
```

- `buildTrie` nimmt die Wörter in beliebiger Reihenfolge, ignoriert leere Zeichenketten und Dubletten.
- Speicher: Typed Arrays, je Knoten Buchstabe, erstes Kind, nächstes Geschwister und Wortende-Bit. Keine JS-Objekte je Knoten. Die Liste hat mehrere hunderttausend Wörter.
- `loadDictionary` lädt die Datei, entpackt mit `DecompressionStream('gzip')`, wenn die ersten Bytes `0x1f 0x8b` sind, und nimmt die Bytes sonst als Text (manche Server entpacken selbst).

## Brett und Beutel (S2)

`src/engine/board.ts`:

```ts
export const LETTER_VALUES: Record<Tile, number>      // '?' hat 0
export const TILE_DISTRIBUTION: Record<Tile, number>  // Summe 102
export function createEmptyBoard(): Board
export function cellIndex(row: number, col: number): number
export function inBounds(row: number, col: number): boolean
export function getTile(board: Board, row: number, col: number): PlacedTile | null  // null auch außerhalb
export function isBoardEmpty(board: Board): boolean
export function premiumAt(row: number, col: number): Premium | null
export function applyMove(board: Board, move: Move): Board  // neue Kopie, prüft nichts
```

Prämienfelder (Zeilen 0 bis 7, Zeilen 8 bis 14 gespiegelt; `T` dreifacher Wortwert, `D` doppelter Wortwert, `t` dreifacher Buchstabenwert, `d` doppelter Buchstabenwert; das Mittelfeld ist `D`):

```
T..d...T...d..T
.D...t...t...D.
..D...d.d...D..
d..D...d...D..d
....D.....D....
.t...t...t...t.
..d...d.d...d..
T..d...D...d..T
```

Verteilung (102 Steine): E15, N9, S7, I6, R6, T6, U6, A5, D4, H4, M4, G3, L3, O3, B2, C2, F2, K2, je 1 von W, Z, P, Ä, J, Ü, V, Ö, X, Q, Y, dazu 2 Blankos.

Werte: 1 (E N S I R T U A D), 2 (H G L O), 3 (M B W Z), 4 (C F K P), 6 (Ä J Ü V), 8 (Ö X), 10 (Q Y), 0 (Blanko).

`src/engine/bag.ts`:

```ts
export function createBag(rng?: Rng): Tile[]   // 102 Steine, gemischt (Fisher-Yates), Standard Math.random
export function shuffle<T>(items: readonly T[], rng?: Rng): T[]
export function drawTiles(bag: readonly Tile[], count: number): { drawn: Tile[]; bag: Tile[] }  // nimmt vom Ende, höchstens so viele wie da sind
```

## Zugprüfung (S2)

```ts
export function validateMove(board: Board, move: Move, dict: Dictionary): ValidationResult
```

Prüfreihenfolge, der erste Verstoß wird gemeldet:

1. `NO_TILES`: keine Platzierung.
2. `OCCUPIED`: ein Feld außerhalb des Bretts, schon belegt oder doppelt in der Platzierung. `cells` nennt die betroffenen Felder.
3. `NOT_IN_LINE`: nicht alle in einer Zeile oder einer Spalte.
4. `GAP`: zwischen dem ersten und letzten neuen Stein gibt es leere Felder. `cells` nennt sie. Vorhandene Steine dazwischen sind erlaubt.
5. Leeres Brett: `FIRST_MOVE_CENTER`, wenn das Feld (7, 7) nicht bedeckt wird; danach `SINGLE_TILE_FIRST_MOVE`, wenn nur ein Stein liegt.
6. Belegtes Brett: `NOT_CONNECTED`, wenn kein neuer Stein waagerecht oder senkrecht an einen vorhandenen grenzt und das Hauptwort keinen vorhandenen Stein enthält.
7. `INVALID_WORD`: `words` nennt alle gebildeten Wörter, die `dict.has` ablehnt.

Gebildete Wörter: jede zusammenhängende Folge von mindestens zwei Steinen in einer Zeile oder Spalte, die mindestens einen neuen Stein enthält. `words[0]` ist das Hauptwort in Legerichtung. Bei genau einem neuen Stein ist die Richtung `across`, wenn dort ein Wort entsteht, sonst `down`; entstehen beide, steht `across` zuerst. Danach folgen die Querwörter in der Reihenfolge der neuen Steine entlang des Hauptworts. `text` wird von links nach rechts beziehungsweise von oben nach unten gelesen.

## Wertung (S3)

```ts
export function scoreMove(words: FormedWord[]): ScoreBreakdown
```

- Je Feld: `value` aus `LETTER_VALUES` (Blanko 0). `premium` ist das Prämienfeld des Felds, aber nur bei `isNew`, sonst `null`. `points = value × Buchstabenfaktor`.
- Je Wort: `letterSum` ist die Summe der `points`, `wordMultiplier` das Produkt aus `DW` (2) und `TW` (3) unter neuen Steinen, `total = letterSum × wordMultiplier`.
- `bingoBonus` ist 50, wenn das Hauptwort (`words[0]`) genau sieben neue Steine enthält.
- `total` ist die Summe aller Wort-`total` plus `bingoBonus`.

## Spielablauf (S3)

`src/engine/game.ts`:

```ts
export function newGame(options: { difficulty: Difficulty; firstPlayer?: PlayerId; rng?: Rng }): GameState
export function playMove(state: GameState, move: Move, dict: Dictionary): ActionResult
export function exchangeTiles(state: GameState, tiles: Tile[], rng?: Rng): ActionResult
export function passTurn(state: GameState): ActionResult
export function rackAfterMove(rack: readonly Tile[], move: Move): Tile[] | null  // null, wenn die Steine fehlen
export function otherPlayer(player: PlayerId): PlayerId
```

- `newGame`: gemischter Beutel, beide ziehen sieben Steine, `firstPlayer` ist standardmäßig `human`.
- Alle Aktionen gelten für `state.turn`. Ist `state.result` gesetzt, kommt `GAME_OVER`.
- `playMove`: prüft zuerst die Bank (`TILES_NOT_IN_RACK`; eine Platzierung mit `blank: true` verbraucht ein `'?'`, sonst den Buchstaben), dann `validateMove`. Bei Erfolg: Brett aktualisieren, Punkte gutschreiben, Bank aus dem Beutel auffüllen, Eintrag in `history`, `scorelessTurns = 0`, Zugwechsel.
- `exchangeTiles`: mindestens ein Stein, alle auf der Bank (`TILES_NOT_IN_RACK`, bei leerer Liste `NO_TILES`), Beutel mindestens `MIN_BAG_FOR_EXCHANGE` (`BAG_TOO_SMALL`). Erst neue Steine ziehen, dann die alten zurücklegen und den Beutel mischen. `scorelessTurns + 1`, Zugwechsel.
- `passTurn`: `scorelessTurns + 1`, Zugwechsel.
- Spielende `OUT`: Nach einem Zug ist die Bank des Spielers leer und der Beutel leer. Der Wert der gegnerischen Reststeine wird dem Gegner abgezogen und dem Spieler gutgeschrieben.
- Spielende `STALLED`: `scorelessTurns` erreicht `MAX_SCORELESS_TURNS`. Jedem wird der Wert der eigenen Reststeine abgezogen.
- `result.adjustments` nennt die Verrechnung je Spieler, sie ist in `score` schon enthalten. `winner` nach Punkten, bei Gleichstand `'draw'`.

## Zuggenerator (S4)

```ts
export function generateMoves(board: Board, rack: readonly Tile[], trie: Trie): GeneratedMove[]
```

Liefert jeden legalen Zug genau einmal (keine Reihenfolge zugesichert). Für jeden gelieferten Zug gilt `validateMove(...).ok === true` und `score === scoreMove(words).total`. Blankos erscheinen mit jedem möglichen Buchstaben.

## Computer-Gegner (S5)

`src/engine/ai.ts`:

```ts
export function chooseAction(moves: GeneratedMove[], rack: readonly Tile[], bagSize: number, difficulty: Difficulty, rng?: Rng): ComputerAction
export function chooseHint(moves: GeneratedMove[]): GeneratedMove | null
```

- Züge nach Punkten absteigend sortieren. `hard`: der höchste. `medium`: zufällig aus dem oberen Drittel. `easy`: zufällig aus dem Bereich zwischen 40 % und 70 % der Rangliste (unteres Mittelfeld).
- Kein Zug möglich: alle Steine tauschen, wenn `bagSize >= MIN_BAG_FOR_EXCHANGE`, sonst passen.
- `chooseHint`: ein ordentlicher, nicht der beste Zug: der Zug an der Stelle 25 % der absteigenden Rangliste. Ohne Züge `null`.

`src/ai.worker.ts` beantwortet `WorkerRequest` mit `WorkerResponse` (siehe `types.ts`). Nach `init` lädt er die Wortliste selbst und meldet `ready`.

`src/aiClient.ts`:

```ts
export interface AiClient {
  ready: Promise<void>
  bestMove(board: Board, rack: Tile[], bagSize: number, difficulty: Difficulty): Promise<ComputerAction>
  hint(board: Board, rack: Tile[]): Promise<GeneratedMove | null>
  dispose(): void
}
export function createAiClient(dictUrl: string): AiClient
```

## Wortschatz je Stärkestufe (S6, Vertragsänderung durch den Leader)

Der Computer kennt je Stufe nur einen Teil der Wörter, so wie einem Menschen seltene Wörter nicht einfallen. Geprüft wird weiter gegen die ganze Liste; der Mensch darf jedes Wort legen.

Häufigkeitsklassen (`WordLevel`): `0` geläufig, `1` gebräuchlich, `2` selten.

Quelle der Häufigkeiten: `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/de/de_full.txt` (CC-BY-SA 4.0), Zeilen `wort anzahl`, aus Film-Untertiteln.

`scripts/build-dictionary.mjs` zusätzlich:

1. Lädt die Häufigkeiten nach `.cache/de_full.txt`, falls dort noch nichts liegt.
2. Normalisiert die Wörter wie die Wortliste (`ß` zu `ss`, großschreiben) und addiert die Anzahlen gleicher Schreibungen.
3. Klasse je Wort der Wortliste: `0` ab 100 Vorkommen, `1` ab 5, sonst `2` (Konstanten oben im Skript).
4. Schreibt jede Zeile als Wort plus Klassenziffer, zum Beispiel `HAUS0`, `KERNE1`, `FESE2`. Gibt die Anzahl je Klasse aus.

`src/engine/types.ts` (Ergänzungen):

```ts
export type WordLevel = 0 | 1 | 2
/** Höchste Klasse, die der Computer auf dieser Stufe legt. */
export const VOCABULARY_LEVEL: Record<Difficulty, WordLevel> = { easy: 0, medium: 1, hard: 2 }

export interface Trie extends Dictionary {
  // ... wie bisher, zusätzlich:
  /** Klasse des Worts, das an diesem Knoten endet. Nur sinnvoll bei isWord(node). */
  level(node: number): WordLevel
  /** Klasse eines Worts oder -1, wenn es nicht in der Liste steht. */
  levelOf(word: string): WordLevel | -1
}
```

`src/engine/trie.ts`: `buildTrie` nimmt Einträge mit oder ohne Klassenziffer am Ende (`'HAUS'`, `'HAUS0'`, `'FESE2'`). Ohne Ziffer gilt Klasse `0`. Kommt ein Wort mehrfach vor, gilt die niedrigste Klasse. Die Klasse liegt in den freien Bits des Buchstaben-Bytes, kein zusätzliches Array.

`src/engine/movegen.ts`:

```ts
export function generateMoves(board: Board, rack: readonly Tile[], trie: Trie, options?: { maxLevel?: WordLevel }): GeneratedMove[]
```

Mit `maxLevel` werden nur Züge geliefert, bei denen **jedes** gebildete Wort (Hauptwort und Querwörter) höchstens diese Klasse hat. Ohne `options` ändert sich nichts.

`src/engine/ai.ts`, `handleRequest`:

- `bestMove`: `generateMoves(..., { maxLevel: VOCABULARY_LEVEL[difficulty] })`.
- `hint`: erst mit `maxLevel: 0`; gibt es keinen Zug, mit `1`, dann mit `2`. Der Tipp schlägt also möglichst geläufige Wörter vor.

## Die Sense (R1, Vertragsänderung durch den Leader)

Abschaltbare Variante. `GameState.scythes` fehlt oder ist `false`: Es ändert sich nichts gegenüber dem bisherigen Spiel.

### Regeln

- Zwei Sensen (`SCYTHE = '!'`, `SCYTHE_COUNT = 2`), Wert 0. Sie liegen nur im Beutel und auf Bänken, nie auf dem Brett. Sie stehen nicht in `TILE_DISTRIBUTION`; `createBag` bleibt unverändert.
- `newGame({ ..., scythes: true })`: erst beide Startbänke austeilen, dann die zwei Sensen in den Beutel legen und ihn mit `rng` mischen (Beutel danach 90 Steine).
- **Verfall:** Jede Sense, die zu Beginn eines Zugs auf der Bank des Spielers liegt, verlässt am Ende dieses Zugs das Spiel (nicht zurück in den Beutel), egal welche Aktion er wählt. Danach wird die Bank aus dem Beutel wieder auf `RACK_SIZE` aufgefüllt, soweit Steine da sind. Eine dabei nachgezogene Sense bleibt und gilt für den nächsten eigenen Zug.
  - `playMove`: Die verbleibende Bank ohne Sensen wird aufgefüllt.
  - `exchangeTiles`: Sensen dürfen nicht in `tiles` stehen (`TILES_NOT_IN_RACK`). Gezogen wird `tiles.length` plus die Zahl der verfallenen Sensen.
  - `passTurn`: Für jede verfallene Sense wird ein Stein gezogen.
- Spielende `OUT` wird nach jeder Aktion geprüft (Bank des Handelnden leer und Beutel leer), nicht nur nach `playMove`.

### Sensen

```ts
export function scytheOptions(state: GameState, dict: Dictionary): ScytheOptions
export function useScythe(state: GameState, targetIndex: number, dict: Dictionary, rng?: Rng): ActionResult
```

`scytheOptions` betrachtet jeden `play`-Eintrag des **Gegners** von `state.turn` in `state.history`, in Reihenfolge der Historie, und ordnet ihn `targets` oder `blocked` zu. Es prüft nicht, ob der Spieler eine Sense hält. Ohne `state.scythes` oder nach Spielende sind beide Listen leer.

Für einen Eintrag mit Index `targetIndex`:

1. `scythed === true`: `blocked` mit `ALREADY_CUT`.
2. Richtung des Hauptworts ist `score.words[0].direction`. Ein gelegter Stein (`move.placements`) **bleibt**, wenn auf dem aktuellen Brett quer zu dieser Richtung direkt neben ihm ein Stein liegt (er steckt in einem Querwort). Alle anderen gelegten Steine werden **entfernt**. Steine des Hauptworts, die schon vor dem Zug lagen, sind nicht betroffen.
3. Nichts zu entfernen: `blocked` mit `NOTHING_TO_REMOVE`.
4. Brett nach dem Entfernen: Es ist leer, oder alle Steine hängen waagerecht/senkrecht zusammen **und** jede Folge von mindestens zwei Steinen in einer Zeile oder Spalte ist ein Wort (`dict.has`). Sonst `blocked` mit `BREAKS_BOARD`.
5. Sonst `targets` mit `word = score.words[0].text`, `cells` (alle Felder des Hauptworts), `removed`, `kept` und `penalty = score.total`.

`useScythe`, Prüfreihenfolge: `GAME_OVER`; `NO_SCYTHE`, wenn `state.scythes` nicht gesetzt ist oder der Spieler keine Sense auf der Bank hat; `SCYTHE_TARGET_INVALID`, wenn `targetIndex` nicht in `scytheOptions(state, dict).targets` steht. Bei Erfolg:

- Die entfernten Steine verschwinden vom Brett und gehen in den Beutel zurück (Blankos als `'?'`), der Beutel wird mit `rng` gemischt.
- Dem Gegner wird `penalty` abgezogen. Der Punktestand darf negativ werden.
- Der gesenste Eintrag bekommt `scythed: true` (neues Objekt, neue Historie). Angehängt wird `{ type: 'scythe', player, targetIndex, word, removed, kept, penalty }`; `removed` sind dort die vollständigen Platzierungen.
- Alle Sensen des Spielers verfallen, die Bank wird aufgefüllt (nach dem Mischen des Beutels).
- `scorelessTurns = 0`, Zugwechsel, Prüfung auf `OUT`.
- Wird das Brett dabei leer, gilt für den nächsten Zug wieder die Regel des ersten Zugs (ergibt sich aus `validateMove`).

### Computer

```ts
export function chooseAction(moves, rack, bagSize, difficulty, rng?, scytheTargets?: ScytheTarget[]): ComputerAction
```

- Nur wenn `scytheTargets` nicht leer ist. Bestes Ziel ist das mit dem höchsten `penalty`.
- `easy`: senst nie. `medium`: senst mit Wahrscheinlichkeit 0,5, wenn das beste Ziel mindestens 15 Punkte kostet. `hard`: senst, wenn das beste Ziel mehr kostet, als der beste eigene Zug bringt (ohne eigenen Zug: 0).
- Beim Tausch ohne Zug stehen Sensen nicht in `tiles`.
- `AiClient.bestMove(board, rack, bagSize, difficulty, scytheTargets?)`. Die Seite berechnet die Ziele mit `scytheOptions` und übergibt sie nur, wenn der Computer eine Sense hält.

### Spielzustand der Oberfläche (`useGame`)

```ts
// GameController zusätzlich:
scytheOptions: ScytheOptions | null   // nur wenn der Mensch am Zug ist und eine Sense hält, sonst null
scythe(targetIndex: number): void
newGame(difficulty: Difficulty, options?: { scythes?: boolean }): void
```

`storage.ts`: `loadScythes(storage): boolean` (Standard `false`), `saveScythes(storage, value)`, Schlüssel `cribble.scythes.v2`. Läuft das Spiel mit Sensen, zeigt die Kopfzeile ein Sensen-Zeichen.

## Oberfläche und Guide

- Die Oberfläche lädt die Wortliste zusätzlich selbst (`loadDictionary`) für Zugprüfung und Punktevorschau. URL: `` `${import.meta.env.BASE_URL}dict.txt.gz` ``.
- Elemente, auf die der Guide zeigt, tragen `data-tour`: `board`, `center`, `rack`, `score`, `bag`, `actions`, `log`, `guide-toggle`.
- Alle Guide-Texte stehen in `src/guide/texts.ts`.
