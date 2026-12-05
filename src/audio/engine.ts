import type { MusicMode } from './music'
import { RAIN_LOOP, TRACKS, audioUrl } from './tracks'
import { SILENT, ambientMix } from './ambience'
import type { AmbientMix, AmbientPlace, DayPart } from './ambience'

/**
 * WebAudio engine: only RECORDED sound (CC0, see public/audio/CREDITS.md). Effects are short
 * samples in public/audio/sfx (several variants each, picked at random and nudged in pitch so
 * nothing repeats exactly); music is recorded tracks per scene; the ambience is recorded loops.
 * Nothing is synthesized. The AudioContext starts after the first tap/key (autoplay rules).
 */

export type Sfx =
  | 'click' | 'tick' | 'type' | 'coin' | 'cash' | 'buy' | 'snap' | 'pickup' | 'error' | 'combo'
  | 'goal' | 'rankup' | 'day' | 'counter' | 'walked' | 'inspect' | 'inspectBad' | 'repair' | 'scrap'
  | 'win' | 'lose' | 'start' | 'bell' | 'star1' | 'star2' | 'star3' | 'open' | 'close' | 'save'
  | 'autosave' | 'load' | 'pause' | 'resume' | 'night' | 'page' | 'swell' | 'boot' | 'plastic'
  | 'metal' | 'voice' | 'stCommon' | 'stUncommon' | 'stRare' | 'stEpic' | 'stLegendary' | 'rushIn'
  | 'calmIn' | 'oddity' | 'achSmall' | 'achMid' | 'achBig' | 'achSecret' | 'alarm' | 'ouch' | 'slowmo'

/**
 * Sound families: each effect belongs to one, and the family decides how much every play
 * varies in pitch (so ten coins in a row never sound like the same sample ten times).
 */
export type Family = 'ui' | 'money' | 'paper' | 'plastic' | 'metal' | 'voice' | 'music'

/** Priority when voices run short: 0 = small UI noise, 1 = normal, 2 = must be heard. */
export type Priority = 0 | 1 | 2

/** One recorded layer of an effect: file in public/audio/sfx (no extension), delay and gain. */
interface Layer {
  readonly files: readonly string[]
  readonly delay?: number
  readonly gain?: number
}

/**
 * What each effect plays. Several files = variants (one picked per play). Layers play together
 * (the shutter rattles up, then the shop bell; the shutter comes down, then slams).
 */
const SAMPLES: Readonly<Record<Sfx, readonly Layer[]>> = {
  click: [{ files: ['click'], gain: 0.8 }],
  tick: [{ files: ['tick'], gain: 0.6 }],
  type: [{ files: ['type-1', 'type-2', 'type-3'], gain: 0.5 }],
  page: [{ files: ['page-1', 'page-2'], gain: 0.8 }],
  pickup: [{ files: ['pickup-1', 'pickup-2'], gain: 0.8 }],
  snap: [{ files: ['snap-1', 'snap-2', 'snap-3'], gain: 0.8 }],
  plastic: [{ files: ['plastic'], gain: 0.8 }],
  metal: [{ files: ['metal'], gain: 0.8 }],
  error: [{ files: ['error'], gain: 0.7 }],
  coin: [{ files: ['coin-1', 'coin-2'], gain: 0.8 }],
  cash: [{ files: ['cash'] }, { files: ['coin-1', 'coin-2'], delay: 0.18, gain: 0.45 }],
  buy: [{ files: ['buy'], gain: 0.9 }],
  counter: [{ files: ['counter'], gain: 0.7 }],
  walked: [{ files: ['walked'], gain: 0.9 }],
  inspect: [{ files: ['inspect'], gain: 0.9 }],
  inspectBad: [{ files: ['inspect'], gain: 0.8 }, { files: ['inspectBad'], delay: 0.15, gain: 0.7 }],
  repair: [{ files: ['repair'], gain: 0.9 }],
  scrap: [{ files: ['scrap'], gain: 0.9 }],
  combo: [{ files: ['combo'], gain: 0.8 }],
  goal: [{ files: ['goal'] }],
  rankup: [{ files: ['rankup'] }],
  day: [{ files: ['day'], gain: 0.8 }],
  // In time with the day transition (DayTransition + .shutter CSS):
  // morning, the rolling shutter starts up at 0.35 s and takes 1.5 s, then the bell over the door;
  open: [{ files: ['shutter'], delay: 0.35 }, { files: ['bell'], delay: 1.9, gain: 0.55 }],
  // night, it grinds down and hits the floor at 0.92 s (with a little bounce).
  close: [{ files: ['shutter-down'] }, { files: ['shutter-end'], delay: 0.92 }],
  save: [{ files: ['save'], gain: 0.8 }],
  autosave: [{ files: ['autosave'], gain: 0.4 }],
  load: [{ files: ['load'], gain: 0.8 }],
  pause: [{ files: ['pause'], gain: 0.7 }],
  resume: [{ files: ['resume'], gain: 0.7 }],
  night: [{ files: ['night'], gain: 0.8 }],
  swell: [{ files: ['swell'], gain: 0.7 }],
  boot: [{ files: ['boot'], gain: 0.9 }],
  start: [{ files: ['start'], gain: 0.8 }],
  bell: [{ files: ['bell'], gain: 0.8 }],
  star1: [{ files: ['star1'] }],
  star2: [{ files: ['star2'] }],
  star3: [{ files: ['star3'] }],
  voice: [{ files: ['voice'], gain: 0.5 }],
  stCommon: [{ files: ['stCommon'], gain: 0.6 }],
  stUncommon: [{ files: ['stUncommon'], gain: 0.8 }],
  stRare: [{ files: ['stRare'] }],
  stEpic: [{ files: ['stEpic'] }],
  stLegendary: [{ files: ['stLegendary'] }],
  rushIn: [{ files: ['rushIn'] }],
  calmIn: [{ files: ['calmIn'], gain: 0.8 }],
  oddity: [{ files: ['oddity'], gain: 0.9 }],
  achSmall: [{ files: ['achSmall'] }],
  achMid: [{ files: ['achMid'] }],
  achBig: [{ files: ['achBig'] }, { files: ['stLegendary'], delay: 0.05, gain: 0.45 }],
  achSecret: [{ files: ['achSecret'] }],
  alarm: [{ files: ['alarm'], gain: 0.7 }],
  ouch: [{ files: ['ouch'] }],
  slowmo: [{ files: ['slowmo'], gain: 0.9 }],
  win: [{ files: ['win'] }],
  lose: [{ files: ['lose'] }],
}

