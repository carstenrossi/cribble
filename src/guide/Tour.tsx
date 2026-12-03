import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { guideLabels, tourStepsFor } from './texts.ts'
import './guide.css'

const PAD = 10
const GAP = 12
const SPOT_PAD = 6

export interface Rect {
  top: number
  left: number
  width: number
  height: number
}

export function placeTourCard(
  target: Rect | null,
  card: { width: number; height: number },
  viewport: { width: number; height: number },
): { top: number; left: number } {
  const { width: vw, height: vh } = viewport

  const clamp = (top: number, left: number) => ({
    top: clampNum(top, PAD, vh - card.height - PAD),
    left: clampNum(left, PAD, vw - card.width - PAD),
  })

  if (!target || target.width <= 0 || target.height <= 0 || vw <= 0 || vh <= 0) {
    return clamp((vh - card.height) / 2, (vw - card.width) / 2)
  }

  const raw = [
    { top: target.top + target.height + GAP, left: alignStart(target.left, card.width, vw) },
    { top: target.top - card.height - GAP, left: alignStart(target.left, card.width, vw) },
    { top: alignStart(target.top, card.height, vh), left: target.left + target.width + GAP },
    { top: alignStart(target.top, card.height, vh), left: target.left - card.width - GAP },
  ]

  let best = clamp((vh - card.height) / 2, (vw - card.width) / 2)
  let bestArea = overlapArea(box(best, card), target)
  for (const pos of raw) {
    const clamped = clamp(pos.top, pos.left)
    const area = overlapArea(box(clamped, card), target)
    const fits =
      clamped.top >= PAD - 0.5 &&
      clamped.left >= PAD - 0.5 &&
      clamped.top + card.height <= vh - PAD + 0.5 &&
      clamped.left + card.width <= vw - PAD + 0.5
    if (fits && area === 0) return clamped
    if (area < bestArea) {
      best = clamped
      bestArea = area
    }
  }
  return best
}

export function Tour({
  step,
  scythes = false,
  onNext,
  onPrev,
  onEnd,
}: {
  step: number
  /** Spiele mit Sensen haben einen Schritt mehr. */
  scythes?: boolean
  onNext(): void
  onPrev(): void
  onEnd(): void
}) {
  const steps = tourStepsFor({ scythes })
  const current = steps[step] ?? steps[0]
  const last = step >= steps.length - 1
  const cardRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const [layout, setLayout] = useState<{ top: number; left: number; spot: Rect | null }>({
    top: PAD,
    left: PAD,
    spot: null,
  })

  function goForward() {
    if (last) onEnd()
    else onNext()
  }

  useLayoutEffect(() => {
    const targetName = current?.target ?? null

    // Gescrollt wird nur einmal je Schritt. Würde auch das Scroll-Ereignis selbst
    // wieder scrollen, könnten sich Ziel und Karte endlos gegenseitig verschieben.
    function measure(scrollToTarget: boolean) {
      const card = cardRef.current
      const vw = window.innerWidth || document.documentElement.clientWidth || 800
      const vh = window.innerHeight || document.documentElement.clientHeight || 600
      if (card && scrollToTarget) card.style.maxHeight = `${Math.max(120, vh - PAD * 2)}px`
      const element = targetElement(targetName)
      if (scrollToTarget && element && card) makeRoom(element, card, vw, vh)
      const spot = measureSpot(element, vw, vh)
      const width = card?.offsetWidth || Math.min(352, vw - PAD * 2)
      const height = card?.offsetHeight || 200
      const placed = placeTourCard(spot, { width, height }, { width: vw, height: vh })
      setLayout((prev) => {
        if (prev.top === placed.top && prev.left === placed.left && sameRect(prev.spot, spot)) {
          return prev
        }
        return { top: placed.top, left: placed.left, spot }
      })
    }
    const update = () => measure(false)

    measure(true)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    const element = targetElement(targetName)
    let observer: ResizeObserver | null = null
    if (element && typeof ResizeObserver === 'function') {
      observer = new ResizeObserver(update)
      observer.observe(element)
    }
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
      observer?.disconnect()
    }
  }, [current?.target, current?.title, step, scythes])

  useEffect(() => {
    nextRef.current?.focus()
  }, [step])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onEnd()
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        if (last) onEnd()
        else onNext()
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onPrev()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [last, onEnd, onNext, onPrev])

  if (!current) return null

  return (
    <div className="tour-root" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <TourShade spot={layout.spot} target={current.target} />
      <div
        className="tour-card"
        ref={cardRef}
        style={{ top: layout.top, left: layout.left }}
      >
        <p className="tour-kicker">{guideLabels.step(step + 1, steps.length)}</p>
        <h2 id="tour-title">{current.title}</h2>
        <p className="tour-text">{current.text}</p>
        <div className="tour-actions">
          <button type="button" className="button button-quiet" onClick={onEnd}>
            {guideLabels.skip}
          </button>
          <span className="tour-nav">
            <button type="button" className="button" onClick={onPrev} disabled={step <= 0}>
              {guideLabels.back}
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={goForward}
              ref={nextRef}
            >
              {last ? guideLabels.done : guideLabels.next}
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}

