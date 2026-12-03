import { Dialog } from './Dialog.tsx'

const REPO_URL = 'https://github.com/carstenrossi/cribble'

/**
 * Quellen und Lizenzen im Spiel. Die ausführliche Fassung steht in NOTICE.md;
 * wer dort etwas ändert, zieht es hier nach.
 */
export function AboutDialog({ onClose }: { onClose(): void }) {
  return (
    <Dialog titleId="about-title" title="Über Cribble" onClose={onClose} className="dialog-wide">
      <div className="about">
        <p>
          Cribble ist ein freies, unkommerzielles Wortlegespiel für eine Person gegen den Computer.
          Es läuft ganz in deinem Browser und schickt keine Daten irgendwohin.
        </p>
        <p className="about-disclaimer" lang="en">
          Not affiliated with Hasbro or Mattel.
        </p>

        <h3>Wortliste</h3>
        <p>
          Rund 590.000 deutsche Wörter aus{' '}
          <ExternalLink href="https://github.com/enz/german-wordlist">enz/german-wordlist</ExternalLink>
          , Lizenz CC0 1.0. Sie entscheidet, welche Wörter gelten, und ist nicht die offizielle
          Turnierliste.
        </p>

        <h3>Worthäufigkeiten</h3>
        <p>
          Welche Wörter der Computer je Stärkestufe kennt und welche der Guide vorschlägt, richtet
          sich danach, wie geläufig ein Wort ist. Die Zählung stammt aus{' '}
          <ExternalLink href="https://github.com/hermitdave/FrequencyWords">
            FrequencyWords
          </ExternalLink>{' '}
          von Hermit Dave (Korpus OpenSubtitles2018), Lizenz{' '}
          <ExternalLink href="https://creativecommons.org/licenses/by-sa/4.0/deed.de">
            CC BY-SA 4.0
          </ExternalLink>
          . Die daraus abgeleitete Wortdatei des Spiels steht unter derselben Lizenz.
        </p>

        <h3>Verfahren</h3>
        <p>
          Der Computer findet seine Züge nach A. W. Appel und G. J. Jacobson, „The World’s Fastest
          Scrabble Program“, Communications of the ACM 31(5), 1988. Die Umsetzung ist eigene.
        </p>

        <h3>Software</h3>
        <p>
          Gebaut mit <ExternalLink href="https://react.dev">React</ExternalLink> und{' '}
          <ExternalLink href="https://vite.dev">Vite</ExternalLink> (beide MIT-Lizenz).
        </p>

        <h3>Schriften</h3>
        <p>
          <ExternalLink href="https://github.com/rsms/inter">Inter</ExternalLink> und{' '}
          <ExternalLink href="https://github.com/floriankarsten/space-grotesk">Space Grotesk</ExternalLink>{' '}
          (beide SIL Open Font License 1.1), mit dem Spiel ausgeliefert.
        </p>

        <h3>Lizenz und Kontakt</h3>
        <p>
          © 2026 Carsten Rossi. Der Quellcode steht unter der PolyForm Noncommercial License 1.0.0.
          Code, vollständiges Quellenverzeichnis und Rückmeldungen (über „Issues“):{' '}
          <ExternalLink href={REPO_URL}>github.com/carstenrossi/cribble</ExternalLink>
        </p>
      </div>
      <div className="dialog-actions">
        <button type="button" className="button button-primary" onClick={onClose}>
          Schließen
        </button>
      </div>
    </Dialog>
  )
}

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  )
}