const SFX_FILES: readonly string[] = [...new Set(Object.values(SAMPLES).flatMap((ls) => ls.flatMap((l) => l.files)))]

type Ctx = AudioContext

let ctx: Ctx | null = null
let master: GainNode | null = null
let sfxBus: GainNode | null = null
let musicBus: GainNode | null = null
let musicLP: BiquadFilterNode | null = null
let ambBus: GainNode | null = null
let muffled = false
let sfxLevel = 0.7
let musicLevel = 0.5
let ambientLevel = 0.5
let lite = false
let mode: MusicMode = 'off'
let activeVoices = 0
const lastPlayed = new Map<Sfx, number>()
const buffers = new Map<string, AudioBuffer>()
let loading = false

const MAX_VOICES = 28

/** Share of the voice budget each priority may use: UI noise yields first, stingers last. */
const PRIORITY_SHARE: Readonly<Record<Priority, number>> = { 0: 0.5, 1: 0.8, 2: 1 }

/** True when a sound of this priority may start with `active` voices already sounding. */
export function admits(priority: Priority, active: number, cap: number): boolean {
  return active < Math.floor(cap * PRIORITY_SHARE[priority])
}

function voiceCap(): number {
  return lite ? 14 : MAX_VOICES
}

function AudioCtor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
}

export function sfxUrl(name: string): string {
  const base = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.BASE_URL : '/'
  return `${base}audio/sfx/${name}.wav`
}

async function loadBuffer(url: string): Promise<AudioBuffer | null> {
  if (!ctx || typeof fetch === 'undefined') return null
  try {
    const data = await (await fetch(url)).arrayBuffer()
    return await ctx.decodeAudioData(data)
  } catch {
    return null
  }
}

/** Loads every effect once (small WAVs, a few MB in all). */
async function loadSfx(): Promise<void> {
  if (loading || !ctx) return
  loading = true
  await Promise.all(
    SFX_FILES.map(async (name) => {
      const b = await loadBuffer(sfxUrl(name))
      if (b) buffers.set(name, b)
    }),
  )
}

