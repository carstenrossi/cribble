import { useState } from 'react'
import type { Difficulty } from '../engine/types.ts'
import { Dialog } from './Dialog.tsx'

const OPTIONS: { id: Difficulty; label: string; text: string }[] = [
  {
    id: 'easy',
    label: 'Leicht',
    text: 'Der Computer spielt einen Zug aus dem Mittelfeld, nicht den besten.',
  },
  {
    id: 'medium',
    label: 'Mittel',
    text: 'Der Computer wählt aus dem besten Drittel der Züge.',
  },
  {
    id: 'hard',
    label: 'Schwer',
    text: 'Der Computer spielt den punktbesten Zug.',
  },
]

export function NewGameDialog({
  initialDifficulty,
  warn,
  onStart,
  onClose,
}: {
  initialDifficulty: Difficulty
  warn: boolean
  onStart(difficulty: Difficulty): void
  onClose(): void
}) {
  const [choice, setChoice] = useState<Difficulty>(initialDifficulty)

  return (
    <Dialog titleId="new-game-title" title="Neues Spiel" onClose={onClose}>
      <fieldset className="difficulty">
        <legend>Wie stark soll der Computer spielen?</legend>
        {OPTIONS.map((option) => (
          <label key={option.id} className={choice === option.id ? 'is-selected' : undefined}>
            <input
              type="radio"
              name="difficulty"
              value={option.id}
              checked={choice === option.id}
              onChange={() => setChoice(option.id)}
            />
            <span className="difficulty-label">{option.label}</span>
            <span className="difficulty-text">{option.text}</span>
          </label>
        ))}
      </fieldset>
      {warn ? <p className="dialog-warn">Der aktuelle Spielstand geht verloren.</p> : null}
      <div className="dialog-actions">
        <button type="button" className="button button-primary" onClick={() => onStart(choice)}>
          Spiel beginnen
        </button>
        <button type="button" className="button button-quiet" onClick={onClose}>
          Abbrechen
        </button>
      </div>
    </Dialog>
  )
}
