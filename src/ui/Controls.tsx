import type { RejectionReason } from '../engine/types.ts'
import { rejectionMessage } from './messages.ts'
import type { MovePreview } from './useGame.ts'

export function Controls({
  preview,
  lastRejection,
  canConfirm,
  canRecall,
  canShuffle,
  canPass,
  canExchange,
  exchangeTitle,
  scytheHint = false,
  onConfirm,
  onRecall,
  onShuffle,
  onExchange,
  onPass,
}: {
  preview: MovePreview
  lastRejection: RejectionReason | null
  canConfirm: boolean
  canRecall: boolean
  canShuffle: boolean
  canPass: boolean
  canExchange: boolean
  exchangeTitle?: string
  /** Kurzer Hinweis, solange der Mensch eine Sense hat und der Modus aus ist. */
  scytheHint?: boolean
  onConfirm(): void
  onRecall(): void
  onShuffle(): void
  onExchange(): void
  onPass(): void
}) {
  return (
    <div className="actions" data-tour="actions">
      {scytheHint ? (
        <p className="scythe-hint">Du hast eine Sense. Sie gilt nur in diesem Zug — tippe sie an.</p>
      ) : null}
      <div className="actions-buttons">
        <button type="button" className="button button-primary" disabled={!canConfirm} onClick={onConfirm}>
          {confirmLabel(preview)}
        </button>
        <button type="button" className="button" disabled={!canRecall} onClick={onRecall}>
          Zurücknehmen
        </button>
        <button type="button" className="button" disabled={!canShuffle} onClick={onShuffle}>
          Mischen
        </button>
        <span className="button-wrap" title={exchangeTitle}>
          <button
            type="button"
            className="button"
            disabled={!canExchange}
            title={exchangeTitle}
            onClick={onExchange}
          >
            Tauschen
          </button>
        </span>
        <button type="button" className="button" disabled={!canPass} onClick={onPass}>
          Passen
        </button>
      </div>
      <Preview preview={preview} lastRejection={lastRejection} />
    </div>
  )
}

/** „Legen“, bei gültigem Zug mit den Punkten: „Legen · 8 Punkte“. */
function confirmLabel(preview: MovePreview): string {
  if (preview.kind !== 'valid') return 'Legen'
  const points = preview.score.total
  return `Legen · ${points} ${points === 1 ? 'Punkt' : 'Punkte'}`
}

function Preview({
  preview,
  lastRejection,
}: {
  preview: MovePreview
  lastRejection: RejectionReason | null
}) {
  if (lastRejection) {
    return (
      <p className="preview is-alert" role="alert">
        {rejectionMessage(lastRejection)}
      </p>
    )
  }
  if (preview.kind === 'valid') {
    const words = preview.words.map((word) => word.text).join(', ')
    const bonus =
      preview.score.bingoBonus > 0 ? `, inklusive ${preview.score.bingoBonus} Bonus` : ''
    // Die Punkte stehen im Knopf „Legen“. Hier bleiben die Wörter und der Bonus.
    return (
      <p className="preview is-valid">
        {words}
        {bonus}
      </p>
    )
  }
  if (preview.kind === 'invalid') {
    return <p className="preview is-invalid">{rejectionMessage(preview.reason)}</p>
  }
  return null
}