/** Creates/resumes the context. Call from a user gesture. Safe to call many times. */
export function unlock(): void {
  const Ctor = AudioCtor()
  if (!Ctor) return
  if (!ctx) {
    try {
      ctx = new Ctor()
    } catch {
      return
    }
    master = ctx.createGain()
    master.gain.value = 0.9
    // A gentle compressor keeps overlapping effects from clipping on small tablet speakers.
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16
    comp.ratio.value = 6
    master.connect(comp)
    comp.connect(ctx.destination)
    sfxBus = ctx.createGain()
    musicBus = ctx.createGain()
    musicLP = ctx.createBiquadFilter()
    musicLP.type = 'lowpass'
    musicLP.frequency.value = 18000
    ambBus = ctx.createGain()
    ambBus.gain.value = 0
    ambBus.connect(master)
    sfxBus.connect(master)
    musicBus.connect(musicLP)
    musicLP.connect(master)
    applyLevels()
    void loadSfx()
    setTimeout(() => {
      syncTracks()
      applyRain()
      applyAmbience()
    }, 0)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  syncTracks()
  applyRain()
}

function applyLevels(): void {
  if (!ctx || !sfxBus || !musicBus) return
  const t = ctx.currentTime
  sfxBus.gain.setTargetAtTime(sfxLevel, t, 0.03)
  musicBus.gain.setTargetAtTime(musicLevel * 0.9 * (muffled ? 0.6 : 1), t, 0.1)
  musicLP?.frequency.setTargetAtTime(muffled ? 650 : 18000, t, 0.15)
  ambBus?.gain.setTargetAtTime(ambientLevel * 0.7 * (muffled ? 0.5 : 1), t, 0.2)
}

/** Ducks the music behind a wall for a moment (a loss, a big moment), then lets it come back. */
let duckTimer: ReturnType<typeof setTimeout> | null = null
export function duck(ms: number): void {
  if (!ctx || !musicBus || !musicLP) return
  const t = ctx.currentTime
  musicBus.gain.setTargetAtTime(musicLevel * 0.9 * 0.35, t, 0.05)
  musicLP.frequency.setTargetAtTime(500, t, 0.05)
  if (duckTimer) clearTimeout(duckTimer)
  duckTimer = setTimeout(() => {
    duckTimer = null
    applyLevels()
  }, ms)
}

/** Pause/menu: the music goes behind a wall (muffled and quieter) until you come back. */
export function setMuffled(on: boolean): void {
  if (on === muffled) return
  muffled = on
  applyLevels()
}

export function setLevels(music: number, sfx: number, ambient = ambientLevel): void {
  musicLevel = music
  sfxLevel = sfx
  ambientLevel = ambient
  applyLevels()
  applyAmbience()
}

/** Lite mode (low quality tier): fewer simultaneous voices and fewer ambience loops. */
export function setLite(value: boolean): void {
  lite = value
}

/** Pause/resume with the tab so a hidden game is silent and costs nothing. */
export function setHidden(hidden: boolean): void {
  if (!ctx) return
  if (hidden) void ctx.suspend()
  else void ctx.resume()
}

/** Which family each effect belongs to (see Family). */
const FAMILY: Partial<Record<Sfx, Family>> = {
  coin: 'money', cash: 'money', buy: 'money',
  page: 'paper', inspect: 'paper', inspectBad: 'paper', save: 'paper', type: 'paper',
  snap: 'plastic', pickup: 'plastic', plastic: 'plastic', click: 'plastic',
  metal: 'metal', repair: 'metal', scrap: 'metal', bell: 'metal',
  voice: 'voice', counter: 'voice', walked: 'voice',
}

/** Random pitch spread per play, in semitones (±). Musical cues never drift. */
const JITTER: Readonly<Record<Family, number>> = { ui: 0, music: 0, money: 0.5, paper: 1, plastic: 0.8, metal: 0.6, voice: 0.6 }

export function familyOf(name: Sfx): Family {
  return FAMILY[name] ?? (name.startsWith('st') || name === 'tick' ? 'ui' : 'music')
}

const IMPORTANT: ReadonlySet<Sfx> = new Set<Sfx>(['ouch', 'slowmo', 'alarm', 'achSmall', 'achMid', 'achBig', 'achSecret', 'oddity', 'rushIn', 'calmIn', 'cash', 'goal', 'rankup', 'win', 'lose', 'open', 'close', 'day', 'night', 'boot', 'error', 'stCommon', 'stUncommon', 'stRare', 'stEpic', 'stLegendary'])
const MINOR: ReadonlySet<Sfx> = new Set<Sfx>(['click', 'tick', 'type', 'pickup', 'snap', 'page', 'autosave', 'voice', 'plastic'])

export function priorityOf(name: Sfx): Priority {
  return IMPORTANT.has(name) ? 2 : MINOR.has(name) ? 0 : 1
}

/**
 * Same sound at most this often (ms): stops floods from fast clicking or dragging, and two
 * identical sounds never stack on top of each other (DEFAULT_GAP for everything else).
 */
const MIN_GAP: Partial<Record<Sfx, number>> = { click: 40, tick: 45, type: 28, snap: 60, pickup: 60, coin: 60, voice: 90 }
const DEFAULT_GAP = 50

function playLayer(layer: Layer, rate: number): boolean {
  if (!ctx || !sfxBus || activeVoices >= voiceCap()) return false
  const name = layer.files[Math.floor(Math.random() * layer.files.length)]!
  const buf = buffers.get(name)
  if (!buf) return false
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = rate
  const g = ctx.createGain()
  g.gain.value = layer.gain ?? 1
  src.connect(g)
  g.connect(sfxBus)
  activeVoices++
  src.onended = () => {
    activeVoices--
    src.disconnect()
    g.disconnect()
  }
  src.start(ctx.currentTime + (layer.delay ?? 0))
  return true
}

/** Plays an effect. Returns false when it was skipped (muted, not loaded yet, repeated too fast, or no voice left for its priority). */
export function play(name: Sfx, semitones = 0): boolean {
  if (!ctx || ctx.state !== 'running' || sfxLevel <= 0) return false
  const now = performance.now()
  const gap = MIN_GAP[name] ?? DEFAULT_GAP
  if (now - (lastPlayed.get(name) ?? -1e9) < gap) return false
  if (!admits(priorityOf(name), activeVoices, voiceCap())) return false
  const spread = JITTER[familyOf(name)]
  const rate = 2 ** ((semitones + (spread ? (Math.random() * 2 - 1) * spread : 0)) / 12)
  let any = false
  for (const layer of SAMPLES[name]) any = playLayer(layer, rate) || any
  if (any) lastPlayed.set(name, now)
  return any
}

/** Voices sounding now (for tests). */
export function voices(): number {
  return activeVoices
}

/** Test hook: pretend these samples are loaded. */
export function __loadForTest(names: readonly string[], make: () => AudioBuffer): void {
  for (const n of names) buffers.set(n, make())
}

export const ALL_SFX_FILES = SFX_FILES

// ---- music: recorded tracks only ----

/** Switches the scene's music (a scene with no recorded track is silent). */
export function setMusicMode(next: MusicMode): void {
  if (next === mode) return
  const wasOff = mode === 'off'
  mode = next
  if (ctx && musicBus && !wasOff && next !== 'off') {
    // Scene change: dip the music and let the new one swell in.
    const t = ctx.currentTime
    musicBus.gain.cancelScheduledValues(t)
    musicBus.gain.setTargetAtTime(musicLevel * 0.9 * 0.25, t, 0.08)
    musicBus.gain.setTargetAtTime(musicLevel * 0.9 * (muffled ? 0.6 : 1), t + 0.5, 0.5)
  }
  syncTracks()
}

/*
 * Recorded music: a shuffled playlist per scene, through the music bus (so the slider and
 * the muffle still work), with crossfades between scenes and between tracks.
 */
const TRACK_LEVEL = 0.6
let trackKey = ''
let trackList: readonly string[] | null = null
let trackEl: HTMLAudioElement | null = null
let trackGain: GainNode | null = null

function fadeOutTrack(): void {
  if (!trackEl || !trackGain || !ctx) return
  const el = trackEl
  trackGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.7)
  setTimeout(() => {
    el.pause()
    el.removeAttribute('src')
    el.load()
  }, 3000)
  trackEl = null
  trackGain = null
}

