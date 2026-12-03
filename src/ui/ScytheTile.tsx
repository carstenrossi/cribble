/** Schlichtes Sensen-Symbol: geschwungenes Blatt und Stiel. */
export function ScytheIcon({ className = 'scythe-icon' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      <path
        d="M16 43.5 29.5 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      <path
        d="M29.6 18.2c4.2-6.4 1.2-13.2-8.4-14.4-2.2 3.6-.6 7.2 2.2 9.6-3.6.4-7.2 2.2-9.2 5.2 5.2-1.6 10.6-1.4 15.4-.4z"
        fill="currentColor"
      />
    </svg>
  )
}

export function ScytheTile({ pending = false }: { pending?: boolean }) {
  const className = pending ? 'tile tile-scythe is-pending' : 'tile tile-scythe'
  return (
    <span className={className} role="img" aria-label="Sense">
      <ScytheIcon />
    </span>
  )
}
