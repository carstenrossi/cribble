/**
 * Alle Texte des Guides. Zum Anpassen nur diese Datei ändern.
 * Ton: Du, kurz, ohne Fachwort, das nicht erklärt ist.
 */
import { MAX_SCORELESS_TURNS, MIN_BAG_FOR_EXCHANGE } from '../engine/types.ts'
import type {
  Direction,
  GameResult,
  PlayerId,
  Premium,
  RejectionReason,
  ScytheBlock,
  ScytheOptions,
  ScytheTarget,
} from '../engine/types.ts'

export interface TourStep {
  title: string
  /** `data-tour` des Zielelements. null: Karte in der Mitte, ohne Spotlight. */
  target: string | null
  text: string
}

export const tourSteps: readonly TourStep[] = [
  {
    title: 'Worum es geht',
    target: null,
    text: 'Du und der Computer seid abwechselnd dran. In deinem Zug legst du aus Buchstabensteinen ein Wort aufs Brett. Jeder Buchstabe bringt Punkte. Wer am Ende mehr Punkte hat, gewinnt.',
  },
  {
    title: 'Das Brett',
    target: 'board',
    text: 'Das Brett hat 15 mal 15 Felder. Wörter liegen waagerecht von links nach rechts oder senkrecht von oben nach unten, wie in einem Kreuzworträtsel. Buchstaben, die schon liegen, darfst du für ein neues Wort mitbenutzen.',
  },
  {
    title: 'Deine Bank',
    target: 'rack',
    text: 'Die Bank ist die Reihe mit deinen Steinen. Es sind sieben, und nur du siehst sie. Die kleine Zahl am Stein ist sein Wert. Seltene Buchstaben sind mehr wert. Der Stein mit „?“ ist ein Joker, auch Blanko genannt: er zählt 0 Punkte und darf für jeden Buchstaben stehen.',
  },
  {
    title: 'Das Mittelfeld',
    target: 'center',
    text: 'Der Stern in der Mitte ist der Start. Dein erstes Wort muss über dieses Feld laufen und mindestens zwei Buchstaben haben. Der Stern ist zugleich ein Prämienfeld: in diesem Zug zählt das Wort doppelt.',
  },
  {
    title: 'Prämienfelder',
    target: 'board',
    text: 'Die farbigen Felder geben Extra-Punkte, aber nur in dem Zug, in dem du einen neuen Stein darauf legst. 2B verdoppelt diesen Buchstaben, 3B verdreifacht ihn. 2W verdoppelt das ganze Wort, 3W verdreifacht es. Liegt der Stein erst einmal, gibt das Feld nichts mehr dazu.',
  },
  {
    title: 'So legst du',
    target: 'rack',
    text: 'Tippe einen Stein an und danach das Feld, auf das er soll. Du kannst den Stein auch auf das Feld ziehen. Tippe einen gelegten Stein noch einmal an, dann liegt er wieder auf der Bank. Fest ist der Zug erst, wenn du auf „Legen“ tippst.',
  },
  {
    title: 'Legen, tauschen, passen',
    target: 'actions',
    text: 'Der Knopf „Legen“ zeigt vorher, wie viele Punkte der Zug gibt, darunter stehen die Wörter, die er bildet. Ein Tipp auf „Legen“ macht ihn fest. Fällt dir nichts ein, tausche Steine — das verbraucht den Zug — oder passe, dann ist der Computer dran.',
  },
  {
    title: 'Anlegen',
    target: 'board',
    text: 'Ab dem zweiten Zug muss jedes neue Wort an Steine grenzen, die schon liegen. Dabei können auch Wörter quer dazu entstehen. Alle diese Wörter müssen in der Wortliste stehen, und alle bringen Punkte.',
  },
  {
    title: 'Punktestand, Beutel und Ende',
    target: 'score',
    text: 'Hier stehen die Punkte. Nach jedem Zug ziehst du aus dem Beutel nach, das ist der Vorrat an Steinen, bis du wieder sieben hast. Ist der Beutel leer und jemand legt alle eigenen Steine, endet das Spiel. Wer das schafft, bekommt die Punkte der übrigen Steine des anderen dazu.',
  },
  {
    title: 'Der Guide',
    target: 'guide-toggle',
    text: 'Mit diesem Schalter blendest du mich aus und wieder ein. Die Führung durchs Spiel startest du jederzeit neu, über „Tour starten“ im Guide. Dort steht auch ein Hinweis, solange du am Zug bist.',
  },
]