function startTrack(name: string): void {
  if (!ctx || !musicBus) return
  const el = new Audio(audioUrl(name))
  el.preload = 'auto'
  const src = ctx.createMediaElementSource(el)
  const g = ctx.createGain()
  g.gain.value = 0.0001
  src.connect(g)
  g.connect(musicBus)
  el.addEventListener('ended', () => {
    if (trackEl !== el || !trackList) return
    const others = trackList.filter((n) => n !== name)
    const next = (others.length ? others : trackList)[Math.floor(Math.random() * (others.length || trackList.length))]!
    fadeOutTrack()
    startTrack(next)
  })
  void el.play().catch(() => undefined)
  g.gain.setTargetAtTime(TRACK_LEVEL, ctx.currentTime, 0.9)
  trackEl = el
  trackGain = g
}

/** Plays the scene's playlist (null = stop). Same scene: nothing changes. */
function playTracks(key: string, list: readonly string[] | null): void {
  if (key === trackKey && (trackEl || !list)) return
  trackKey = key
  fadeOutTrack()
  trackList = list
  if (list && list.length) startTrack(list[Math.floor(Math.random() * list.length)]!)
}

/** Recorded music needs a real browser (an <audio> element routed into WebAudio). */
function canStream(): boolean {
  return typeof Audio !== 'undefined' && ctx !== null && typeof ctx.createMediaElementSource === 'function'
}

