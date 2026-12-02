import { useState } from 'react'
import { applyMove, createEmptyBoard } from './engine/board.ts'
import type { Board } from './engine/types.ts'
import { PlayArea } from './ui/PlayArea.tsx'
import { createPlacement, recallAll, shuffleRack, toMove } from './ui/placement.ts'
import type { PlacementState } from './ui/placement.ts'

/** HAUS waagerecht über die Mitte, MAUS senkrecht durch das A gekreuzt. */
function demoBoard(): Board {
  return applyMove(createEmptyBoard(), {
    placements: [
      { row: 7, col: 6, letter: 'H', blank: false },
      { row: 7, col: 7, letter: 'A', blank: false },
      { row: 7, col: 8, letter: 'U', blank: false },
      { row: 7, col: 9, letter: 'S', blank: false },
      { row: 6, col: 7, letter: 'M', blank: false },
      { row: 8, col: 7, letter: 'U', blank: false },
      { row: 9, col: 7, letter: 'S', blank: false },
    ],
  })
}

const DEMO_BOARD = demoBoard()

export default function App() {
  const [placement, setPlacement] = useState<PlacementState>(() =>
    createPlacement(['E', 'R', 'N', 'S', 'T', '?', 'Ä']),
  )

  return (
    <main className="demo">
      <h1>Scrabble</h1>
      <p className="demo-hint">Stein antippen, dann auf ein freies Feld legen.</p>
      <PlayArea board={DEMO_BOARD} placement={placement} onPlacementChange={setPlacement} />
      <div className="demo-actions">
        <button type="button" onClick={() => setPlacement((current) => shuffleRack(current))}>
          Mischen
        </button>
        <button type="button" onClick={() => setPlacement((current) => recallAll(current))}>
          Zurücknehmen
        </button>
      </div>
      <p className="demo-move">{JSON.stringify(toMove(placement))}</p>
    </main>
  )
}
