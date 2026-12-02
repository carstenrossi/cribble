import type { ReactNode } from 'react'
import { guideLabels } from './texts.ts'
import type { HintCopy } from './texts.ts'
import './guide.css'

export function GuidePanel({
  hint,
  onOpenRules,
  onStartTour,
  explanation,
  tip,
  className,
}: {
  hint: HintCopy
  onOpenRules(): void
  onStartTour(): void
  explanation?: ReactNode
  tip?: ReactNode
  className?: string
}) {
  const classes = ['panel', 'guide-panel', className].filter((part) => part).join(' ')
  return (
    <section className={classes} aria-labelledby="guide-heading">
      <h2 id="guide-heading">{guideLabels.panelTitle}</h2>
      <div className="guide-hint" aria-live="polite" aria-atomic="true">
        <p className="guide-hint-title">{hint.title}</p>
        <p className="guide-hint-text">{hint.text}</p>
      </div>
      {explanation ? <div className="guide-extra">{explanation}</div> : null}
      {tip ? <div className="guide-extra guide-extra-tip">{tip}</div> : null}
      <div className="guide-actions">
        <button type="button" className="button" onClick={onOpenRules}>
          {guideLabels.rules}
        </button>
        <button type="button" className="button button-quiet" onClick={onStartTour}>
          {guideLabels.startTour}
        </button>
      </div>
    </section>
  )
}