function syncTracks(): void {
  if (!canStream()) return
  if (mode === 'off') return playTracks('off', null)
  // Dialogue keeps whatever is playing underneath.
  if (mode === 'novel') return
  playTracks(mode, TRACKS[mode] ?? null)
}

// ---- ambience: recorded loops ----

/*
 * Rain: a recorded loop on rainy days (its own fetch, it is an MP3).
 */
let rainWanted = false
let rainGain: GainNode | null = null
let rainSrc: AudioBufferSourceNode | null = null
let rainLoading = false

async function startRain(): Promise<void> {
  if (!ctx || !ambBus || rainSrc || rainLoading) return
  rainLoading = true
  try {
    const buf = await loadBuffer(audioUrl(RAIN_LOOP))
    if (!ctx || !ambBus || rainSrc || !buf) return
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    rainGain = ctx.createGain()
    rainGain.gain.value = 0.0001
    src.connect(rainGain)
    rainGain.connect(ambBus)
    src.start()
    rainSrc = src
    applyRain()
  } finally {
    rainLoading = false
  }
}

function applyRain(): void {
  if (!ctx || !ambBus) return
  if (rainWanted && !rainSrc) void startRain()
  if (rainGain) rainGain.gain.setTargetAtTime(rainWanted ? 0.55 : 0.0001, ctx.currentTime, 1.5)
}

/** Rain on the ambience bus (volume follows the ambience slider). */
export function setRain(on: boolean): void {
  rainWanted = on
  applyRain()
}

/** The ambience layers and the recorded loop each one plays. */
const LOOPS: Readonly<Record<keyof AmbientMix, string>> = {
  street: 'amb-street',
  fan: 'amb-fan',
  radio: 'amb-radio',
  crowd: 'amb-crowd',
  birds: 'amb-birds',
  crickets: 'amb-crickets',
}
/** Loudness of each loop at mix level 1. */
const LOOP_VOL: Readonly<Record<keyof AmbientMix, number>> = { street: 0.5, fan: 0.35, radio: 0.22, crowd: 0.35, birds: 0.45, crickets: 0.4 }
const LITE_SKIP: ReadonlySet<keyof AmbientMix> = new Set(['crowd', 'radio'])

let ambPlace: AmbientPlace | null = null
let ambPart: DayPart = 'day'
let ambBusy = 0
const loopGain: Partial<Record<keyof AmbientMix, GainNode>> = {}
const loopLoading = new Set<string>()

async function ensureLoop(key: keyof AmbientMix): Promise<void> {
  if (!ctx || !ambBus || loopGain[key] || loopLoading.has(key)) return
  loopLoading.add(key)
  try {
    const buf = await loadBuffer(sfxUrl(LOOPS[key]))
    if (!ctx || !ambBus || loopGain[key] || !buf) return
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const g = ctx.createGain()
    g.gain.value = 0.0001
    src.connect(g)
    g.connect(ambBus)
    // Start at a random point so two loops never line up the same way.
    src.start(0, Math.random() * buf.duration)
    loopGain[key] = g
    applyAmbience()
  } finally {
    loopLoading.delete(key)
  }
}

function applyAmbience(): void {
  if (!ctx || !ambBus) return
  const mix = ambientMix(ambPlace, ambPart, ambBusy)
  const t = ctx.currentTime
  for (const key of Object.keys(LOOPS) as (keyof AmbientMix)[]) {
    const level = mix === SILENT || ambientLevel <= 0 || (lite && LITE_SKIP.has(key)) ? 0 : mix[key] * LOOP_VOL[key]
    if (level > 0.001) void ensureLoop(key)
    loopGain[key]?.gain.setTargetAtTime(Math.max(0.0001, level), t, 1.2)
  }
}

/** Where the shop is (null = menus/intro: no ambience). */
export function setAmbientPlace(place: AmbientPlace | null): void {
  if (place === ambPlace) return
  ambPlace = place
  applyAmbience()
}

/** How busy the street is (0..1): the rushes fill it with cars and voices. */
export function setAmbientBusy(busy: number): void {
  const b = Math.max(0, Math.min(1, busy))
  if (Math.abs(b - ambBusy) < 0.01) return
  ambBusy = b
  applyAmbience()
}

/** Time of day for the ambience (birds by day, crickets at night, quieter street). */
export function setAmbientPart(part: DayPart): void {
  if (part === ambPart) return
  ambPart = part
  applyAmbience()
}

export function isReady(): boolean {
  return ctx !== null && ctx.state === 'running'
}
