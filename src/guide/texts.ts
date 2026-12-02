/**
 * Alle Texte des Guides. Zum Anpassen nur diese Datei ändern.
 * Ton: Du, kurz, ohne Fachwort, das nicht erklärt ist.
 */
import type { GameResult, RejectionReason } from '../engine/types.ts'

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
    text: 'Tippe einen Stein an und danach das Feld, auf das er soll. Du kannst den Stein auch auf das Feld ziehen. Tippe einen gelegten Stein noch einmal an, dann liegt er wieder auf der Bank. Fest ist der Zug erst, wenn du ihn bestätigst.',
  },
  {
    title: 'Bestätigen, tauschen, passen',
    target: 'actions',
    text: 'Unter den Knöpfen siehst du vorher, welche Wörter der Zug bilden würde und wie viele Punkte das gibt. „Zug bestätigen“ macht ihn fest. Fällt dir nichts ein, tausche Steine — das verbraucht den Zug — oder passe, dann ist der Computer dran.',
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

function joinWords(words: readonly string[]): string {
  const list = words.filter((word) => word.length > 0)
  const first = list[0]
  if (!first) return ''
  if (list.length === 1) return first
  const last = list[list.length - 1] ?? first
  return `${list.slice(0, -1).join(', ')} und ${last}`
}

function pointsWord(points: number): string {
  return points === 1 ? 'Punkt' : 'Punkte'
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
    const list = joinWords(words)
    const head = list.length > 0 ? `${list} bringt` : 'Der Zug bringt'
    return {
      title: 'Das passt',
      text: `${head} ${points} ${pointsWord(points)}. Bestätige den Zug oder probiere, ob noch mehr geht.`,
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
    const list = joinWords(news.words)
    const laid = list.length > 0 ? `${list} gelegt` : 'Steine gelegt'
    return {
      title: 'Der Computer hat gelegt',
      text: `Der Computer hat ${laid} und ${news.points} ${pointsWord(news.points)} bekommen. Du bist dran. Lege an einen Stein an, der schon auf dem Brett liegt.`,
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
