import type { Premium } from '../engine/types.ts'
import type {
  RejectionExplanation,
  ScoreExplanation as ScoreModel,
  ScorePart,
  ScythePlan,
  TurnExplanation,
} from './explain.ts'
import { BLANK_CHIP_LABEL, PREMIUM_LABEL } from './texts.ts'
import './explain.css'

export function ScoreExplanation({
  explanation,
  compact = false,
}: {
  explanation: ScoreModel
  compact?: boolean
}) {
  const className = compact ? 'ex-score ex-compact' : 'ex-score'
  return (
    <div className={className}>
      {explanation.words.map((word, index) => (
        <div className="ex-word" key={`${word.word}-${index}`}>
          <div className="ex-chips" aria-hidden="true">
            {word.parts.map((part, partIndex) => (
              <ScoreChip key={partIndex} part={part} />
            ))}
          </div>
          <p className="ex-sentence">{word.sentence}</p>
        </div>
      ))}
      {explanation.bonus !== null ? <p className="ex-bonus">{explanation.bonus}</p> : null}
      <p className="ex-summary">{explanation.summary}</p>
    </div>
  )
}

export function RejectionCard({ explanation }: { explanation: RejectionExplanation }) {
  return (
    <section className="ex-card">
      <h3 className="ex-title">{explanation.title}</h3>
      <p className="ex-text">{explanation.text}</p>
      <p className="ex-tip">
        <span className="ex-tip-label">Tipp: </span>
        {explanation.tip}
      </p>
    </section>
  )
}

export function ScythePlanCard({ plan }: { plan: ScythePlan }) {
  return (
    <section className="ex-card">
      <h3 className="ex-title">{plan.title}</h3>
      {plan.paragraphs.map((paragraph) => (
        <p className="ex-text" key={paragraph}>
          {paragraph}
        </p>
      ))}
      {plan.items.length > 0 ? (
        <ul className="ex-list">
          {plan.items.map((item, index) => (
            <li key={`${item}-${index}`}>{item}</li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

export function TurnCard({ explanation }: { explanation: TurnExplanation }) {
  return (
    <section className="ex-card">
      <h3 className="ex-title">{explanation.title}</h3>
      <p className="ex-text">{explanation.text}</p>
      {explanation.score !== null ? <ScoreExplanation explanation={explanation.score} compact /> : null}
    </section>
  )
}

function ScoreChip({ part }: { part: ScorePart }) {
  const classes = ['ex-chip']
  if (!part.isNew) classes.push('ex-chip-old')
  if (part.blank) classes.push('ex-chip-blank')
  if (part.premium !== null) classes.push(premiumClass(part.premium))
  return (
    <span className={classes.join(' ')}>
      {part.premium !== null ? <span className="ex-chip-mark">{PREMIUM_LABEL[part.premium]}</span> : null}
      <span className="ex-chip-letter">{part.letter}</span>
      {part.blank ? <span className="ex-chip-blank-label">{BLANK_CHIP_LABEL}</span> : null}
      <span className="ex-chip-value">{part.value}</span>
    </span>
  )
}

function premiumClass(premium: Premium): string {
  if (premium === 'DL') return 'ex-chip-dl'
  if (premium === 'TL') return 'ex-chip-tl'
  if (premium === 'DW') return 'ex-chip-dw'
  return 'ex-chip-tw'
}
