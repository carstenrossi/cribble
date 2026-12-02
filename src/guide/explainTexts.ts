/**
 * Guide-Texte. Formulierungen stehen hier, damit sie ohne Suche im Code änderbar sind.
 */

import { MAX_SCORELESS_TURNS, MIN_BAG_FOR_EXCHANGE } from '../engine/types.ts'
import type { Direction, PlayerId, Premium } from '../engine/types.ts'

export interface GuideCopy {
  title: string
  text: string
  tip: string
}

/** Kennung auf dem Stein-Chip, wie auf dem Brett. */
export const PREMIUM_LABEL: Record<Premium, string> = {
  DL: '2B',
  TL: '3B',
  DW: '2W',
  TW: '3W',
}

export const BLANK_CHIP_LABEL = 'Blanko'

export const EXISTING_TILES_NOTE =
  'Steine, die schon lagen, zählen einfach; ihre Prämienfelder gelten nicht noch einmal.'

/** Wort nach „mal N für …“. Die Zahl selbst kommt aus der Wertung. */
export const WORD_FACTOR_PHRASE: Record<number, string> = {
  2: 'den doppelten Wortwert',
  3: 'den dreifachen Wortwert',
  4: 'zwei doppelte Wortwerte',
  6: 'einen doppelten und einen dreifachen Wortwert',
  8: 'drei doppelte Wortwerte',
  9: 'zwei dreifache Wortwerte',
  12: 'zwei doppelte Wortwerte und einen dreifachen Wortwert',
  18: 'einen doppelten und zwei dreifache Wortwerte',
  27: 'drei dreifache Wortwerte',
}

export function formatPoints(points: number): string {
  return `${points} ${points === 1 ? 'Punkt' : 'Punkte'}`
}

export function formatLetterPart(
  letter: string,
  value: number,
  premium: Premium | null,
  blank: boolean,
): string {
  if (blank) return `${letter} 0 (Blanko)`
  if (premium === 'DL') return `${letter} ${value}×2`
  if (premium === 'TL') return `${letter} ${value}×3`
  return `${letter} ${value}`
}

export function formatWordMultiplier(multiplier: number): string {
  const phrase = WORD_FACTOR_PHRASE[multiplier] ?? 'die mehrfachen Wortwerte'
  return `mal ${multiplier} für ${phrase}`
}

export function formatWordSentence(
  word: string,
  partTexts: readonly string[],
  letterSum: number,
  wordMultiplier: number,
  total: number,
  mentionExistingTiles: boolean,
): string {
  const sum = partTexts.join(' + ')
  const base =
    wordMultiplier === 1
      ? `${word}: ${sum} = ${formatPoints(letterSum)}.`
      : `${word}: ${sum} = ${letterSum}, ${formatWordMultiplier(wordMultiplier)} = ${formatPoints(total)}.`
  if (!mentionExistingTiles) return base
  return `${base} ${EXISTING_TILES_NOTE}`
}

export function formatBingoBonus(points: number): string {
  return `Alle sieben Steine auf einmal gelegt: ${formatPoints(points)} extra.`
}

/** Ein Posten wird „12 Punkte“, mehrere werden „12 + 4 + 50 = 66 Punkte“. */
export function formatSummary(parts: readonly number[], total: number): string {
  if (parts.length <= 1) return formatPoints(total)
  return `${parts.join(' + ')} = ${formatPoints(total)}`
}

export function rejectionNoTiles(): GuideCopy {
  return {
    title: 'Noch kein Stein',
    text: 'Ein Zug braucht mindestens einen Stein auf dem Brett. Ohne Stein passiert nichts.',
    tip: 'Nimm einen Stein von der Bank und lege ihn auf ein Feld, oder wähle Steine zum Tauschen.',
  }
}

export function rejectionOccupied(fieldNames: readonly string[]): GuideCopy {
  return {
    title: 'Feld nicht frei',
    text: occupiedText(fieldNames),
    tip: 'Nimm den Stein weg und setze ihn auf ein leeres Feld des Bretts.',
  }
}

export function rejectionNotInLine(): GuideCopy {
  return {
    title: 'Nicht in einer Linie',
    text: 'Alle neuen Steine eines Zugs müssen in derselben Zeile oder derselben Spalte liegen. Schräg oder um die Ecke geht nicht.',
    tip: 'Ordne die Steine in einer geraden Linie an.',
  }
}

