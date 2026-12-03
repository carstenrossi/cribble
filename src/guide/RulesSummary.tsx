import { useMemo } from 'react'
import { LETTER_VALUES, TILE_DISTRIBUTION } from '../engine/board.ts'
import { ALPHABET, BLANK } from '../engine/types.ts'
import type { Dictionary } from '../engine/types.ts'
import { Dialog } from '../ui/Dialog.tsx'
import { ScytheIcon } from '../ui/ScytheTile.tsx'
import { rulesTexts } from './texts.ts'
import './guide.css'

const PREMIUM_ORDER = ['dl', 'tl', 'dw', 'tw'] as const

export function RulesSummary({
  dict,
  scythes,
  onClose,
}: {
  dict: Dictionary | null
  scythes: boolean
  onClose(): void
}) {
  const twos = useMemo(() => (dict ? twoLetterWords(dict) : null), [dict])
  const groups = useMemo(() => letterGroups(), [])

  return (
    <Dialog
      titleId="rules-title"
      title={rulesTexts.title}
      onClose={onClose}
      className="rules-dialog"
    >
      <p className="dialog-text">{rulesTexts.intro}</p>
      <div className="dialog-actions rules-close">
        <button type="button" className="button button-primary" onClick={onClose}>
          {rulesTexts.close}
        </button>
      </div>
      <ol className="rules-points">
        {rulesTexts.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ol>
      {scythes ? (
        <>
          <h3 className="rules-heading rules-scythe-heading">
            <ScytheIcon className="rules-scythe-icon" />
            {rulesTexts.scytheHeading}
          </h3>
          <ul className="rules-scythe">
            {rulesTexts.scythePoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </>
      ) : null}
      <h3 className="rules-heading">{rulesTexts.lettersHeading}</h3>
      <p className="dialog-text">{rulesTexts.lettersLead}</p>
      <table className="rules-table">
        <thead>
          <tr>
            <th>{rulesTexts.valueHeading}</th>
            <th>{rulesTexts.tilesHeading}</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.value}>
              <td>{group.value}</td>
              <td>{group.entries.map((entry) => rulesTexts.letterCount(entry.label, entry.count)).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="rules-heading">{rulesTexts.premiumHeading}</h3>
      <p className="dialog-text">{rulesTexts.premiumLead}</p>
      <ul className="premium-list">
        {PREMIUM_ORDER.map((key) => {
          const premium = rulesTexts.premiums[key]
          return (
            <li key={key}>
              <span className={`swatch swatch-${key}`}>{premium.mark}</span>
              <span>
                <strong>{premium.title}</strong>
                <span className="premium-text">{premium.text}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <h3 className="rules-heading">{rulesTexts.twosHeading(twos ? twos.length : null)}</h3>
      <p className="dialog-text">{rulesTexts.twosLead}</p>
      {twos === null ? <p className="dialog-text">{rulesTexts.twosLoading}</p> : null}
      {twos !== null && twos.length === 0 ? <p className="dialog-text">{rulesTexts.twosEmpty}</p> : null}
      {twos !== null && twos.length > 0 ? (
        <div className="rules-twos">
          {twos.map((word) => (
            <span key={word}>{word}</span>
          ))}
        </div>
      ) : null}
    </Dialog>
  )
}

function twoLetterWords(dict: Dictionary): string[] {
  const letters = [...ALPHABET]
  const found: string[] = []
  for (const first of letters) {
    for (const second of letters) {
      const word = first + second
      if (dict.has(word)) found.push(word)
    }
  }
  return found
}

function letterGroups(): { value: number; entries: { label: string; count: number }[] }[] {
  const grouped = new Map<number, { tile: string; label: string; count: number }[]>()
  for (const tile of Object.keys(LETTER_VALUES)) {
    const value = LETTER_VALUES[tile] ?? 0
    const count = TILE_DISTRIBUTION[tile] ?? 0
    const label = tile === BLANK ? rulesTexts.blankName : tile
    const list = grouped.get(value) ?? []
    list.push({ tile, label, count })
    grouped.set(value, list)
  }
  const values = [...grouped.keys()].sort((a, b) => {
    if (a === 0) return 1
    if (b === 0) return -1
    return a - b
  })
  return values.map((value) => {
    const entries = (grouped.get(value) ?? [])
      .sort((a, b) => b.count - a.count || a.tile.localeCompare(b.tile, 'de'))
      .map((entry) => ({ label: entry.label, count: entry.count }))
    return { value, entries }
  })
}
