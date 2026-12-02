// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { buildTrie } from '../engine/trie.ts'
import { RulesSummary } from './RulesSummary.tsx'

afterEach(() => {
  cleanup()
})

describe('RulesSummary', () => {
  it('berechnet die Zwei-Buchstaben-Wörter aus dem Wörterbuch', () => {
    const dict = buildTrie(['AN', 'ZU', 'HAUS', 'QI', 'AA'])
    let closed = false
    render(
      <RulesSummary
        dict={dict}
        onClose={() => {
          closed = true
        }}
      />,
    )
    const words = [...document.querySelectorAll('.rules-twos span')].map((node) => node.textContent)
    expect(words).toEqual(['AA', 'AN', 'QI', 'ZU'])
    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toContain('E × 15')
    expect(dialog.textContent).toContain('Joker × 2')
    expect(dialog.textContent).toContain('2B')
    expect(dialog.textContent).toContain('3W')
    const points = document.querySelectorAll('.rules-points li')
    expect(points.length).toBeGreaterThanOrEqual(8)
    expect(points.length).toBeLessThanOrEqual(10)
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(closed).toBe(true)
  })

  it('sagt, wenn die Wortliste noch fehlt', () => {
    render(<RulesSummary dict={null} onClose={() => {}} />)
    expect(screen.getByText('Die Wortliste ist noch nicht geladen.')).toBeTruthy()
    expect(document.querySelector('.rules-twos')).toBeNull()
  })
})
