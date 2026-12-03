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
        scythes={false}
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
    expect(dialog.textContent).not.toContain('Die Sense')
    expect(document.querySelector('.rules-scythe')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(closed).toBe(true)
  })

  it('sagt, wenn die Wortliste noch fehlt', () => {
    render(<RulesSummary dict={null} scythes={false} onClose={() => {}} />)
    expect(screen.getByText('Die Wortliste ist noch nicht geladen.')).toBeTruthy()
    expect(document.querySelector('.rules-twos')).toBeNull()
  })

  it('zeigt den Abschnitt zur Sense nur in Spielen mit Sensen', () => {
    const { unmount } = render(<RulesSummary dict={null} scythes onClose={() => {}} />)
    const items = [...document.querySelectorAll('.rules-scythe li')].map((node) => node.textContent)
    expect(screen.getByRole('heading', { name: 'Die Sense' })).toBeTruthy()
    expect(document.querySelector('.rules-scythe-icon')).not.toBeNull()
    expect(items.length).toBeGreaterThanOrEqual(4)
    expect(items.length).toBeLessThanOrEqual(5)
    expect(items.join(' ')).toContain('nicht legen')
    expect(items.join(' ')).toContain('nur in diesem Zug')
    expect(items.join(' ')).toContain('zurück in den Beutel')
    expect(items.join(' ')).toContain('nur einmal')
    expect(items.join(' ')).toContain('Leicht')
    unmount()

    render(<RulesSummary dict={null} scythes={false} onClose={() => {}} />)
    expect(screen.queryByRole('heading', { name: 'Die Sense' })).toBeNull()
    expect(document.querySelector('.rules-scythe')).toBeNull()
  })
})