export function rejectionGap(fieldNames: readonly string[]): GuideCopy {
  return {
    title: 'Lücke im Wort',
    text: gapText(fieldNames),
    tip: 'Fülle die Lücke oder lege die Steine direkt aneinander.',
  }
}

export function rejectionFirstMoveCenter(centerName: string): GuideCopy {
  return {
    title: 'Die Mitte fehlt',
    text: `Das erste Wort muss das Mittelfeld ${centerName} bedecken. Von dort aus geht das Spiel los.`,
    tip: `Lege das Wort so, dass ein Stein auf ${centerName} liegt.`,
  }
}

export function rejectionSingleTile(): GuideCopy {
  return {
    title: 'Ein Stein reicht nicht',
    text: 'Das erste Wort braucht mindestens zwei Steine. Ein einzelner Stein auf der Mitte ist noch kein Wort.',
    tip: 'Lege einen zweiten Stein direkt daneben, in derselben Zeile oder Spalte.',
  }
}

export function rejectionNotConnected(): GuideCopy {
  return {
    title: 'Kein Anschluss',
    text: 'Nach dem ersten Zug muss dein Wort einen Stein berühren, der schon liegt, Kante an Kante. Nur schräg daneben zählt nicht.',
    tip: 'Setze die Steine direkt an ein Wort, das schon auf dem Brett liegt.',
  }
}

export function rejectionInvalidWord(
  words: readonly { text: string; direction: Direction }[],
  fieldNames: readonly string[],
): GuideCopy {
  const several = words.length > 1
  const quoted = words.map((word) => `‚${word.text}‘`)
  const subject = quoted.length === 0 ? 'Ein Wort' : `${joinList(quoted)}${fieldPhrase(fieldNames)}`
  const verb = words.length > 1 ? 'stehen' : 'steht'
  const crosses =
    words.length > 1 && words.some((word) => word.direction !== words[0]?.direction)
  const rule = crosses
    ? 'Mindestens eines dieser Wörter liegt quer zur Legerichtung und muss trotzdem in der Liste stehen; Eigennamen und Abkürzungen fehlen meist.'
    : 'Jedes Wort, das dabei entsteht, muss drinstehen, auch quer zur Legerichtung; Eigennamen und Abkürzungen fehlen meist.'
  return {
    title: several ? 'Wörter nicht in der Liste' : 'Wort nicht in der Liste',
    text: `${subject} ${verb} nicht in der Wortliste. ${rule}`,
    tip: 'Prüfe die Buchstaben oder lege ein anderes Wort. Namen und Abkürzungen stehen meist nicht in der Wortliste.',
  }
}

export function rejectionTilesNotInRack(): GuideCopy {
  return {
    title: 'Stein nicht auf der Bank',
    text: 'Du kannst nur Steine verwenden, die gerade auf deiner Bank liegen.',
    tip: 'Nimm den Stein zurück und nimm einen von der Bank.',
  }
}

export function rejectionBagTooSmall(): GuideCopy {
  return {
    title: 'Zu wenig im Beutel',
    text: `Tauschen geht nur, wenn noch mindestens ${MIN_BAG_FOR_EXCHANGE} Steine im Beutel sind. Jetzt sind es zu wenige.`,
    tip: 'Lege stattdessen ein Wort, oder passe.',
  }
}

export function rejectionGameOver(): GuideCopy {
  return {
    title: 'Spiel ist aus',
    text: 'Dieses Spiel ist zu Ende. Es geht kein Zug mehr.',
    tip: 'Sieh dir den Endstand an.',
  }
}

export function playCopy(
  player: PlayerId,
  main: string,
  extras: readonly string[],
  total: number,
): { title: string; text: string } {
  const actor = player === 'human' ? 'Du hast' : 'Der Computer hat'
  const word = main.length > 0 ? main : 'Steine'
  const extra = extras.length > 0 ? ` und dabei auch ${joinList(extras)} gebildet` : ''
  return {
    title: `${actor} ${word} gelegt${extra}`,
    text: `Dafür gibt es ${formatPoints(total)}.`,
  }
}