const scytheTourStep: TourStep = {
  title: 'Die Sense',
  target: 'rack',
  text: 'Die Sense ist ein Sonderstein, kein Buchstabe. Sie gilt nur in dem Zug, in dem sie auf deiner Bank liegt, danach ist sie weg. Statt zu legen kannst du damit ein Wort des Computers vom Brett nehmen und ihm die Punkte dieses Zugs wieder abziehen. Der Computer bekommt Sensen genauso und kann das auch mit deinen Wörtern tun.',
}

/** Schritte der Tour. Mit Sensen kommt „Die Sense“ vor dem letzten Schritt dazu. */
export function tourStepsFor(options: { scythes: boolean }): readonly TourStep[] {
  if (!options.scythes) return tourSteps
  const last = tourSteps[tourSteps.length - 1]
  if (!last) return tourSteps
  return [...tourSteps.slice(0, -1), scytheTourStep, last]
}

export const guideLabels = {
  toggle: 'Guide',
  panelTitle: 'Guide',
  rules: 'Regeln',
  startTour: 'Tour starten',
  skip: 'Überspringen',
  back: 'Zurück',
  next: 'Weiter',
  done: "Los geht's",
  step(current: number, total: number): string {
    return `Schritt ${current} von ${total}`
  },
}

export const rulesTexts = {
  title: 'Regeln kurz gefasst',
  close: 'Schließen',
  intro:
    'Das Wichtigste auf einer Seite. Die Tabelle und die kurzen Wörter darunter kannst du beim Legen nebenbei aufschlagen.',
  points: [
    'Ihr legt abwechselnd Wörter. Sie laufen waagerecht von links nach rechts oder senkrecht von oben nach unten. Wer am Ende mehr Punkte hat, gewinnt.',
    'Du hast sieben Steine auf der Bank, nur du siehst sie. Nach deinem Zug füllst du aus dem Beutel wieder auf sieben auf, solange noch Steine da sind.',
    'Jeder Buchstabe hat einen festen Wert. Häufige Buchstaben zählen wenig, seltene viel. Der Joker (der Stein mit „?“) zählt 0 und steht für einen Buchstaben deiner Wahl.',
    'Das erste Wort muss über den Stern in der Mitte laufen und mindestens zwei Buchstaben haben.',
    'Danach muss jedes neue Wort an einen Stein grenzen, der schon liegt. Alle Wörter, die dabei entstehen, auch quer, müssen in der Wortliste stehen und zählen mit.',
    'Farbige Prämienfelder gelten nur für den Stein, den du in diesem Zug neu darauf legst. Danach sind sie verbraucht.',
    'Legst du in einem Zug alle sieben Steine, bekommst du 50 Punkte extra.',
    'Tauschen gibt dir neue Steine und verbraucht den Zug. Das geht nur, solange noch mindestens sieben Steine im Beutel sind. Passen gibt den Zug ab, ohne Punkte.',
    'Das Spiel endet, wenn der Beutel leer ist und jemand alle eigenen Steine legt: derjenige bekommt die Punkte der übrigen Steine des anderen dazu. Es endet auch, wenn viermal hintereinander niemand Punkte macht, also jeder zweimal passt oder tauscht. Dann verliert jeder die Punkte seiner übrigen Steine.',
  ],
  scytheHeading: 'Die Sense',
  scythePoints: [
    'Im Beutel liegen zwei Sensen. Sie zählen keine Punkte. Du kannst sie nicht legen und nicht tauschen.',
    'Liegt zu Beginn deines Zugs eine Sense auf der Bank, gilt sie nur in diesem Zug. Am Ende ist sie weg, egal was du tust. Dafür ziehst du einen Stein nach.',
    'Statt zu legen kannst du einen früheren Zug des Computers sensen. Die Steine, die er dabei gelegt hat, gehen zurück in den Beutel. Steine, die auch in einem anderen Wort stecken, bleiben liegen. Dem Computer werden alle Punkte dieses Zugs abgezogen.',
    'Das geht nur, wenn das Brett danach noch zusammenhängt und keine Buchstabenreste übrig bleiben, die kein Wort sind. Deshalb sind frühe, schon verbaute Wörter oft geschützt. Jeder Zug lässt sich nur einmal sensen.',
    'Der Computer bekommt Sensen genauso und kann auch deine Wörter sensen. Auf der Stufe Leicht tut er das nie.',
  ],
  lettersHeading: 'Buchstaben, Wert und Anzahl',
  lettersLead: 'So viele Steine jeder Sorte stecken am Anfang im Beutel. Der Wert steht daneben.',
  valueHeading: 'Wert',
  tilesHeading: 'Steine',
  blankName: 'Joker',
  letterCount(label: string, count: number): string {
    return `${label} × ${count}`
  },
  premiumHeading: 'Die vier Prämienfelder',
  premiumLead: 'Die Farbe auf dem Brett ist dieselbe wie in diesem Kästchen. Der Zusatz gilt nur beim Legen.',
  premiums: {
    dl: {
      mark: '2B',
      title: 'Doppelter Buchstabe',
      text: 'Der Buchstabe auf diesem Feld zählt in diesem Zug doppelt.',
    },
    tl: {
      mark: '3B',
      title: 'Dreifacher Buchstabe',
      text: 'Der Buchstabe auf diesem Feld zählt in diesem Zug dreifach.',
    },
    dw: {
      mark: '2W',
      title: 'Doppeltes Wort',
      text: 'Das ganze Wort zählt in diesem Zug doppelt. Der Stern in der Mitte ist so ein Feld.',
    },
    tw: {
      mark: '3W',
      title: 'Dreifaches Wort',
      text: 'Das ganze Wort zählt in diesem Zug dreifach.',
    },
  },
  twosHeading(count: number | null): string {
    if (count === null) return 'Wörter mit zwei Buchstaben'
    return `Wörter mit zwei Buchstaben (${count})`
  },
  twosLead:
    'Sie helfen beim Anlegen. Oft reicht ein neuer Stein direkt neben einem, der schon liegt. Das kurze Wort zählt dann mit, quer oder als Verlängerung.',
  twosLoading: 'Die Wortliste ist noch nicht geladen.',
  twosEmpty: 'In dieser Wortliste gibt es keine Wörter mit zwei Buchstaben.',
}

