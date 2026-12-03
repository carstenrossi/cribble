import type { TipState } from './useTip.ts'
import type { TipView } from './tip.ts'
import { tipLabels } from './texts.ts'
import './explain.css'

export function TipCard({
  canAsk,
  state,
  view,
  none,
  scytheNote = null,
  scytheCompare = null,
  onRequest,
  onMore,
  onPlace,
  onClose,
}: {
  canAsk: boolean
  state: TipState
  view: TipView | null
  none: { title: string; text: string } | null
  /** Zeile, wenn eine Sense mit mindestens einem Ziel auf der Bank liegt. */
  scytheNote?: string | null
  /** Vergleich auf Stufe 3. */
  scytheCompare?: string | null
  onRequest(): void
  onMore(): void
  onPlace(): void
  onClose(): void
}) {
  if (!canAsk) return null

  if (state.status === 'loading') {
    return (
      <p className="guide-tip-status" role="status">
        {tipLabels.searching}
      </p>
    )
  }

  if (state.status === 'error') {
    return (
      <section className="ex-card guide-tip">
        <p className="ex-text">{tipLabels.error}</p>
        <button type="button" className="button" onClick={onRequest}>
          {tipLabels.ask}
        </button>
      </section>
    )
  }

  if (state.status === 'none' && none) {
    return (
      <section className="ex-card guide-tip">
        <h3 className="ex-title">{none.title}</h3>
        <p className="ex-text">{none.text}</p>
        <button type="button" className="button button-quiet" onClick={onClose}>
          {tipLabels.close}
        </button>
      </section>
    )
  }

  if (state.status === 'ready' && view) {
    return (
      <section className="ex-card guide-tip" aria-live="polite">
        <h3 className="ex-title">{view.title}</h3>
        <p className="ex-text">{view.text}</p>
        {scytheNote ? <p className="ex-text guide-tip-scythe">{scytheNote}</p> : null}
        {view.stage === 3 && scytheCompare ? (
          <p className="ex-text guide-tip-scythe">{scytheCompare}</p>
        ) : null}
        {view.stage === 3 ? <p className="guide-tip-note">{tipLabels.notBest}</p> : null}
        {view.stage === 3 ? <p className="ex-text">{tipLabels.placeNote}</p> : null}
        <div className="guide-tip-actions">
          {view.stage < 3 ? (
            <button type="button" className="button" onClick={onMore}>
              {tipLabels.more}
            </button>
          ) : (
            <button type="button" className="button button-primary" onClick={onPlace}>
              {tipLabels.place}
            </button>
          )}
          <button type="button" className="button button-quiet" onClick={onClose}>
            {tipLabels.close}
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="ex-card guide-tip">
      <button type="button" className="button" onClick={onRequest}>
        {tipLabels.ask}
      </button>
      <p className="ex-text guide-tip-intro">{tipLabels.intro}</p>
      {scytheNote ? <p className="ex-text guide-tip-scythe">{scytheNote}</p> : null}
    </section>
  )
}
