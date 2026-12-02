import { Dialog } from './Dialog.tsx'

export function PassDialog({ onConfirm, onCancel }: { onConfirm(): void; onCancel(): void }) {
  return (
    <Dialog titleId="pass-title" title="Passen" onClose={onCancel}>
      <p className="dialog-text">Willst du passen? Du bekommst für diesen Zug keine Punkte.</p>
      <div className="dialog-actions">
        <button type="button" className="button button-primary" onClick={onConfirm}>
          Passen
        </button>
        <button type="button" className="button button-quiet" onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </Dialog>
  )
}
