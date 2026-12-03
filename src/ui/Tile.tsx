import { LETTER_VALUES } from '../engine/board.ts'
import { SCYTHE } from '../engine/types.ts'
import { ScytheTile } from './ScytheTile.tsx'

export function Tile({
  letter,
  blank = false,
  pending = false,
  departing = false,
}: {
  letter: string
  /** Blanko: kein Punktwert. Ein gelegter Blanko zeigt den gewählten Buchstaben. */
  blank?: boolean
  pending?: boolean
  /** Blendet den Stein kurz aus, nachdem eine Sense ihn genommen hat. */
  departing?: boolean
}) {
  if (letter === SCYTHE) return <ScytheTile pending={pending} />
  const assigned = blank && letter !== '?'
  const points = blank ? undefined : LETTER_VALUES[letter]
  const className = [
    'tile',
    blank ? 'is-blank' : '',
    assigned ? 'is-assigned' : '',
    pending ? 'is-pending' : '',
    departing ? 'is-departing' : '',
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
