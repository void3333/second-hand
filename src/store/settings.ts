import { create } from 'zustand'

/** Player-facing quality choice. "auto" picks by device and lowers itself if the game runs slowly. */
export type QualitySetting = 'auto' | 'low' | 'medium' | 'high'
/** What the renderer actually uses. */
export type Tier = 'low' | 'medium' | 'high'

const KEY = 'second-hand-settings'

export interface DeviceInfo {
  /** navigator.deviceMemory (GB). Missing on Safari/old browsers. */
  readonly memory?: number
  readonly cores?: number
  /** Touch-first device (tablet/phone). */
  readonly coarse: boolean
  readonly width: number
  readonly reducedMotion: boolean
}

/**
 * Picks a tier from what the browser tells us. Unknown memory counts as "average"
 * (4 GB): Safari hides it, and old iPads then fall to low by their core count.
 */
export function detectTier(d: DeviceInfo): Tier {
  const memory = d.memory ?? 4
  const cores = d.cores ?? 4
  if (memory <= 2 || cores <= 2) return 'low'
  if (memory <= 4 || cores <= 4 || d.reducedMotion || (d.coarse && d.width < 1300)) return 'medium'
  return 'high'
}

function readDevice(): DeviceInfo {
  const nav = typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { deviceMemory?: number })
  const win = typeof window === 'undefined' ? undefined : window
  return {
    memory: nav?.deviceMemory,
    cores: nav?.hardwareConcurrency,
    coarse: win?.matchMedia?.('(pointer: coarse)').matches ?? false,
    width: win?.innerWidth ?? 1280,
    reducedMotion: win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  }
}

interface Persisted {
  readonly music: number
  readonly sfx: number
  /** Background ambience (street, fan, radio, rain). */
  readonly ambient: number
  readonly quality: QualitySetting
  /** Set when the FPS watchdog had to lower the tier while on "auto". */
  readonly autoTier: Tier | null
  /** CRT tube filter (scanlines, vignette) over the whole game. */
  readonly crt: boolean
  /** Console-style boot screens on every load. */
  readonly boot: boolean
  /** Ask for full screen on every tap while outside it. */
  readonly fullscreen: boolean
  /** Vibrate on big moments (phones/tablets that support it). */
  readonly haptics: boolean
}

const DEFAULTS: Persisted = { music: 0.5, sfx: 0.7, ambient: 0.5, quality: 'auto', autoTier: null, crt: true, boot: true, fullscreen: true, haptics: true }

function load(): Persisted {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
    if (!raw) return DEFAULTS
    const p = JSON.parse(raw) as Partial<Persisted>
    const level = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d)
    const quality = p.quality === 'low' || p.quality === 'medium' || p.quality === 'high' ? p.quality : 'auto'
    const autoTier = p.autoTier === 'low' || p.autoTier === 'medium' ? p.autoTier : null
    return { music: level(p.music, DEFAULTS.music), sfx: level(p.sfx, DEFAULTS.sfx), ambient: level(p.ambient, DEFAULTS.ambient), quality, autoTier, crt: typeof p.crt === 'boolean' ? p.crt : DEFAULTS.crt, boot: typeof p.boot === 'boolean' ? p.boot : DEFAULTS.boot, fullscreen: typeof p.fullscreen === 'boolean' ? p.fullscreen : DEFAULTS.fullscreen, haptics: typeof p.haptics === 'boolean' ? p.haptics : DEFAULTS.haptics }
  } catch {
    return DEFAULTS
  }
}

export interface SettingsStore extends Persisted {
  readonly tier: Tier
  readonly open: boolean
  setMusic: (v: number) => void
  setSfx: (v: number) => void
  setAmbient: (v: number) => void
  setQuality: (q: QualitySetting) => void
  setCrt: (on: boolean) => void
  setBoot: (on: boolean) => void
  setFullscreen: (on: boolean) => void
  setHaptics: (on: boolean) => void
  /** The FPS watchdog calls this when the game runs slowly on "auto". */
  downgrade: () => void
  setOpen: (open: boolean) => void
}

function resolve(p: Persisted, detected: Tier): Tier {
  if (p.quality !== 'auto') return p.quality
  const order: Tier[] = ['low', 'medium', 'high']
  return p.autoTier && order.indexOf(p.autoTier) < order.indexOf(detected) ? p.autoTier : detected
}

const detected = detectTier(readDevice())
const initial = load()

export const useSettings = create<SettingsStore>()((set, get) => ({
  ...initial,
  tier: resolve(initial, detected),
  open: false,
  setMusic: (music) => set({ music: Math.max(0, Math.min(1, music)) }),
  setSfx: (sfx) => set({ sfx: Math.max(0, Math.min(1, sfx)) }),
  setAmbient: (ambient) => set({ ambient: Math.max(0, Math.min(1, ambient)) }),
  setQuality: (quality) => {
    const next = { ...get(), quality, autoTier: quality === 'auto' ? null : get().autoTier }
    set({ quality, autoTier: next.autoTier, tier: resolve(next, detected) })
  },
  downgrade: () => {
    const { tier, quality } = get()
    if (quality !== 'auto' || tier === 'low') return
    const lower: Tier = tier === 'high' ? 'medium' : 'low'
    set({ autoTier: lower, tier: lower })
  },
  setOpen: (open) => set({ open }),
  setCrt: (crt) => set({ crt }),
  setBoot: (boot) => set({ boot }),
  setFullscreen: (fullscreen) => set({ fullscreen }),
  setHaptics: (haptics) => set({ haptics }),
}))

/** The tier the device would get with no manual choice (for the options screen). */
export const DETECTED_TIER: Tier = detected

function sync(s: SettingsStore): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.quality = s.tier
    document.documentElement.dataset.crt = s.crt ? 'on' : 'off'
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const out: Persisted = { music: s.music, sfx: s.sfx, ambient: s.ambient, quality: s.quality, autoTier: s.autoTier, crt: s.crt, boot: s.boot, fullscreen: s.fullscreen, haptics: s.haptics }
      localStorage.setItem(KEY, JSON.stringify(out))
    }
  } catch {
    // Storage blocked: settings just do not persist.
  }
}

useSettings.subscribe(sync)
sync(useSettings.getState())
