import type { ScytheOptions } from '../engine/types.ts'
import { scytheBlockMessage } from './messages.ts'

export function ScytheBar({ options, onCancel }: { options: ScytheOptions; onCancel(): void }) {
  const open = options.targets.length > 0
  return (
    <div className="scythe-bar" role="status">
      <p>{open ? 'Sense: Wähle ein Wort des Computers.' : 'Gerade lässt sich kein Wort sensen.'}</p>
      {!open && options.blocked.length > 0 ? (
        <ul className="scythe-blocked">
          {options.blocked.map((item) => (
            <li key={item.targetIndex}>
              <span className="scythe-blocked-word">{item.word}</span>
              {': '}
              {scytheBlockMessage(item.why)}
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="button" onClick={onCancel}>
        Abbrechen
      </button>
    </div>
  )
}