export interface HintCopy {
  title: string
  text: string
}

export type AwkwardKind = 'vowel' | 'consonant' | 'repeat'

export type ComputerNews =
  | { type: 'play'; words: readonly string[]; points: number }
  | { type: 'exchange'; count: number }
  | { type: 'pass' }
  | { type: 'scythe'; word: string; penalty: number; removed: number; kept: number }

/** „A“, „A und B“ oder „A, B und C“. Leere Einträge entfallen. */
export function joinList(items: readonly string[]): string {
  const list = items.filter((item) => item.length > 0)
  if (list.length === 0) return ''
  if (list.length === 1) return list[0] ?? ''
  const last = list[list.length - 1] ?? ''
  return `${list.slice(0, -1).join(', ')} und ${last}`
}

export function pointsWord(points: number): string {
  return points === 1 ? 'Punkt' : 'Punkte'
}

export function formatPoints(points: number): string {
  return `${points} ${pointsWord(points)}`
}

function signed(value: number): string {
  if (value > 0) return `+${value}`
  return String(value)
}

function winnerTitle(winner: GameResult['winner']): string {
  if (winner === 'human') return 'Du hast gewonnen'
  if (winner === 'computer') return 'Der Computer hat gewonnen'
  return 'Unentschieden'
}

export const hintTexts = {
  loading(): HintCopy {
    return {
      title: 'Die Wortliste lädt',
      text: 'Einen Moment. Sobald die Wörter da sind, kannst du legen.',
    }
  },
  error(): HintCopy {
    return {
      title: 'Die Wortliste fehlt',
      text: 'Ohne die Wortliste kann das Spiel nicht prüfen, ob ein Wort gilt. Tippe auf „Erneut versuchen“ über dem Brett.',
    }
  },
  gameOver(result: GameResult): HintCopy {
    const settled = `Verrechnet: du ${signed(result.adjustments.human)}, Computer ${signed(result.adjustments.computer)}. Das steckt schon im Endstand.`
    if (result.reason === 'OUT') {
      return {
        title: winnerTitle(result.winner),
        text: `Das Spiel ist aus, weil jemand alle Steine gelegt hat und der Beutel leer war. Wer so aussteigt, bekommt die Restwerte des anderen dazu, dem anderen werden sie abgezogen. ${settled}`,
      }
    }
    return {
      title: winnerTitle(result.winner),
      text: `Ihr habt beide mehrfach hintereinander gepasst oder getauscht, deshalb ist Schluss. Jeder verliert den Wert seiner übrigen Steine. ${settled}`,
    }
  },
  thinking(): HintCopy {
    return {
      title: 'Der Computer überlegt',
      text: 'Er sucht einen Zug. Du musst gerade nichts tun.',
    }
  },
  rejected(): HintCopy {
    return {
      title: 'Der Zug gilt nicht',
      text: 'Die genaue Erklärung steht direkt unter diesem Hinweis. Lies sie, ändere die Steine und versuche es erneut.',
    }
  },
  valid(words: readonly string[], points: number): HintCopy {
    const list = joinList(words)
    const head = list.length > 0 ? `${list} bringt` : 'Der Zug bringt'
    return {
      title: 'Das passt',
      text: `${head} ${formatPoints(points)}. Tippe auf „Legen“ oder probiere, ob noch mehr geht.`,
    }
  },
  invalid(reason: RejectionReason): HintCopy {
    switch (reason.code) {
      case 'NO_TILES':
        return {
          title: 'Noch kein Stein',
          text: 'Lege zuerst einen Stein von deiner Bank auf ein freies Feld.',
        }
      case 'OCCUPIED':
        return {
          title: 'Feld ist belegt',
          text: 'Auf diesem Feld liegt schon ein Stein. Wähle ein freies Feld.',
        }
      case 'NOT_IN_LINE':
        return {
          title: 'Nicht in einer Reihe',
          text: 'Die Steine müssen in einer Zeile oder in einer Spalte liegen. Nimm einen zurück und setze ihn in die Reihe.',
        }
      case 'GAP':
        return {
          title: 'Da ist eine Lücke',
          text: 'Zwischen deinen Steinen ist ein leeres Feld. Schließe die Lücke oder nimm einen Stein zurück auf die Bank.',
        }
      case 'FIRST_MOVE_CENTER':
        return {
          title: 'Über den Stern',
          text: 'Das erste Wort muss über den Stern in der Mitte laufen. Schieb die Steine so, dass ein Feld den Stern bedeckt.',
        }
      case 'SINGLE_TILE_FIRST_MOVE':
        return {
          title: 'Mindestens zwei Buchstaben',
          text: 'Ein einzelner Stein reicht zum Start nicht. Lege mindestens einen zweiten Buchstaben dazu.',
        }
      case 'NOT_CONNECTED':
        return {
          title: 'Kein Anschluss',
          text: 'Das Wort muss an einen Stein grenzen, der schon auf dem Brett liegt. Rück näher an die liegenden Steine.',
        }
      case 'INVALID_WORD':
        return {
          title: 'Noch kein Wort',
          text: 'Das ist noch kein Wort aus der Liste. Lege weitere Buchstaben dazu oder stell die Steine um.',
        }
      case 'TILES_NOT_IN_RACK':
        return {
          title: 'Stein nicht auf der Bank',
          text: 'Diese Steine hast du nicht auf der Bank. Nimm den Zug zurück und nimm nur Steine, die dort liegen.',
        }
      case 'BAG_TOO_SMALL':
        return {
          title: 'Tauschen geht nicht',
          text: 'Im Beutel sind zu wenige Steine zum Tauschen. Lege ein Wort oder passe.',
        }
      case 'GAME_OVER':
        return {
          title: 'Spiel zu Ende',
          text: 'Das Spiel ist schon zu Ende. Die Punkte stehen fest.',
        }
      case 'NO_SCYTHE':
        return {
          title: 'Keine Sense',
          text: 'Du hast gerade keine Sense auf der Bank.',
        }
      case 'SCYTHE_TARGET_INVALID':
        return {
          title: 'Hier schneidet die Sense nicht',
          text: 'Dieses Wort lässt sich nicht sensen. Wähle eines der markierten Wörter.',
        }
      default: {
        const exhaustive: never = reason
        return exhaustive
      }
    }
  },
  firstMove(): HintCopy {
    return {
      title: 'Dein erster Zug',
      text: 'Lege ein Wort aus mindestens zwei Buchstaben so, dass es über den Stern in der Mitte läuft. Kurze Wörter sind völlig in Ordnung.',
    }
  },
  afterComputer(news: ComputerNews): HintCopy {
    if (news.type === 'exchange') {
      const noun = news.count === 1 ? 'Stein' : 'Steine'
      return {
        title: 'Der Computer hat getauscht',
        text: `Der Computer hat ${news.count} ${noun} getauscht und damit seinen Zug verbraucht. Du bist dran. Lege an einen Stein an, der schon auf dem Brett liegt.`,
      }
    }
    if (news.type === 'pass') {
      return {
        title: 'Der Computer hat gepasst',
        text: 'Der Computer hat keinen Zug gemacht. Du bist dran. Lege an einen Stein an, der schon auf dem Brett liegt.',
      }
    }
    if (news.type === 'scythe') {
      const stones =
        news.removed === 1
          ? '1 Stein von dir ist zurück im Beutel.'
          : news.removed === 0
            ? 'Deine Steine stecken in anderen Wörtern und bleiben liegen.'
            : `${news.removed} Steine von dir sind zurück im Beutel.`
      const stay = news.kept > 0 ? ' Was in einem anderen Wort steckt, bleibt liegen.' : ''
      return {
        title: 'Der Computer hat gesenst',
        text: `Der Computer hat dein Wort ${news.word} mit der Sense vom Brett genommen. Dir wurden ${formatPoints(news.penalty)} abgezogen. ${stones}${stay} Du bist dran: lege an, was noch auf dem Brett liegt.`,
      }
    }
    const list = joinList(news.words)
    const laid = list.length > 0 ? `${list} gelegt` : 'Steine gelegt'
    return {
      title: 'Der Computer hat gelegt',
      text: `Der Computer hat ${laid} und ${formatPoints(news.points)} bekommen. Du bist dran. Lege an einen Stein an, der schon auf dem Brett liegt.`,
    }
  },
  awkward(kind: AwkwardKind, minInBag: number): HintCopy {
    const detail =
      kind === 'vowel'
        ? 'Auf deiner Bank liegt kein Vokal, also keiner von A, E, I, O, U, Ä, Ö und Ü.'
        : kind === 'consonant'
          ? 'Auf deiner Bank liegt kein Mitlaut, nur Vokale.'
          : 'Ein Buchstabe liegt mindestens dreimal auf deiner Bank.'
    return {
      title: 'Tauschen kann sich lohnen',
      text: `${detail} Tauschen gibt dir neue Steine und verbraucht diesen Zug. Das geht, solange noch mindestens ${minInBag} Steine im Beutel sind.`,
    }
  },
  lowBag(count: number): HintCopy {
    const left = count === 1 ? 'Im Beutel ist noch 1 Stein.' : `Im Beutel sind noch ${count} Steine.`
    return {
      title: 'Das Endspiel naht',
      text: `${left} Tauschen geht nicht mehr. Lege, was du kannst, oder passe.`,
    }
  },
  emptyBag(): HintCopy {
    return {
      title: 'Der Beutel ist leer',
      text: 'Es kommen keine neuen Steine mehr. Wer zuerst alle eigenen Steine legt, beendet das Spiel und bekommt die Punkte der Reststeine des anderen dazu.',
    }
  },
  scytheMode(
    mode: 'choosing' | 'confirming',
    options: ScytheOptions | null,
    chosen: ScytheTarget | null,
  ): HintCopy {
    if (mode === 'confirming' && chosen) {
      const cut =
        chosen.kept.length === 0
          ? `Gleich geht ${chosen.word} ganz vom Brett.`
          : `Gleich geht ${chosen.word} vom Brett, außer den Steinen, die in einem anderen Wort stecken.`
      return {
        title: 'Gleich schneidet die Sense',
        text: `${cut} ${penaltySentence('computer', chosen.penalty, false)} Das ist dein Zug.`,
      }
    }
    if (options !== null && options.targets.length > 0) {
      return {
        title: 'Wähle ein Wort',
        text: 'Wähle ein markiertes Wort des Computers. Die Sense nimmt es vom Brett, soweit die Steine nicht in einem anderen Wort stecken, und zieht dem Computer die Punkte dieses Zugs ab.',
      }
    }
    return {
      title: 'Kein Ziel für die Sense',
      text: 'Frühe Wörter sind oft schon verbaut: sie hängen mit anderen zusammen, und die Sense darf das Brett nicht zerreißen. Die Sense ist am Ende dieses Zugs trotzdem weg.',
    }
  },
  holdingScythe(options: ScytheOptions): HintCopy {
    if (options.targets.length === 0) {
      return {
        title: 'Du hast eine Sense',
        text: 'Sie gilt nur in diesem Zug. Sie findet gerade kein Ziel, weil die Wörter des Computers schon verbaut sind. Leg normal weiter. Am Ende des Zugs ist sie trotzdem weg.',
      }
    }
    const count = options.targets.length
    const words = count === 1 ? '1 Wort' : `${count} Wörter`
    let penalty = options.targets[0]?.penalty ?? 0
    for (const target of options.targets) {
      if (target.penalty > penalty) penalty = target.penalty
    }
    return {
      title: 'Du hast eine Sense',
      text: `Sie gilt nur in diesem Zug, danach ist sie weg. Du könntest ${words} des Computers sensen. Das teuerste würde den Computer ${formatPoints(penalty)} kosten. Lohnt sich, wenn dein bester eigener Zug weniger bringt.`,
    }
  },
  general(): HintCopy {
    return {
      title: 'Dein Zug',
      text: 'Lege an einen Stein an, der schon auf dem Brett liegt. Wörter laufen waagerecht oder senkrecht. Die farbigen Prämienfelder bringen Extra-Punkte, aber nur in dem Zug, in dem du den Stein darauf legst.',
    }
  },
  computerTurn(): HintCopy {
    return {
      title: 'Der Computer ist am Zug',
      text: 'Er ist an der Reihe. Du musst gerade nichts legen.',
    }
  },
}

