import { describe, expect, it } from 'vitest'
import type { FormedWord, RejectionReason } from '../engine/types.ts'
import { rejectionMessage, scytheBlockMessage } from './messages.ts'

function word(text: string): FormedWord {
  return { text, direction: 'across', cells: [] }
}

const reasons: RejectionReason[] = [
  { code: 'NO_TILES' },
  { code: 'OCCUPIED', cells: [{ row: 0, col: 0 }] },
  { code: 'NOT_IN_LINE' },
  { code: 'GAP', cells: [{ row: 1, col: 1 }] },
  { code: 'FIRST_MOVE_CENTER' },
  { code: 'SINGLE_TILE_FIRST_MOVE' },
  { code: 'NOT_CONNECTED' },
  { code: 'INVALID_WORD', words: [word('HAUX')] },
  { code: 'TILES_NOT_IN_RACK' },
  { code: 'BAG_TOO_SMALL' },
  { code: 'GAME_OVER' },
]

describe('rejectionMessage', () => {
  it.each(reasons)('$code ergibt einen Satz', (reason) => {
    const message = rejectionMessage(reason)
    expect(message.endsWith('.')).toBe(true)
    expect(message.length).toBeGreaterThan(8)
  })

  it('nennt ein unbekanntes Wort', () => {
    expect(rejectionMessage({ code: 'INVALID_WORD', words: [word('HAUX')] })).toBe(
      '‚HAUX‘ steht nicht in der Wortliste.',
    )
  })

  it('nennt die drei Sperrgründe einer Sense', () => {
    expect(scytheBlockMessage('ALREADY_CUT')).toBe('Schon gesenst.')
    expect(scytheBlockMessage('NOTHING_TO_REMOVE')).toBe(
      'Jeder Stein steckt auch in einem anderen Wort.',
    )
    expect(scytheBlockMessage('BREAKS_BOARD')).toBe(
      'Danach hinge das Brett nicht mehr zusammen oder es blieben Buchstabenreste, die kein Wort sind.',
    )
  })

  it('nennt mehrere unbekannte Wörter', () => {
    const message = rejectionMessage({ code: 'INVALID_WORD', words: [word('HAUX'), word('QUOX')] })
    expect(message).toContain('HAUX')
    expect(message).toContain('QUOX')
    expect(message).toContain('und')
    expect(message.endsWith('.')).toBe(true)
  })
})
