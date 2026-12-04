import { create } from 'zustand'
import { useSettings } from '../store/settings'

/**
 * Full screen and "app mode" (installed PWA).
 * Browsers only allow full screen right after a tap/click/key, so with the setting on
 * every such gesture outside full screen asks for it again (the boot tap is the first one).
 */

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> }
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void }
interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function isFullscreen(): boolean {
  const d = document as FsDoc
  return !!(d.fullscreenElement ?? d.webkitFullscreenElement)
}

/** Installed app opened from the home screen / app list (already without browser bars). */
export function isAppMode(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean }
  return !!nav.standalone || ['fullscreen', 'standalone'].some((m) => window.matchMedia?.(`(display-mode: ${m})`).matches)
}

export function canFullscreen(): boolean {
  const el = document.documentElement as FsEl
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function'
}

export async function enterFullscreen(): Promise<void> {
  if (isFullscreen()) return
  const el = document.documentElement as FsEl
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' })
    else await el.webkitRequestFullscreen?.()
    // Phones/tablets: keep it lying down, like the game is drawn.
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    await orientation?.lock?.('landscape').catch(() => undefined)
  } catch {
    // Refused (no gesture, iframe, iPhone): the game just stays in the window.
  }
}

export async function exitFullscreen(): Promise<void> {
  const d = document as FsDoc
  try {
    if (d.exitFullscreen && d.fullscreenElement) await d.exitFullscreen()
    else if (d.webkitExitFullscreen && d.webkitFullscreenElement) await d.webkitExitFullscreen()
  } catch {
    // Ignore.
  }
}

interface AppState {
  /** The browser offered to install (Chrome/Edge/Android). */
  readonly canInstall: boolean
  readonly fullscreen: boolean
}
export const useApp = create<AppState>(() => ({ canInstall: false, fullscreen: false }))

let deferred: InstallPrompt | null = null

export async function installApp(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  useApp.setState({ canInstall: false })
  return outcome === 'accepted'
}

/** iPad/iPhone Safari: no install button, it is done by hand from the share menu. */
export function isIos(): boolean {
  const ua = navigator.userAgent
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

let started = false
export function startFullscreenWatch(): void {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallPrompt
    useApp.setState({ canInstall: true })
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    useApp.setState({ canInstall: false })
  })
  const sync = () => useApp.setState({ fullscreen: isFullscreen() || isAppMode() })
  document.addEventListener('fullscreenchange', sync)
  document.addEventListener('webkitfullscreenchange', sync)
  sync()
  const ask = (e: Event) => {
    if (e instanceof KeyboardEvent && (e.key === 'Escape' || e.key === 'F11')) return
    if (!useSettings.getState().fullscreen || isFullscreen() || isAppMode() || !canFullscreen()) return
    void enterFullscreen()
  }
  // pointerup/keydown count as a user gesture on every browser (pointerdown does not for touch).
  window.addEventListener('pointerup', ask, true)
  window.addEventListener('keydown', ask, true)
}
