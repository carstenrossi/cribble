import { useEffect, useRef } from 'react'
import { ALPHABET } from '../engine/types.ts'
import type { Letter } from '../engine/types.ts'

const LETTERS = [...ALPHABET]

export function BlankDialog({
  onChoose,
  onCancel,
}: {
  onChoose(letter: Letter): void
  onCancel(): void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    dialogRef.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="blank-backdrop">
      <div
        className="blank-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="blank-dialog-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <h2 id="blank-dialog-title">Welcher Buchstabe soll der Blanko sein?</h2>
        <div className="blank-letters">
          {LETTERS.map((letter) => (
            <button key={letter} type="button" onClick={() => onChoose(letter)}>
              {letter}
            </button>
          ))}
        </div>
        <button type="button" className="blank-cancel" onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </div>
  )
}
