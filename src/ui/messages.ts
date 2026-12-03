import type { FormedWord, RejectionReason, ScytheBlock } from '../engine/types.ts'

/** Kurzer deutscher Satz zu einem Ablehnungscode der Engine. */
export function rejectionMessage(reason: RejectionReason): string {
  switch (reason.code) {
    case 'NO_TILES':
      return 'Lege zuerst mindestens einen Stein.'
    case 'OCCUPIED':
      return 'Ein Feld ist schon belegt.'
    case 'NOT_IN_LINE':
      return 'Die Steine müssen in einer Zeile oder Spalte liegen.'
    case 'GAP':
      return 'Zwischen den Steinen ist eine Lücke.'
    case 'FIRST_MOVE_CENTER':
      return 'Der erste Zug muss über das Mittelfeld gehen.'
    case 'SINGLE_TILE_FIRST_MOVE':
      return 'Der erste Zug braucht mindestens zwei Steine.'
    case 'NOT_CONNECTED':
      return 'Der Zug muss an liegende Steine anschließen.'
    case 'INVALID_WORD':
      return invalidWordMessage(reason.words)
    case 'TILES_NOT_IN_RACK':
      return 'Diese Steine sind nicht auf deiner Bank.'
    case 'BAG_TOO_SMALL':
      return 'Im Beutel sind zu wenige Steine zum Tauschen.'
    case 'GAME_OVER':
      return 'Das Spiel ist schon zu Ende.'
    case 'NO_SCYTHE':
      return 'Du hast gerade keine Sense.'
    case 'SCYTHE_TARGET_INVALID':
      return 'Dieses Wort lässt sich nicht sensen.'
    default: {
      const exhaustive: never = reason
      return exhaustive
    }
  }
}

/** Kurzer Satz, warum ein Wort des Computers gerade nicht gesenst werden kann. */
export function scytheBlockMessage(why: ScytheBlock): string {
  switch (why) {
    case 'ALREADY_CUT':
      return 'Schon gesenst.'
    case 'NOTHING_TO_REMOVE':
      return 'Jeder Stein steckt auch in einem anderen Wort.'
    case 'BREAKS_BOARD':
      return 'Danach hinge das Brett nicht mehr zusammen oder es blieben Buchstabenreste, die kein Wort sind.'
    default: {
      const exhaustive: never = why
      return exhaustive
    }
  }
}

function invalidWordMessage(words: readonly FormedWord[]): string {
  const quoted = words.map((word) => `‚${word.text}‘`)
  if (quoted.length === 0) return 'Ein Wort steht nicht in der Wortliste.'
  if (quoted.length === 1) return `${quoted[0]} steht nicht in der Wortliste.`
  const last = quoted[quoted.length - 1]
  const head = quoted.slice(0, -1).join(', ')
  return `${head} und ${last} stehen nicht in der Wortliste.`
}