export function exchangeCopy(player: PlayerId, count: number): { title: string; text: string } {
  const actor = player === 'human' ? 'Du hast' : 'Der Computer hat'
  const noun = count === 1 ? 'Stein' : 'Steine'
  const movement =
    count === 1
      ? 'Der Stein geht zurück in den Beutel, dafür kommt ein neuer auf die Bank.'
      : 'Die Steine gehen zurück in den Beutel, dafür kommen genauso viele neue auf die Bank.'
  return {
    title: `${actor} ${count} ${noun} getauscht`,
    text: `${movement} Das ist kein Wort und gibt keine Punkte.`,
  }
}

export function passCopy(player: PlayerId): { title: string; text: string } {
  return {
    title: player === 'human' ? 'Du hast gepasst' : 'Der Computer hat gepasst',
    text: 'Passen heißt, in diesem Zug keinen Stein zu legen. Es gibt dafür keine Punkte.',
  }
}

export function resultCopy(input: {
  reason: 'OUT' | 'STALLED'
  humanAdj: number
  computerAdj: number
  humanScore: number
  computerScore: number
  winner: PlayerId | 'draw'
}): { title: string; text: string } {
  const ending = `Endstand: Du ${input.humanScore}, Computer ${input.computerScore}. ${winnerSentence(input.winner)}`
  const text =
    input.reason === 'STALLED'
      ? `Nach ${MAX_SCORELESS_TURNS} Zügen ohne Punkte hintereinander endet das Spiel. Jedem werden die eigenen restlichen Steine abgezogen (dir ${input.humanAdj}, dem Computer ${input.computerAdj}). ${ending}`
      : `${outNarrative(input.humanAdj, input.computerAdj)} ${ending}`
  return { title: resultTitle(input.winner), text }
}

function resultTitle(winner: PlayerId | 'draw'): string {
  if (winner === 'draw') return 'Unentschieden'
  if (winner === 'human') return 'Du gewinnst'
  return 'Der Computer gewinnt'
}

function winnerSentence(winner: PlayerId | 'draw'): string {
  if (winner === 'draw') return 'Es steht unentschieden.'
  if (winner === 'human') return 'Du gewinnst.'
  return 'Der Computer gewinnt.'
}

function outNarrative(humanAdj: number, computerAdj: number): string {
  if (humanAdj > 0) {
    return `Du hast alle Steine gelegt, und der Beutel ist leer. Die restlichen Steine des Computers sind ${formatPoints(humanAdj)} wert (dir ${humanAdj}, dem Computer ${computerAdj}).`
  }
  if (computerAdj > 0) {
    return `Der Computer hat alle Steine gelegt, und der Beutel ist leer. Deine restlichen Steine sind ${formatPoints(computerAdj)} wert (dir ${humanAdj}, dem Computer ${computerAdj}).`
  }
  return `Alle Steine sind gelegt, und der Beutel ist leer. Die restlichen Steine bringen ${formatPoints(0)} (dir ${humanAdj}, dem Computer ${computerAdj}).`
}

function occupiedText(fieldNames: readonly string[]): string {
  if (fieldNames.length === 0) {
    return 'Ein Feld nimmt keinen Stein an. Entweder liegt dort schon einer, das Feld ist nicht auf dem Brett, oder du belegst es doppelt.'
  }
  if (fieldNames.length === 1) {
    return `${fieldNames[0]} nimmt keinen Stein an. Entweder liegt dort schon einer, das Feld ist nicht auf dem Brett, oder du belegst es doppelt.`
  }
  return `${joinList(fieldNames)} nehmen keinen Stein an. Entweder liegt dort schon einer, das Feld ist nicht auf dem Brett, oder du belegst es doppelt.`
}

function gapText(fieldNames: readonly string[]): string {
  const where =
    fieldNames.length === 0
      ? 'dazwischen ist eine Lücke'
      : fieldNames.length === 1
        ? `leer ist ${fieldNames[0]}`
        : `leer sind ${joinList(fieldNames)}`
  return `Zwischen dem ersten und dem letzten neuen Stein darf kein Feld leer bleiben; ${where}. Steine, die schon liegen, dürfen dazwischen bleiben.`
}

function fieldPhrase(fieldNames: readonly string[]): string {
  if (fieldNames.length === 0) return ''
  return ` auf ${joinList(fieldNames)}`
}

function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? ''
  const last = items[items.length - 1] ?? ''
  return `${items.slice(0, -1).join(', ')} und ${last}`
}
