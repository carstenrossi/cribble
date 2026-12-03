// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { tourSteps, tourStepsFor } from './texts.ts'
import { GUIDE_STORAGE_KEY, TOUR_STORAGE_KEY, useGuide } from './useGuide.ts'

afterEach(() => {
  cleanup()
})

function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear() {
      items.clear()
    },
    getItem(key: string) {
      return items.get(key) ?? null
    },
    key(index: number) {
      return [...items.keys()][index] ?? null
    },
    removeItem(key: string) {
      items.delete(key)
    },
    setItem(key: string, value: string) {
      items.set(key, value)
    },
  }
}

describe('useGuide', () => {
  it('ist beim ersten Start an und die Tour ungesehen', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useGuide(storage))
    expect(result.current.enabled).toBe(true)
    expect(result.current.tourSeen).toBe(false)
    expect(result.current.tourStep).toBeNull()
    expect(storage.getItem(GUIDE_STORAGE_KEY)).toBeNull()
  })

  it('liest Schalter und gesehene Tour aus dem Speicher', () => {
    const storage = memoryStorage()
    storage.setItem(GUIDE_STORAGE_KEY, '0')
    storage.setItem(TOUR_STORAGE_KEY, '1')
    const { result } = renderHook(() => useGuide(storage))
    expect(result.current.enabled).toBe(false)
    expect(result.current.tourSeen).toBe(true)
  })

  it('speichert den Schalter', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useGuide(storage))
    act(() => result.current.setEnabled(false))
    expect(result.current.enabled).toBe(false)
    expect(storage.getItem(GUIDE_STORAGE_KEY)).toBe('0')

    const again = renderHook(() => useGuide(storage))
    expect(again.result.current.enabled).toBe(false)
    act(() => again.result.current.setEnabled(true))
    expect(storage.getItem(GUIDE_STORAGE_KEY)).toBe('1')
    expect(again.result.current.enabled).toBe(true)
  })

  it('blättert durch die Tour und merkt sich das Ende', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useGuide(storage))
    act(() => result.current.startTour())
    expect(result.current.tourStep).toBe(0)
    act(() => result.current.nextStep())
    expect(result.current.tourStep).toBe(1)
    act(() => result.current.prevStep())
    expect(result.current.tourStep).toBe(0)
    act(() => result.current.prevStep())
    expect(result.current.tourStep).toBe(0)
    act(() => result.current.nextStep())
    expect(result.current.tourSeen).toBe(false)

    for (let index = result.current.tourStep ?? 0; index < tourSteps.length; index += 1) {
      act(() => result.current.nextStep())
    }
    expect(result.current.tourStep).toBeNull()
    expect(result.current.tourSeen).toBe(true)
    expect(storage.getItem(TOUR_STORAGE_KEY)).toBe('1')
  })

  it('beendet die Tour und lässt sie danach neu starten', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useGuide(storage))
    act(() => {
      result.current.startTour()
      result.current.nextStep()
      result.current.endTour()
    })
    expect(result.current.tourStep).toBeNull()
    expect(result.current.tourSeen).toBe(true)
    act(() => result.current.startTour())
    expect(result.current.tourStep).toBe(0)
    expect(result.current.tourSeen).toBe(true)
  })

  it('zählt die Schritte ohne Sensen und beendet beim letzten', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useGuide(storage))
    const total = tourStepsFor({ scythes: false }).length
    expect(total).toBe(tourSteps.length)
    act(() => result.current.startTour())
    for (let index = 0; index < total; index += 1) {
      expect(result.current.tourStep).toBe(index)
      act(() => result.current.nextStep())
    }
    expect(result.current.tourStep).toBeNull()
    expect(result.current.tourSeen).toBe(true)
  })

  it('zählt mit Sensen einen Schritt mehr und beendet erst danach', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useGuide(storage, { scythes: true }))
    const total = tourStepsFor({ scythes: true }).length
    expect(total).toBe(tourSteps.length + 1)
    act(() => result.current.startTour())
    for (let index = 0; index < total - 1; index += 1) {
      act(() => result.current.nextStep())
    }
    expect(result.current.tourStep).toBe(total - 1)
    expect(result.current.tourSeen).toBe(false)
    act(() => result.current.nextStep())
    expect(result.current.tourStep).toBeNull()
    expect(result.current.tourSeen).toBe(true)
    expect(storage.getItem(TOUR_STORAGE_KEY)).toBe('1')
  })

  it('schließt eine laufende Tour beim Ausschalten, ohne sie als gesehen zu merken', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useGuide(storage))
    act(() => result.current.startTour())
    act(() => result.current.setEnabled(false))
    expect(result.current.enabled).toBe(false)
    expect(result.current.tourStep).toBeNull()
    expect(result.current.tourSeen).toBe(false)
    expect(storage.getItem(TOUR_STORAGE_KEY)).toBeNull()
  })
})
