# Quellen und Lizenzen

Cribble is not affiliated with Hasbro or Mattel.

SCRABBLE ist eine eingetragene Marke. Die Rechte liegen in den USA und Kanada bei Hasbro, Inc., im Rest der Welt bei J. W. Spear & Sons Limited, einer Tochter von Mattel, Inc. Dieses Projekt ist ein unabhängiges, unkommerzielles Wortlegespiel. Es wird von den Rechteinhabern weder betrieben noch unterstützt oder gebilligt, und es verwendet weder deren Logos noch deren Gestaltung.

## Eigener Code

Copyright © 2026 Carsten Rossi

Der Quellcode in diesem Repository steht unter der [PolyForm Noncommercial License 1.0.0](LICENSE.md). Nutzen, Ändern und Weitergeben sind für nicht kommerzielle Zwecke erlaubt.

Required Notice: Copyright Carsten Rossi (https://github.com/carstenrossi)

Ausgenommen sind die unten genannten Daten Dritter. Für sie gelten die dort genannten Lizenzen.

## Daten Dritter

### Wortliste

- **Was:** die Liste der gültigen Wörter, rund 590.000 Einträge mit 2 bis 15 Buchstaben.
- **Quelle:** [enz/german-wordlist](https://github.com/enz/german-wordlist), Datei `words`.
- **Lizenz:** [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (gemeinfrei).
- **Verarbeitung:** `scripts/build-dictionary.mjs` schreibt die Wörter groß, ersetzt ß durch SS und behält nur Wörter aus A–Z, Ä, Ö, Ü.

### Worthäufigkeiten

- **Was:** wie oft ein Wort im Alltag vorkommt. Daraus entsteht die Häufigkeitsklasse je Wort (geläufig, gebräuchlich, selten), die den Wortschatz des Computers je Stärkestufe und die Zugtipps des Guides bestimmt.
- **Quelle:** [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) von Hermit Dave, Datei `content/2018/de/de_full.txt`. Die Zählung beruht auf dem Korpus OpenSubtitles2018 ([opus.nlpl.eu](https://opus.nlpl.eu/OpenSubtitles-v2018.php); P. Lison und J. Tiedemann, 2016: „OpenSubtitles2016: Extracting Large Parallel Corpora from Movie and TV Subtitles“, LREC 2016).
- **Lizenz:** [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Verarbeitung:** Aus den Zählungen wird je Wort nur eine Klasse abgeleitet (ab 100 Vorkommen geläufig, ab 5 gebräuchlich, sonst selten). Die Zählungen selbst sind nicht im Repository.

### Die Datei `public/dict.txt.gz`

Sie verbindet beide Quellen: jedes Wort der Wortliste mit seiner Häufigkeitsklasse. Weil die Klassen aus den Worthäufigkeiten abgeleitet sind, steht diese Datei unter **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)**. Wer sie weitergibt oder verändert, nennt die beiden Quellen oben und gibt sie unter derselben Lizenz weiter.

## Verfahren und Regeln

- **Zuggenerator** (`src/engine/movegen.ts`): eigene Umsetzung des Verfahrens aus A. W. Appel und G. J. Jacobson, „The World's Fastest Scrabble Program“, Communications of the ACM 31(5), 1988, S. 572–578. Es wurde kein fremder Code übernommen.
- **Steinverteilung, Punktwerte und Prämienfelder** (`src/engine/board.ts`): die öffentlich dokumentierte Verteilung der deutschsprachigen Ausgabe mit 102 Steinen und das übliche Brett mit 15 × 15 Feldern. Spielregeln als solche sind nicht urheberrechtlich geschützt; Texte, Erklärungen und Gestaltung in diesem Projekt sind eigene.
- **Wortgültigkeit:** Es gilt allein die Wortliste oben. Sie ist nicht die offizielle Turnierliste und stimmt nicht in jedem Wort mit ihr überein.

## Schriften

Beide Schriften liegen im Repository unter `src/fonts` und werden mit dem Spiel ausgeliefert. Cribble lädt keine Schriften von fremden Servern.

- **Inter** (Datei `inter-latin-wght-normal.woff2`), Copyright 2016 The Inter Project Authors ([github.com/rsms/inter](https://github.com/rsms/inter)). Lizenz: [SIL Open Font License 1.1](https://openfontlicense.org), Text in `src/fonts/Inter-OFL.txt`.
- **Space Grotesk** (Datei `space-grotesk-latin-wght-normal.woff2`), Copyright 2020 The Space Grotesk Project Authors ([github.com/floriankarsten/space-grotesk](https://github.com/floriankarsten/space-grotesk)). Lizenz: [SIL Open Font License 1.1](https://openfontlicense.org), Text in `src/fonts/SpaceGrotesk-OFL.txt`.
- **Verarbeitung:** jeweils nur der lateinische Zeichensatz als variable WOFF2-Datei, in dieser Form bezogen über die Pakete `@fontsource-variable/inter` und `@fontsource-variable/space-grotesk` (Version 5.3.0). Die Schriften sind nicht verändert.

## Software Dritter

Zur Laufzeit im Browser:

- [React](https://react.dev) und React DOM, Copyright Meta Platforms, Inc. und Mitwirkende, MIT-Lizenz.

Nur für Entwicklung und Build, nicht Teil des ausgelieferten Spiels:

- [Vite](https://vite.dev) und `@vitejs/plugin-react`, MIT-Lizenz.
- [TypeScript](https://www.typescriptlang.org), Apache-Lizenz 2.0.
- [Vitest](https://vitest.dev), [jsdom](https://github.com/jsdom/jsdom), [Testing Library](https://testing-library.com), [oxlint](https://oxc.rs), jeweils MIT-Lizenz.

Die genauen Versionen stehen in `package-lock.json`, die Lizenztexte in den jeweiligen Paketen unter `node_modules`.
