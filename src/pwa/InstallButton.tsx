import { useEffect, useId, useRef, useState } from 'react'
import { usePwa } from './usePwa.ts'
import './pwa.css'

export function InstallButton() {
  const { canInstall, install, updateReady, applyUpdate, isStandalone, isIos } = usePwa()
  const [hintOpen, setHintOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const hintId = useId()
  const showIosHint = isIos && !isStandalone && !canInstall

  useEffect(() => {
    if (!hintOpen) return
    const onPointer = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setHintOpen(false)
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setHintOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [hintOpen])

  if (!canInstall && !updateReady && !showIosHint) return null

  return (
    <div className="pwa-install" ref={rootRef}>
      {updateReady ? (
        <button type="button" className="button pwa-update" onClick={applyUpdate}>
          Neue Version – jetzt laden
        </button>
      ) : null}
      {canInstall ? (
        <button type="button" className="button" onClick={() => void install()}>
          Installieren
        </button>
      ) : null}
      {showIosHint ? (
        <>
          <button
            type="button"
            className="button pwa-ios"
            aria-expanded={hintOpen}
            aria-controls={hintId}
            onClick={() => setHintOpen((open) => !open)}
          >
            Installieren
          </button>
          {hintOpen ? (
            <p className="pwa-popover" id={hintId} role="note">
              Teilen-Symbol antippen, dann „Zum Home-Bildschirm“.
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
