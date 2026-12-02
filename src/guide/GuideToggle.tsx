import { guideLabels } from './texts.ts'
import './guide.css'

export function GuideToggle({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange(enabled: boolean): void
}) {
  return (
    <button
      type="button"
      className={enabled ? 'guide-toggle is-on' : 'guide-toggle'}
      role="switch"
      aria-checked={enabled}
      data-tour="guide-toggle"
      onClick={() => onChange(!enabled)}
    >
      <span className="guide-toggle-label">{guideLabels.toggle}</span>
      <span className="guide-toggle-track" aria-hidden="true" />
    </button>
  )
}
