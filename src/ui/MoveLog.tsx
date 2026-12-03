import { useEffect, useRef } from 'react'
import type { GameState, TurnRecord } from '../engine/types.ts'

export function MoveLog({ history }: { history: GameState['history'] }) {
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    list.scrollTop = list.scrollHeight
  }, [history])

  return (
    <section className="panel move-log" data-tour="log">
      <h2>Protokoll</h2>
      {history.length === 0 ? (
        <p className="log-empty">Noch kein Zug.</p>
      ) : (
        <ul className="log-list" ref={listRef}>
          {history.map((record, index) => (
            <li key={index}>{turnText(record)}</li>
          ))}
        </ul>
      )}
    </section>
  )
}

function turnText(record: TurnRecord): string {
  if (record.type === 'pass') {
    return record.player === 'human' ? 'Du passt' : 'Computer passt'
  }
  if (record.type === 'exchange') {
    const noun = record.count === 1 ? 'Stein' : 'Steine'
    if (record.player === 'human') return `Du tauschst ${record.count} ${noun}`
    return `Computer tauscht ${record.count} ${noun}`
  }
  if (record.type === 'scythe') {
    const who = record.player === 'human' ? 'Du senst' : 'Computer senst'
    return `${who} ${record.word} (−${record.penalty})`
  }
  const words = record.score.words.map((word) => word.text).join(', ')
  const bonus = record.score.bingoBonus > 0 ? `, Bonus ${record.score.bingoBonus}` : ''
  const who = record.player === 'human' ? 'Du' : 'Computer'
  const cut = record.scythed ? ', gesenst' : ''
  return `${who}: ${words} (+${record.score.total}${bonus}${cut})`
}
