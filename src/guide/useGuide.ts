import { useCallback, useEffect, useRef, useState } from 'react'
import { tourStepsFor } from './texts.ts'

export const GUIDE_STORAGE_KEY = 'cribble.guide.v1'
export const TOUR_STORAGE_KEY = 'cribble.tour.v1'

export interface GuideController {
  enabled: boolean
  setEnabled(enabled: boolean): void
  tourStep: number | null
  startTour(): void
  nextStep(): void
  prevStep(): void
  endTour(): void
  tourSeen: boolean
}

function resolveStorage(storage: Storage | undefined): Storage {
  return storage ?? window.localStorage
}

function readItem(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function writeItem(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value)
  } catch {
    // Privater Modus oder voller Speicher: der Guide läuft trotzdem.
  }
}

function readEnabled(storage: Storage | undefined): boolean {
  return readItem(resolveStorage(storage), GUIDE_STORAGE_KEY) !== '0'
}

function readTourSeen(storage: Storage | undefined): boolean {
  return readItem(resolveStorage(storage), TOUR_STORAGE_KEY) === '1'
}

export function useGuide(storage?: Storage, options?: { scythes?: boolean }): GuideController {
  const storageRef = useRef(storage)
  storageRef.current = storage
  const scythesRef = useRef(options?.scythes === true)
  scythesRef.current = options?.scythes === true

  const [enabled, setEnabledState] = useState(() => readEnabled(storage))
  const [tourSeen, setTourSeen] = useState(() => readTourSeen(storage))
  const [tourStep, setTourStep] = useState<number | null>(null)
  const tourStepRef = useRef<number | null>(tourStep)
  tourStepRef.current = tourStep

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next)
    writeItem(resolveStorage(storageRef.current), GUIDE_STORAGE_KEY, next ? '1' : '0')
    if (!next) setTourStep(null)
  }, [])

  const endTour = useCallback(() => {
    setTourStep(null)
    setTourSeen(true)
    writeItem(resolveStorage(storageRef.current), TOUR_STORAGE_KEY, '1')
  }, [])

  const startTour = useCallback(() => {
    setTourStep(0)
  }, [])

  const nextStep = useCallback(() => {
    const current = tourStepRef.current
    if (current === null) return
    const total = tourStepsFor({ scythes: scythesRef.current }).length
    if (current >= total - 1) {
      endTour()
      return
    }
    setTourStep(current + 1)
  }, [endTour])

  const prevStep = useCallback(() => {
    setTourStep((current) => {
      if (current === null || current <= 0) return current
      return current - 1
    })
  }, [])

  return { enabled, setEnabled, tourStep, startTour, nextStep, prevStep, endTour, tourSeen }
}

/**
 * Startet die Tour erst, wenn das Spiel bereit ist und der Dialog
 * „Neues Spiel“ zu ist. Ein Frame Verzögerung, damit der Dialog den
 * ersten Ready-Zustand noch öffnen kann.
 */
export function useAutoTour(input: {
  enabled: boolean
  tourSeen: boolean
  tourStep: number | null
  startTour(): void
  status: 'loading' | 'ready' | 'error'
  newGameOpen: boolean
}): void {
  const [gate, setGate] = useState(false)
  const { enabled, tourSeen, tourStep, startTour, status, newGameOpen } = input

  useEffect(() => {
    if (status === 'ready') setGate(true)
  }, [status])

  useEffect(() => {
    if (!gate || !enabled || tourSeen || tourStep !== null) return
    if (status !== 'ready' || newGameOpen) return
    startTour()
  }, [gate, enabled, tourSeen, tourStep, startTour, status, newGameOpen])
}
