import { useCallback, useEffect, useState } from 'react'
import { getWaitingWorker, onUpdateReady } from './registerServiceWorker.ts'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface PwaApi {
  canInstall: boolean
  install: () => Promise<void>
  updateReady: boolean
  applyUpdate: () => void
  isStandalone: boolean
  isIos: boolean
}

function detectIos(): boolean {
  const ua = navigator.userAgent
  if (/iPad|iPhone|iPod/.test(ua)) return true
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
}

function detectStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  if (nav.standalone === true) return true
  if (typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(display-mode: standalone)').matches
}

export function usePwa(): PwaApi {
  const [canInstall, setCanInstall] = useState(false)
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [updateReady, setUpdateReady] = useState(false)
  const isIos = detectIos()
  const isStandalone = detectStandalone()

  useEffect(() => {
    const onPrompt = (event: Event): void => {
      event.preventDefault()
      setPromptEvent(event as BeforeInstallPromptEvent)
      setCanInstall(true)
    }
    const onInstalled = (): void => {
      setPromptEvent(null)
      setCanInstall(false)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  useEffect(() => onUpdateReady((waiting) => setUpdateReady(waiting !== null)), [])

  const install = useCallback(async (): Promise<void> => {
    if (promptEvent === null) return
    const current = promptEvent
    setPromptEvent(null)
    setCanInstall(false)
    await current.prompt()
    await current.userChoice
  }, [promptEvent])

  const applyUpdate = useCallback((): void => {
    const worker = getWaitingWorker()
    if (worker === null || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
    worker.postMessage({ type: 'SKIP_WAITING' })
  }, [])

  return { canInstall, install, updateReady, applyUpdate, isStandalone, isIos }
}