// ---------------------------------------------------------------------------
// Erklärungen: Ablehnung, Wertung, Zug und Spielende
// Formulierungen stehen hier, damit sie ohne Suche im Code änderbar sind.
// ---------------------------------------------------------------------------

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

export const explainLabels = {
  scoreTitle: 'So wird gerechnet',
  yourLastTurn: 'Dein letzter Zug',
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

export function rejectionNoScythe(): GuideCopy {
  return {
    title: 'Keine Sense',
    text: 'Sensen geht nur, wenn eine Sense auf deiner Bank liegt. Gerade hast du keine.',
    tip: 'Lege ein Wort, tausche Steine oder passe.',
  }
}

export function rejectionScytheTarget(): GuideCopy {
  return {
    title: 'Hier schneidet die Sense nicht',
    text: 'Dieses Wort lässt sich nicht sensen. Es ist schon gesenst, jeder Stein steckt in einem anderen Wort, oder das Brett hinge danach nicht mehr zusammen.',
    tip: 'Wähle eines der markierten Wörter. Sonst brich ab und lege normal.',
  }
}

export function scytheBlockCopy(why: ScytheBlock): string {
  switch (why) {
    case 'ALREADY_CUT':
      return 'Schon einmal gesenst. Denselben Zug kannst du nicht noch einmal sensen.'
    case 'NOTHING_TO_REMOVE':
      return 'Jeder Stein steckt auch in einem anderen Wort. Die Sense hätte nichts zu holen.'
    case 'BREAKS_BOARD':
      return 'Danach hinge das Brett nicht mehr zusammen, oder es blieben Buchstabenreste, die kein Wort sind.'
    default: {
      const exhaustive: never = why
      return exhaustive
    }
  }
}

export const scythePlanTitle = 'So schneidet die Sense'

export function scythePlanChosen(input: {
  word: string
  removed: readonly string[]
  kept: readonly string[]
  penalty: number
}): string[] {
  const lines = [`Du schneidest ${input.word}. ${goneLine(input.removed, 'gehen')}`]
  const stay = stayLine(input.kept)
  if (stay) lines.push(stay)
  lines.push(penaltySentence('computer', input.penalty, false))
  lines.push('Das ist dein Zug. Danach ist die Sense weg.')
  return lines
}

export function scythePlanOverview(input: {
  targets: readonly { word: string; penalty: number }[]
  hidden: number
  blocked: readonly { word: string; why: ScytheBlock }[]
  none: boolean
}): { paragraphs: string[]; items: string[] } {
  const blocked = input.blocked.map((item) => `${item.word}: ${scytheBlockCopy(item.why)}`)
  if (input.none) {
    return {
      paragraphs: [
        'Gerade lässt sich kein Wort sensen. Frühe Wörter sind oft schon verbaut: sie hängen mit anderen zusammen, und die Sense darf das Brett nicht zerreißen. Die Sense ist am Ende dieses Zugs trotzdem weg.',
      ],
      items: blocked,
    }
  }
  const lead =
    input.hidden > 0
      ? 'Es gibt mehr Wörter. Ich zeige die teuersten.'
      : 'Ich zeige die Wörter, die du sensen kannst. Oben steht, was den Computer am meisten kostet.'
  return {
    paragraphs: [lead],
    items: [
      ...input.targets.map((target) => `${target.word}: ${formatPoints(target.penalty)} Abzug`),
      ...blocked,
    ],
  }
}

export function scytheCopy(
  player: PlayerId,
  word: string,
  removedLetters: readonly string[],
  kept: number,
  penalty: number,
): { title: string; text: string } {
  const mine = player === 'human'
  const stay =
    kept === 0
      ? ''
      : kept === 1
        ? ' 1 Stein bleibt liegen, weil er auch in einem anderen Wort steckt.'
        : ` ${kept} Steine bleiben liegen, weil sie auch in anderen Wörtern stecken.`
  return {
    title: mine ? `Du hast ${word} gesenst` : `Der Computer hat ${word} gesenst`,
    text: `${goneLine(removedLetters, 'sind')}${stay} ${penaltySentence(mine ? 'computer' : 'human', penalty, true)}`,
  }
}

export function scythedLaterNote(): string {
  return 'Dieser Zug wurde später gesenst. Die Punkte sind wieder abgezogen.'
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

function penaltySentence(
  actor: 'computer' | 'human',
  penalty: number,
  again: boolean,
): string {
  const points = formatPoints(penalty)
  const tail = again ? ` für diesen Zug wieder abgezogen.` : ' abgezogen.'
  if (actor === 'computer') {
    return penalty === 1 ? `Dem Computer wird ${points}${tail}` : `Dem Computer werden ${points}${tail}`
  }
  return penalty === 1 ? `Dir wird ${points}${tail}` : `Dir werden ${points}${tail}`
}

/** `tense` ist „sind“ für einen vergangenen Zug und „gehen“ für die Vorschau. */
function goneLine(letters: readonly string[], tense: 'sind' | 'gehen'): string {
  if (letters.length === 0) {
    return tense === 'sind' ? 'Kein Stein ist vom Brett gegangen.' : 'Kein Stein geht vom Brett.'
  }
  if (letters.length === 1) {
    const verb = tense === 'sind' ? 'ist vom Brett gegangen' : 'geht vom Brett'
    return `${letters[0]} ${verb} und zurück in den Beutel.`
  }
  const verb = tense === 'sind' ? 'sind vom Brett gegangen' : 'gehen vom Brett'
  return `${joinList(letters)} ${verb} und zurück in den Beutel.`
}

function stayLine(letters: readonly string[]): string | null {
  if (letters.length === 0) return null
  if (letters.length === 1) {
    return `${letters[0]} bleibt liegen, weil der Stein auch in einem anderen Wort steckt.`
  }
  return `${joinList(letters)} bleiben liegen, weil diese Steine auch in anderen Wörtern stecken.`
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

// ---------------------------------------------------------------------------
// Zugtipp
// ---------------------------------------------------------------------------

export const TIP_JOKER = 'Joker (?)'

export const tipLabels = {
  ask: 'Tipp',
  intro: 'Ich zeige dir erst die Gegend, dann die Steine, dann den ganzen Zug.',
  searching: 'Ich suche …',
  more: 'Mehr verraten',
  place: 'Für mich legen',
  close: 'Tipp schließen',
  notBest: 'Es gibt vielleicht noch bessere Züge.',
  placeNote: 'Die Steine lege ich aufs Brett. Fest wird der Zug erst, wenn du auf „Legen“ tippst.',
  error: 'Der Tipp hat gerade nicht geklappt. Versuch es noch einmal.',
}

export const tipCopy = {
  title(stage: 1 | 2 | 3): string {
    if (stage === 1) return 'Wo'
    if (stage === 2) return 'Womit'
    return 'Der ganze Zug'
  },
  where(place: string, direction: Direction, count: number): string {
    const way = direction === 'across' ? 'waagerecht' : 'senkrecht'
    const stones = count === 1 ? '1 Stein' : `${count} Steine`
    return `Schau dir die Gegend um ${place} an. Dort passt ein Wort ${way}. Du brauchst ${stones}.`
  },
  withTiles(where: string, labels: readonly string[], existing: number): string {
    const taken =
      labels.length === 0
        ? 'Dafür brauchst du keinen Stein von der Bank.'
        : labels.length === 1
          ? `Von der Bank nimmst du ${labels[0]}.`
          : `Von der Bank nimmst du ${joinList(labels)}.`
    const shared =
      existing === 1
        ? ' Dabei wird ein Buchstabe mitbenutzt, der schon auf dem Brett liegt.'
        : existing > 1
          ? ' Dabei werden Buchstaben mitbenutzt, die schon auf dem Brett liegen.'
          : ''
    return `${where} ${taken}${shared}`
  },
  whole(input: {
    word: string
    start: string
    direction: Direction
    points: number
    crosses: readonly string[]
    blanks: readonly string[]
  }): string {
    const way = input.direction === 'across' ? 'waagerecht' : 'senkrecht'
    let text = `Lege ${input.word} ab ${input.start} ${way}. Das gibt ${formatPoints(input.points)}.`
    if (input.crosses.length === 1) {
      text += ` Quer entsteht ${input.crosses[0] ?? ''}.`
    } else if (input.crosses.length > 1) {
      text += ` Quer entstehen ${joinList(input.crosses)}.`
    }
    if (input.blanks.length === 1) {
      text += ` Der Joker steht für ${input.blanks[0]}.`
    } else if (input.blanks.length > 1) {
      text += ` Die Joker stehen für ${joinList(input.blanks)}.`
    }
    return text
  },
  scytheOption(penalty: number): string {
    return `Auch die Sense ist eine Möglichkeit. Der höchste Abzug wäre ${formatPoints(penalty)}.`
  },
  scytheCompare(points: number, penalty: number): string {
    return `Dieser Zug bringt dir ${formatPoints(points)}, die Sense kostet den Computer bis zu ${formatPoints(penalty)}.`
  },
  noMove(canExchange: boolean): { title: string; text: string } {
    return {
      title: 'Damit geht kein Wort',
      text: canExchange
        ? 'Mit diesen Steinen geht kein Wort. Tausche welche: du bekommst neue Steine und verbrauchst diesen Zug.'
        : 'Mit diesen Steinen geht kein Wort. Passe, dann ist der Computer dran.',
    }
  },
  missing(): string {
    return 'Dazu kann ich gerade keinen Ort zeigen.'
  },
}
