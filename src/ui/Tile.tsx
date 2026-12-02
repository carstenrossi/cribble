import { LETTER_VALUES } from '../engine/board.ts'

export function Tile({
  letter,
  blank = false,
  pending = false,
}: {
  letter: string
  /** Blanko: kein Punktwert. Ein gelegter Blanko zeigt den gewählten Buchstaben. */
  blank?: boolean
  pending?: boolean
}) {
  const assigned = blank && letter !== '?'
  const points = blank ? undefined : LETTER_VALUES[letter]
  const className = [
    'tile',
    blank ? 'is-blank' : '',
    assigned ? 'is-assigned' : '',
    pending ? 'is-pending' : '',
  ]
    .filter((part) => part !== '')
    .join(' ')

  return (
    <span className={className} aria-hidden="true">
      <span className="tile-letter">{letter}</span>
      {typeof points === 'number' && points > 0 ? (
        <span className="tile-value">{points}</span>
      ) : null}
    </span>
  )
}
