# Cribble

**The word game that makes you cry.** Ein deutsches Wortlegespiel für eine Person gegen den Computer, mit einem Guide für alle, die so ein Spiel noch nie gespielt haben.

Not affiliated with Hasbro or Mattel.

![Cribble-Icon](public/icons/icon-192.png)

## Spielen

**[carstenrossi.github.io/cribble](https://carstenrossi.github.io/cribble/)**

Link öffnen, fertig. Es gibt nichts zu installieren und kein Konto. Das Spiel läuft ganz im Browser, schickt keine Daten irgendwohin und merkt sich den Spielstand auf deinem Gerät.

### Als App installieren

Wer mag, legt Cribble wie eine App ab. Danach läuft es auch ohne Internet.

- **Computer (Chrome, Edge):** oben im Spiel auf „Installieren“ klicken.
- **Android:** im Spiel auf „Installieren“ tippen.
- **iPhone und iPad (Safari):** Teilen-Symbol antippen, dann „Zum Home-Bildschirm“.

## Was drin ist

- **Brett und Regeln:** 15 × 15 Felder, 102 Steine in deutscher Verteilung mit Ä, Ö und Ü, Prämienfelder, 50 Punkte Bonus für alle sieben Steine, Tauschen, Passen und Schlussverrechnung.
- **Wortliste:** rund 590.000 deutsche Wörter samt gebeugter Formen. Eigennamen und Abkürzungen gelten nicht. ß wird als SS gelegt.
- **Computer-Gegner in drei Stufen:** Er spielt mit echten Steinen aus demselben Beutel. Je Stufe kennt er einen anderen Wortschatz: auf „Leicht“ nur geläufige Wörter, auf „Mittel“ auch gebräuchliche, auf „Schwer“ alle. Zusätzlich wählt er auf den unteren Stufen nicht den besten Zug.
- **Guide, zuschaltbar:**
  - eine Tour durch Brett, Bank und Regeln,
  - ein Hinweis zu jeder Spielsituation,
  - Erklärungen, warum ein Zug nicht gilt, mit markierten Feldern,
  - die Punkterechnung Schritt für Schritt, auch für die Züge des Computers,
  - ein Tipp in drei Stufen: erst die Gegend, dann die Steine, dann der ganze Zug,
  - die Regeln in Kurzform mit allen gültigen Wörtern aus zwei Buchstaben.
- **Bedienung:** Steine antippen oder ziehen, auf Computer und Tablet.

## Die Sense

Cribble startet mit den klassischen Regeln. Die Variante „Mit Sensen“ schaltest du im Dialog „Neues Spiel“ ein; die Wahl wird gemerkt. Läuft ein Spiel mit Sensen, zeigt die Kopfzeile ein Sensen-Zeichen.

- Im Beutel stecken zwei Sensen. Sie sind keine Buchstaben, zählen nichts und lassen sich weder legen noch tauschen.
- Liegt zu Beginn deines Zugs eine Sense auf deiner Bank, gilt sie nur in diesem Zug. Am Zugende ist sie weg, und du ziehst einen Stein nach.
- Statt zu legen kannst du mit ihr einen früheren Zug des Gegners sensen. Seine Steine aus diesem Zug gehen zurück in den Beutel, und ihm werden alle Punkte dieses Zugs wieder abgezogen. Steine, die auch in einem Querwort stecken, bleiben liegen.
- Das Brett muss dabei heil bleiben: Alles hängt weiter zusammen, und es bleiben keine Buchstabenreste, die kein Wort sind. Verbaute Wörter sind deshalb geschützt, frische sind leichte Ziele.
- Der Computer zieht Sensen genauso. Auf „Leicht“ setzt er sie nie ein, auf „Mittel“ gelegentlich ab 15 Punkten, auf „Schwer“ immer dann, wenn sie mehr kostet, als sein bester eigener Zug bringt.

## Entwickeln

Voraussetzung ist Node.js 22.

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Tests
npm run build      # fertiger, statischer Ordner in dist/
```

Die Wortdatei `public/dict.txt.gz` liegt fertig im Repository. Neu erzeugen lässt sie sich mit `npm run dict`; das Skript lädt dafür die beiden Quellen in den Ordner `.cache`.

Bei jedem Push nach `main` prüft, testet und baut GitHub Actions das Spiel und veröffentlicht es auf GitHub Pages (`.github/workflows/pages.yml`).

### Aufbau

| Ordner | Inhalt |
|---|---|
| `src/engine` | die gesamte Spiellogik ohne Oberfläche: Brett, Beutel, Zugprüfung, Wertung, Spielablauf, Wortbaum, Zuggenerator, Computer-Gegner |
| `src/ui` | Oberfläche und Spielzustand |
| `src/guide` | der Guide; alle seine Texte stehen in `src/guide/texts.ts` |
| `src/pwa` | Installation und Offline-Betrieb |
| `scripts` | Erzeugung der Wortdatei und des Service Workers |
| `docs/CONTRACT.md` | die Schnittstellen zwischen den Teilen |

Oberfläche und Guide rechnen nichts selbst nach. Sie stellen dar, was die Spiellogik liefert: Ablehnungsgründe als Codes und die Wertung als Aufschlüsselung je Stein.

### Messwerte

Gemessen am 3. Dezember 2026 auf einem MacBook, lokal:

| Was | Wert |
|---|---|
| Wortdatei | 1,57 MB (gzip) |
| Wortliste laden, entpacken und Wortbaum bauen | 0,12 s |
| Speicher des Wortbaums | rund 9 MB je Instanz (Seite und Computer-Gegner halten je eine) |
| Alle Züge einer Stellung finden | bis 18 ms, mit zwei Blankos rund 240 ms |
| Antwort des Computers im Spiel | im Mittel 1,0 s, darin 0,7 s bewusste Pause |
| Tipp des Guides | im Mittel 0,3 s |
| Tests | 351 |

Die Sense in je 40 Partien Computer gegen Computer: Wer eine Sense hält, findet in 97 % der Fälle ein Ziel. Ein Schnitt kostet auf „Mittel“ im Schnitt 21 Punkte, auf „Schwer“ 51 Punkte (höchstens 125). Der mittlere Endstand ändert sich kaum, auf „Schwer“ wächst aber der Abstand zwischen Sieger und Verlierer von 68 auf 89 Punkte.

Der Zuggenerator wird in den Tests gegen eine Brute-Force-Suche geprüft: In gespielten Stellungen müssen beide genau dieselben Züge finden.

## Bekannte Grenzen

- Die Wortliste ist nicht die offizielle Turnierliste. Einzelne Wörter gelten hier, die dort fehlen, und umgekehrt.
- Die Worthäufigkeiten stammen aus Film-Untertiteln. Deshalb hält der Computer auf „Leicht“ auch kurze Ausrufe wie OHA oder EH für geläufig.
- Der Computer plant nicht voraus. Er bewertet weder die Steine, die er behält, noch das Endspiel.
- Die Sense kann ein Spiel stark drehen, vor allem gegen Züge mit 50-Punkte-Bonus. Einen Deckel für den Abzug gibt es nicht.
- Es gibt keinen Mehrspieler-Modus.

## Quellen und Lizenzen

- **Eigener Code:** © 2026 Carsten Rossi, [PolyForm Noncommercial License 1.0.0](LICENSE.md). Nutzen, Ändern und Weitergeben sind für nicht kommerzielle Zwecke erlaubt.
- **Wortliste:** [enz/german-wordlist](https://github.com/enz/german-wordlist), CC0 1.0.
- **Worthäufigkeiten:** [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) von Hermit Dave (Korpus OpenSubtitles2018), CC BY-SA 4.0. Die daraus abgeleitete Datei `public/dict.txt.gz` steht ebenfalls unter CC BY-SA 4.0.
- **Zuggenerator:** eigene Umsetzung nach A. W. Appel und G. J. Jacobson, „The World's Fastest Scrabble Program“, Communications of the ACM 31(5), 1988.
- **Software:** React und Vite, beide MIT-Lizenz.

Das vollständige Verzeichnis mit Markenhinweis steht in [NOTICE.md](NOTICE.md). Im Spiel findet es sich unter „Quellen und Lizenzen“.

## Kontakt

Fehler, Wünsche und strittige Wörter bitte als [Issue](https://github.com/carstenrossi/cribble/issues) melden.