function TourShade({ spot, target }: { spot: Rect | null; target: string | null }) {
  if (!spot) return <div className="tour-shade tour-shade-full" />
  const bottom = spot.top + spot.height
  const right = spot.left + spot.width
  return (
    <>
      <div className="tour-shade" style={{ top: 0, left: 0, right: 0, height: Math.max(0, spot.top) }} />
      <div className="tour-shade" style={{ top: bottom, left: 0, right: 0, bottom: 0 }} />
      <div
        className="tour-shade"
        style={{ top: spot.top, left: 0, width: Math.max(0, spot.left), height: spot.height }}
      />
      <div className="tour-shade" style={{ top: spot.top, left: right, right: 0, height: spot.height }} />
      <div
        className="tour-spot"
        data-tour-spot={target ?? ''}
        style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }}
      />
    </>
  )
}

/** Schiebt das Ziel, bis die Karte daneben Platz hat, ohne es zu verdecken. */
function makeRoom(element: HTMLElement, card: HTMLElement, vw: number, vh: number): void {
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const width = card.offsetWidth || Math.min(352, vw - PAD * 2)
  const height = card.offsetHeight || 200
  const spot = measureSpot(element, vw, vh)
  const placed = placeTourCard(spot, { width, height }, { width: vw, height: vh })
  const clear =
    spot !== null && overlapArea(box(placed, { width, height }), domRect(rect)) === 0
  const visible = rect.bottom > 48 && rect.top < vh - 48 && rect.right > 0 && rect.left < vw
  if (clear && visible) return

  const beside =
    rect.left >= width + GAP + PAD || vw - rect.right >= width + GAP + PAD
  if (beside) {
    if (rect.top < PAD) scrollVertically(element, rect.top - PAD)
    else if (rect.bottom > vh - PAD) scrollVertically(element, rect.bottom - (vh - PAD))
    return
  }

  let cardHeight = height
  const room = vh - rect.height - GAP - PAD * 2
  if (room >= 160 && cardHeight > room) {
    card.style.maxHeight = `${Math.floor(room)}px`
    cardHeight = card.offsetHeight || room
  }
  let desiredBottom = vh - cardHeight - GAP - PAD
  const minVisible = 72
  if (desiredBottom < minVisible) {
    const cap = Math.max(150, vh - GAP - PAD * 2 - minVisible)
    card.style.maxHeight = `${Math.floor(cap)}px`
    cardHeight = card.offsetHeight || cap
    desiredBottom = vh - cardHeight - GAP - PAD
  }
  scrollVertically(element, rect.bottom - desiredBottom)
}

function measureSpot(element: HTMLElement | null, vw: number, vh: number): Rect | null {
  if (!element) return null
  const rect = element.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  const top = Math.max(4, rect.top - SPOT_PAD)
  const left = Math.max(4, rect.left - SPOT_PAD)
  const right = Math.min(vw - 4, rect.right + SPOT_PAD)
  const bottom = Math.min(vh - 4, rect.bottom + SPOT_PAD)
  const width = right - left
  const height = bottom - top
  if (width <= 0 || height <= 0) return null
  return { top, left, width, height }
}

function scrollVertically(element: HTMLElement, dy: number): void {
  if (Math.abs(dy) < 2) return
  const before = element.getBoundingClientRect().top
  window.scrollBy(0, dy)
  if (Math.abs(element.getBoundingClientRect().top - before) > 1) return
  let node: HTMLElement | null = element.parentElement
  while (node) {
    const style = getComputedStyle(node)
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) {
      node.scrollTop += dy
      if (Math.abs(element.getBoundingClientRect().top - before) > 1) return
    }
    node = node.parentElement
  }
}

function domRect(rect: DOMRect): Rect {
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
}

function targetElement(name: string | null): HTMLElement | null {
  if (!name) return null
  const element = document.querySelector(`[data-tour="${name}"]`)
  return element instanceof HTMLElement ? element : null
}

function alignStart(start: number, size: number, limit: number): number {
  return clampNum(start, PAD, limit - size - PAD)
}

function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  if (max < min) return min
  return Math.min(Math.max(value, min), max)
}

function box(pos: { top: number; left: number }, card: { width: number; height: number }): Rect {
  return { top: pos.top, left: pos.left, width: card.width, height: card.height }
}

function overlapArea(a: Rect, b: Rect): number {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top)
  if (width <= 0 || height <= 0) return 0
  return width * height
}

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}
