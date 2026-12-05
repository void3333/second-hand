import { BEATS_PER_BAR, bpmOf, midiToHz, planBar } from './music'
import type { MusicMode } from './music'
import { RAIN_LOOP, TRACKS, audioUrl } from './tracks'
import { SILENT, ambientMix } from './ambience'
import type { AmbientMix, AmbientPlace, DayPart } from './ambience'

/**
 * WebAudio engine: synthesized effects, recorded CC0 music and rain (public/audio), and
 * generated music for the scenes without a recording. No dependencies.
 * The AudioContext only starts after the first tap/key (browser autoplay rules).
 */

export type Sfx =
  | 'click'
  | 'coin'
  | 'cash'
  | 'buy'
  | 'snap'
  | 'pickup'
  | 'error'
  | 'combo'
  | 'goal'
  | 'rankup'
  | 'day'
  | 'counter'
  | 'walked'
  | 'inspect'
  | 'inspectBad'
  | 'repair'
  | 'scrap'
  | 'win'
  | 'lose'
  | 'type'
  | 'tick'
  | 'start'
  | 'bell'
  | 'star1'
  | 'star2'
  | 'star3'
  | 'open'
  | 'close'
  | 'save'
  | 'autosave'
  | 'load'
  | 'pause'
  | 'resume'
  | 'night'
  | 'page'
  | 'swell'
  | 'boot'
  | 'plastic'
  | 'metal'
  | 'voice'
  | 'stCommon'
  | 'stUncommon'
  | 'stRare'
  | 'stEpic'
  | 'stLegendary'
  | 'rushIn'
  | 'oddity'
  | 'alarm'
  | 'ouch'
  | 'slowmo'
  | 'achSmall'
  | 'achMid'
  | 'achBig'
  | 'achSecret'
  | 'calmIn'

/**
 * Sound families: each effect belongs to one, and the family decides how much every play
 * varies in pitch (so ten coins in a row never sound like the same sample ten times).
 */
export type Family = 'ui' | 'money' | 'paper' | 'plastic' | 'metal' | 'voice' | 'music'

/** Priority when voices run short: 0 = small UI noise, 1 = normal, 2 = must be heard. */
export type Priority = 0 | 1 | 2

type Ctx = AudioContext

let ctx: Ctx | null = null
let master: GainNode | null = null
let sfxBus: GainNode | null = null
let musicBus: GainNode | null = null
let musicLP: BiquadFilterNode | null = null
let muffled = false
let noiseBuffer: AudioBuffer | null = null
let ambBus: GainNode | null = null
let sfxLevel = 0.7
let musicLevel = 0.5
let ambientLevel = 0.5
let lite = false
let mode: MusicMode = 'off'
let nextBarTime = 0
let barIndex = 0
let timer: ReturnType<typeof setInterval> | null = null
let activeVoices = 0
const lastPlayed = new Map<Sfx, number>()

const MAX_VOICES = 28
const LOOKAHEAD_S = 0.5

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
    setTimeout(() => {
      syncTracks()
      applyRain()
      applyAmbience()
    }, 0)
    // One second of white noise, reused by every noisy effect.
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  if (mode !== 'off') startMusicLoop()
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
}

/** Lite mode (low quality tier): music without the arpeggio and hats, fewer simultaneous voices. */
export function setLite(value: boolean): void {
  lite = value
}

/** Pause/resume with the tab so a hidden game is silent and costs nothing. */
export function setHidden(hidden: boolean): void {
  if (!ctx) return
  if (hidden) void ctx.suspend()
  else void ctx.resume()
}

interface ToneOpts {
  readonly freq: number
  readonly endFreq?: number
  readonly type?: OscillatorType
  readonly dur: number
  readonly vol: number
  readonly delay?: number
  readonly attack?: number
  readonly bus?: GainNode | null
  readonly lowpass?: number
}

/** Multiplies every effect pitch while a sound is being built (see play). */
let pitchMul = 1

function tone(o: ToneOpts): void {
  if (!ctx || !o.bus || activeVoices >= voiceCap()) return
  const t0 = ctx.currentTime + (o.delay ?? 0)
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = o.type ?? 'square'
  osc.frequency.setValueAtTime(o.freq * pitchMul, t0)
  if (o.endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.endFreq * pitchMul), t0 + o.dur)
  const attack = Math.min(o.attack ?? 0.004, o.dur / 2)
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol), t0 + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur)
  let tail: AudioNode = osc
  if (o.lowpass) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = o.lowpass
    osc.connect(f)
    tail = f
  }
  tail.connect(gain)
  gain.connect(o.bus)
  activeVoices++
  osc.onended = () => {
    activeVoices--
    osc.disconnect()
    gain.disconnect()
  }
  osc.start(t0)
  osc.stop(t0 + o.dur + 0.03)
}

function noise(dur: number, vol: number, kind: BiquadFilterType, freq: number, delay = 0, endFreq?: number): void {
  if (!ctx || !noiseBuffer || !sfxBus || activeVoices >= voiceCap()) return
  const t0 = ctx.currentTime + delay
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer
  const filter = ctx.createBiquadFilter()
  filter.type = kind
  filter.frequency.setValueAtTime(freq, t0)
  if (endFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(vol, t0)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(sfxBus)
  activeVoices++
  src.onended = () => {
    activeVoices--
    src.disconnect()
    gain.disconnect()
  }
  src.start(t0, Math.random() * 0.5)
  src.stop(t0 + dur + 0.03)
}

/** Effects. Each one is a few oscillators/noise bursts: tiny CPU cost, no downloads. */
const EFFECTS: Record<Sfx, () => void> = {
  click: () => tone({ freq: 1300, endFreq: 900, dur: 0.05, vol: 0.1, bus: sfxBus }),
  tick: () => tone({ freq: 980, dur: 0.02, vol: 0.05, bus: sfxBus }),
  type: () => tone({ freq: 1900, dur: 0.012, vol: 0.03, bus: sfxBus }),
  coin: () => {
    tone({ freq: 1568, dur: 0.07, vol: 0.12, bus: sfxBus })
    tone({ freq: 2093, dur: 0.18, vol: 0.1, delay: 0.06, bus: sfxBus })
  },
  cash: () => {
    noise(0.05, 0.2, 'highpass', 4000)
    tone({ freq: 2093, type: 'sine', dur: 0.7, vol: 0.12, delay: 0.04, bus: sfxBus })
    tone({ freq: 2637, type: 'sine', dur: 0.6, vol: 0.09, delay: 0.04, bus: sfxBus })
    tone({ freq: 1568, dur: 0.07, vol: 0.1, delay: 0.14, bus: sfxBus })
    tone({ freq: 2093, dur: 0.16, vol: 0.09, delay: 0.2, bus: sfxBus })
  },
  buy: () => {
    tone({ freq: 220, endFreq: 110, type: 'triangle', dur: 0.14, vol: 0.2, bus: sfxBus })
    noise(0.05, 0.12, 'lowpass', 1400)
    tone({ freq: 1175, dur: 0.06, vol: 0.07, delay: 0.1, bus: sfxBus })
  },
  snap: () => {
    noise(0.045, 0.28, 'lowpass', 1100, 0, 300)
    tone({ freq: 150, endFreq: 70, type: 'sine', dur: 0.09, vol: 0.22, bus: sfxBus })
  },
  pickup: () => tone({ freq: 440, endFreq: 700, dur: 0.06, vol: 0.09, bus: sfxBus }),
  error: () => {
    tone({ freq: 160, endFreq: 110, type: 'sawtooth', dur: 0.13, vol: 0.12, bus: sfxBus, lowpass: 900 })
    tone({ freq: 140, endFreq: 95, type: 'sawtooth', dur: 0.16, vol: 0.12, delay: 0.14, bus: sfxBus, lowpass: 900 })
  },
  combo: () => [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.09, vol: 0.09, delay: i * 0.065, bus: sfxBus })),
  goal: () => {
    ;[523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.16, vol: 0.14, delay: i * 0.09, bus: sfxBus }))
    tone({ freq: 2093, type: 'sine', dur: 0.5, vol: 0.07, delay: 0.36, bus: sfxBus })
  },
  rankup: () => {
    ;[392, 523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.18, vol: 0.12, delay: i * 0.1, bus: sfxBus }))
    tone({ freq: 1568, type: 'triangle', dur: 0.7, vol: 0.12, delay: 0.5, bus: sfxBus })
  },
  day: () => {
    tone({ freq: 262, type: 'sine', dur: 0.9, vol: 0.16, bus: sfxBus })
    tone({ freq: 392, type: 'sine', dur: 0.8, vol: 0.1, delay: 0.18, bus: sfxBus })
    tone({ freq: 523, type: 'sine', dur: 0.8, vol: 0.07, delay: 0.36, bus: sfxBus })
  },
  counter: () => tone({ freq: 330, endFreq: 392, dur: 0.09, vol: 0.1, bus: sfxBus }),
  walked: () => tone({ freq: 300, endFreq: 70, type: 'sawtooth', dur: 0.32, vol: 0.11, bus: sfxBus, lowpass: 1200 }),
  inspect: () => {
    noise(0.03, 0.12, 'bandpass', 3000)
    noise(0.03, 0.12, 'bandpass', 3600, 0.11)
  },
  inspectBad: () => {
    noise(0.03, 0.12, 'bandpass', 3000)
    tone({ freq: 196, type: 'sawtooth', dur: 0.24, vol: 0.1, delay: 0.1, bus: sfxBus, lowpass: 800 })
  },
  repair: () => [0, 0.08, 0.16, 0.24].forEach((d) => noise(0.03, 0.14, 'bandpass', 2400, d)),
  scrap: () => noise(0.35, 0.22, 'lowpass', 1800, 0, 200),
  win: () => {
    ;[523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, vol: 0.14, delay: i * 0.13, bus: sfxBus }))
  },
  lose: () => [392, 349, 330, 262].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.4, vol: 0.13, delay: i * 0.28, bus: sfxBus })),
  bell: () => {
    tone({ freq: 1760, type: 'sine', dur: 0.9, vol: 0.09, bus: sfxBus })
    tone({ freq: 2349, type: 'sine', dur: 0.8, vol: 0.06, delay: 0.02, bus: sfxBus })
    tone({ freq: 3520, type: 'sine', dur: 0.4, vol: 0.03, delay: 0.02, bus: sfxBus })
  },
  star1: () => tone({ freq: 784, type: 'triangle', dur: 0.4, vol: 0.14, bus: sfxBus }),
  star2: () => tone({ freq: 988, type: 'triangle', dur: 0.45, vol: 0.14, bus: sfxBus }),
  star3: () => {
    tone({ freq: 1175, type: 'triangle', dur: 0.6, vol: 0.14, bus: sfxBus })
    tone({ freq: 1568, type: 'sine', dur: 0.7, vol: 0.08, delay: 0.05, bus: sfxBus })
  },
  // Shop opens: door bell, then a warm major chord rising.
  open: () => {
    tone({ freq: 2093, type: 'sine', dur: 0.8, vol: 0.08, bus: sfxBus })
    tone({ freq: 2793, type: 'sine', dur: 0.7, vol: 0.05, delay: 0.03, bus: sfxBus })
    ;[262, 330, 392, 523].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.7, vol: 0.09, delay: 0.25 + i * 0.1, attack: 0.03, bus: sfxBus }))
  },
  // Shop closes: key in the lock, then a soft falling lullaby.
  close: () => {
    noise(0.04, 0.16, 'bandpass', 2600)
    noise(0.05, 0.16, 'bandpass', 1800, 0.12)
    ;[523, 440, 392, 330].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.8, vol: 0.1, delay: 0.3 + i * 0.16, attack: 0.03, bus: sfxBus }))
  },
  // Manual save: two warm notes and a sparkle.
  save: () => {
    tone({ freq: 659, type: 'triangle', dur: 0.2, vol: 0.12, bus: sfxBus })
    tone({ freq: 880, type: 'triangle', dur: 0.4, vol: 0.12, delay: 0.1, bus: sfxBus })
    tone({ freq: 1760, type: 'sine', dur: 0.5, vol: 0.05, delay: 0.2, bus: sfxBus })
  },
  // Autosave: barely there, like a pencil tap.
  autosave: () => tone({ freq: 1568, type: 'sine', dur: 0.12, vol: 0.035, bus: sfxBus }),
  // Load: cassette-like whir that settles into a chord.
  load: () => {
    noise(0.35, 0.07, 'bandpass', 500, 0, 2400)
    ;[392, 494, 587].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.5, vol: 0.08, delay: 0.3 + i * 0.07, attack: 0.04, bus: sfxBus }))
  },
  pause: () => {
    tone({ freq: 523, endFreq: 262, type: 'sine', dur: 0.28, vol: 0.09, bus: sfxBus })
    noise(0.22, 0.05, 'lowpass', 2000, 0, 300)
  },
  resume: () => {
    tone({ freq: 262, endFreq: 523, type: 'sine', dur: 0.22, vol: 0.09, bus: sfxBus })
    noise(0.18, 0.04, 'lowpass', 300, 0, 2400)
  },
  // Night falls: a tiny music-box phrase.
  night: () => [784, 659, 587, 523, 659].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.9, vol: 0.07, delay: i * 0.22, attack: 0.005, bus: sfxBus })),
  page: () => noise(0.14, 0.07, 'bandpass', 1500, 0, 3500),
  swell: () => {
    noise(0.7, 0.04, 'lowpass', 400, 0, 3000)
    tone({ freq: 392, type: 'sine', dur: 0.7, vol: 0.05, attack: 0.3, bus: sfxBus })
  },
  /** Studio logo: a low drop into a slow, shimmering chord (console boot cliché, original notes). */
  boot: () => {
    tone({ freq: 220, endFreq: 55, type: 'sine', dur: 1.6, vol: 0.12, attack: 0.02, bus: sfxBus })
    noise(1.8, 0.03, 'lowpass', 2400, 0.1, 300)
    ;[196, 294, 370, 440, 587].forEach((f, i) => tone({ freq: f, type: i % 2 ? 'triangle' : 'sine', dur: 2.6 - i * 0.2, vol: 0.05, attack: 0.5, delay: 0.35 + i * 0.12, bus: sfxBus }))
    tone({ freq: 1175, type: 'sine', dur: 1.2, vol: 0.025, attack: 0.3, delay: 1.1, bus: sfxBus })
  },
  start: () => [330, 494, 659].forEach((f, i) => tone({ freq: f, dur: 0.12, vol: 0.1, delay: i * 0.08, bus: sfxBus })),
  // A VHS case or a remote set down: hollow plastic clack.
  plastic: () => {
    noise(0.025, 0.14, 'bandpass', 2600)
    tone({ freq: 1500, endFreq: 700, type: 'triangle', dur: 0.05, vol: 0.09, bus: sfxBus })
  },
  // Screwdriver on a chassis: a few inharmonic partials, like a struck tin.
  metal: () => {
    ;[1240, 1873, 2711].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.35 - i * 0.08, vol: 0.06 - i * 0.012, bus: sfxBus }))
    noise(0.02, 0.1, 'highpass', 5000)
  },
  // A speaking blip (a murmur, not words): two soft formant bumps.
  voice: () => {
    tone({ freq: 190, endFreq: 230, type: 'square', dur: 0.06, vol: 0.045, bus: sfxBus, lowpass: 1100 })
    tone({ freq: 220, endFreq: 175, type: 'square', dur: 0.07, vol: 0.04, delay: 0.07, bus: sfxBus, lowpass: 1000 })
  },
  /*
   * Rarity stingers: one per level, each longer and brighter than the one below, so the ear
   * learns the ladder before the eye reads the badge.
   */
  // A rush starts: the shop bell twice, a quick rising run and a snare-ish roll.
  rushIn: () => {
    tone({ freq: 1760, type: 'sine', dur: 0.4, vol: 0.08, bus: sfxBus })
    tone({ freq: 1760, type: 'sine', dur: 0.5, vol: 0.08, delay: 0.16, bus: sfxBus })
    ;[392, 494, 587, 698, 784].forEach((f, i) => tone({ freq: f, dur: 0.08, vol: 0.07, delay: 0.32 + i * 0.05, bus: sfxBus, lowpass: 3000 }))
    ;[0, 0.04, 0.08, 0.12, 0.16, 0.2].forEach((d, i) => noise(0.05, 0.04 + i * 0.012, 'bandpass', 2400, 0.36 + d))
  },
  /*
   * Achievement unlocks, one per tier: the bigger the badge, the longer and brighter the cue.
   * Short enough to stack on top of a sale without hiding it.
   */
  achSmall: () => {
    tone({ freq: 1319, type: 'square', dur: 0.08, vol: 0.07, bus: sfxBus, lowpass: 4000 })
    tone({ freq: 1760, type: 'square', dur: 0.16, vol: 0.07, delay: 0.08, bus: sfxBus, lowpass: 4000 })
    ;[2637, 3136, 3520].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.18, vol: 0.025, delay: 0.2 + i * 0.05, bus: sfxBus }))
  },
  achMid: () => {
    ;[784, 988, 1175, 1568].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.16, vol: 0.09, delay: i * 0.07, bus: sfxBus }))
    tone({ freq: 2093, type: 'sine', dur: 0.9, vol: 0.06, delay: 0.3, bus: sfxBus })
    tone({ freq: 3136, type: 'sine', dur: 0.6, vol: 0.03, delay: 0.32, bus: sfxBus })
    ;[0, 0.06, 0.12, 0.18].forEach((d, i) => tone({ freq: 3520 + i * 220, type: 'sine', dur: 0.12, vol: 0.02, delay: 0.5 + d, bus: sfxBus }))
  },
  achBig: () => {
    tone({ freq: 140, endFreq: 50, type: 'sine', dur: 0.4, vol: 0.2, bus: sfxBus })
    noise(0.12, 0.12, 'lowpass', 2500, 0, 400)
    ;[523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.14, vol: 0.1, delay: 0.08 + i * 0.09, bus: sfxBus, lowpass: 3500 }))
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 1.4, vol: 0.06, attack: 0.04, delay: 0.46 + i * 0.02, bus: sfxBus }))
    tone({ freq: 2093, type: 'sine', dur: 1.2, vol: 0.05, delay: 0.5, bus: sfxBus })
    ;[0, 0.07, 0.14, 0.21, 0.28, 0.35].forEach((d, i) => tone({ freq: 2637 + (i % 3) * 523, type: 'sine', dur: 0.15, vol: 0.025, delay: 0.7 + d, bus: sfxBus }))
  },
  achSecret: () => {
    tone({ freq: 220, type: 'sine', dur: 1.4, vol: 0.07, attack: 0.25, bus: sfxBus })
    tone({ freq: 261.6, type: 'sine', dur: 1.3, vol: 0.05, attack: 0.3, delay: 0.05, bus: sfxBus })
    ;[523, 587, 659, 740, 831, 932].forEach((f, i) => tone({ freq: f * 2, type: 'sine', dur: 0.22, vol: 0.04, delay: 0.25 + i * 0.09, bus: sfxBus }))
    tone({ freq: 1865, type: 'sine', dur: 1.3, vol: 0.05, delay: 0.85, bus: sfxBus })
    tone({ freq: 2794, type: 'sine', dur: 1.0, vol: 0.03, delay: 0.88, bus: sfxBus })
    noise(1.1, 0.02, 'highpass', 6000, 0.8)
  },
  // Something was lost: a heavy low thud and a sad falling minor second.
  ouch: () => {
    tone({ freq: 90, endFreq: 40, type: 'sine', dur: 0.5, vol: 0.22, bus: sfxBus })
    noise(0.18, 0.12, 'lowpass', 600, 0, 120)
    tone({ freq: 311, endFreq: 293, type: 'triangle', dur: 0.6, vol: 0.07, delay: 0.12, bus: sfxBus, lowpass: 1400 })
    tone({ freq: 233, endFreq: 220, type: 'triangle', dur: 0.8, vol: 0.06, delay: 0.32, bus: sfxBus, lowpass: 1200 })
  },
  // The big sale: time slows (a deep whoom and a reversed swell), then it lands.
  slowmo: () => {
    tone({ freq: 60, endFreq: 38, type: 'sine', dur: 1.2, vol: 0.18, attack: 0.08, bus: sfxBus })
    noise(1.0, 0.05, 'lowpass', 200, 0, 3800)
    ;[262, 330, 392].forEach((f, i) => tone({ freq: f / 2, endFreq: f, type: 'sine', dur: 0.9, vol: 0.05, attack: 0.6, delay: 0.1 + i * 0.05, bus: sfxBus }))
  },
  // Trouble: a two-tone siren-like warning, short and sharp, then a low thud.
  alarm: () => {
    ;[0, 0.22, 0.44].forEach((d) => {
      tone({ freq: 880, endFreq: 660, type: 'square', dur: 0.18, vol: 0.06, delay: d, bus: sfxBus, lowpass: 2600 })
      tone({ freq: 660, endFreq: 880, type: 'square', dur: 0.18, vol: 0.05, delay: d + 0.11, bus: sfxBus, lowpass: 2600 })
    })
    tone({ freq: 110, endFreq: 55, type: 'sine', dur: 0.5, vol: 0.16, delay: 0.7, bus: sfxBus })
  },
  // Something bizarre walks in: a wobbly theremin glide and a cartoon "boing".
  oddity: () => {
    ;[0, 0.09, 0.18, 0.27, 0.36, 0.45].forEach((d, i) => tone({ freq: 520 + (i % 2) * 70, endFreq: 560 + ((i + 1) % 2) * 70, type: 'sine', dur: 0.12, vol: 0.06, delay: d, bus: sfxBus }))
    tone({ freq: 330, endFreq: 880, type: 'triangle', dur: 0.35, vol: 0.07, delay: 0.55, bus: sfxBus })
    tone({ freq: 160, endFreq: 240, type: 'square', dur: 0.12, vol: 0.05, delay: 0.92, bus: sfxBus, lowpass: 900 })
    tone({ freq: 240, endFreq: 140, type: 'square', dur: 0.16, vol: 0.05, delay: 1.04, bus: sfxBus, lowpass: 900 })
  },
  // The rush is over: a long exhale (a falling pad) and a soft chime.
  calmIn: () => {
    noise(0.9, 0.035, 'lowpass', 1800, 0, 250)
    ;[659, 587, 523].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.9, vol: 0.06, attack: 0.05, delay: 0.1 + i * 0.22, bus: sfxBus }))
    tone({ freq: 1568, type: 'sine', dur: 0.8, vol: 0.035, delay: 0.75, bus: sfxBus })
  },
  stCommon: () => {
    tone({ freq: 660, type: 'triangle', dur: 0.08, vol: 0.06, bus: sfxBus })
    tone({ freq: 880, type: 'triangle', dur: 0.12, vol: 0.05, delay: 0.07, bus: sfxBus })
  },
  stUncommon: () => {
    ;[523, 659, 784].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.16, vol: 0.09, delay: i * 0.07, bus: sfxBus }))
    tone({ freq: 1568, type: 'sine', dur: 0.35, vol: 0.04, delay: 0.21, bus: sfxBus })
  },
  stRare: () => {
    ;[587, 740, 880, 1175].forEach((f, i) => tone({ freq: f, dur: 0.14, vol: 0.08, delay: i * 0.075, bus: sfxBus, lowpass: 3200 }))
    tone({ freq: 2349, type: 'sine', dur: 0.7, vol: 0.06, delay: 0.3, bus: sfxBus })
    tone({ freq: 3136, type: 'sine', dur: 0.5, vol: 0.03, delay: 0.34, bus: sfxBus })
  },
  stEpic: () => {
    noise(0.6, 0.04, 'lowpass', 500, 0, 4000)
    ;[392, 494, 587, 784].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 1.1 - i * 0.1, vol: 0.07, attack: 0.12, delay: 0.25 + i * 0.05, bus: sfxBus }))
    ;[1568, 1976, 2349, 3136].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.25, vol: 0.035, delay: 0.45 + i * 0.07, bus: sfxBus }))
  },
  stLegendary: () => {
    tone({ freq: 110, endFreq: 55, type: 'sine', dur: 1.2, vol: 0.16, bus: sfxBus })
    noise(0.9, 0.05, 'lowpass', 300, 0, 5000)
    ;[523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.16, vol: 0.09, delay: 0.2 + i * 0.1, bus: sfxBus, lowpass: 3500 }))
    ;[523, 659, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 1.6, vol: 0.055, attack: 0.08, delay: 0.62 + i * 0.03, bus: sfxBus }))
    ;[2093, 2637, 3136, 4186].forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.4, vol: 0.03, delay: 0.75 + i * 0.12, bus: sfxBus }))
  },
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
const JITTER: Readonly<Record<Family, number>> = { ui: 0, music: 0, money: 0.3, paper: 0.8, plastic: 0.7, metal: 0.5, voice: 0.6 }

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

/** Plays an effect. Returns false when it was skipped (muted, repeated too fast, or no voice left for its priority). */
export function play(name: Sfx, semitones = 0): boolean {
  if (!ctx || ctx.state !== 'running' || sfxLevel <= 0) return false
  const now = performance.now()
  const gap = MIN_GAP[name] ?? DEFAULT_GAP
  if (now - (lastPlayed.get(name) ?? -1e9) < gap) return false
  if (!admits(priorityOf(name), activeVoices, voiceCap())) return false
  lastPlayed.set(name, now)
  const spread = JITTER[familyOf(name)]
  pitchMul = 2 ** ((semitones + (spread ? (Math.random() * 2 - 1) * spread : 0)) / 12)
  EFFECTS[name]()
  pitchMul = 1
  return true
}

/** Voices sounding now (for tests). */
export function voices(): number {
  return activeVoices
}

// ---- música ----

function playNote(kind: 'pad' | 'bass' | 'keys' | 'kick' | 'brush', t: number, secs: number, midi: number, vol: number): void {
  if (!ctx || !musicBus) return
  if (kind === 'brush') {
    if (!noiseBuffer) return
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = 5200
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
    src.connect(f)
    f.connect(g)
    g.connect(musicBus)
    src.start(t, Math.random() * 0.5)
    src.stop(t + 0.2)
    src.onended = () => {
      src.disconnect()
      g.disconnect()
    }
    return
  }
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  osc.frequency.value = midiToHz(midi)
  let end = secs
  if (kind === 'kick') {
    osc.type = 'sine'
    osc.frequency.setValueAtTime(130, t)
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14)
    filter.frequency.value = 400
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    end = 0.22
  } else if (kind === 'pad') {
    osc.type = 'triangle'
    filter.frequency.value = 900
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(1.2, secs * 0.45))
    g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  } else if (kind === 'bass') {
    osc.type = 'sine'
    filter.frequency.value = 500
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  } else {
    // Electric piano: a sine plus a quiet octave that dies away fast, soft attack.
    osc.type = 'sine'
    filter.frequency.setValueAtTime(3200, t)
    filter.frequency.exponentialRampToValueAtTime(900, t + secs)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
    g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.25)
    g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
    if (!lite) {
      const bell = ctx.createOscillator()
      const bg = ctx.createGain()
      bell.type = 'sine'
      bell.frequency.value = midiToHz(midi) * 2
      bg.gain.setValueAtTime(vol * 0.5, t)
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35)
      bell.connect(bg)
      bg.connect(musicBus)
      bell.start(t)
      bell.stop(t + 0.4)
      bell.onended = () => {
        bell.disconnect()
        bg.disconnect()
      }
    }
  }
  osc.connect(filter)
  filter.connect(g)
  g.connect(musicBus)
  osc.start(t)
  osc.stop(t + end + 0.05)
  osc.onended = () => {
    osc.disconnect()
    filter.disconnect()
    g.disconnect()
  }
}

/** A few soft vinyl pops per bar: the "old record" warmth. */
function crackle(t: number, secs: number): void {
  if (!ctx || !noiseBuffer || !musicBus) return
  const pops = 3 + Math.floor(Math.random() * 3)
  for (let i = 0; i < pops; i++) {
    const at = t + Math.random() * secs
    const src = ctx.createBufferSource()
    src.buffer = noiseBuffer
    const f = ctx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = 2500
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.004 + Math.random() * 0.01, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.012)
    src.connect(f)
    f.connect(g)
    g.connect(musicBus)
    src.start(at, Math.random() * 0.8)
    src.stop(at + 0.02)
    src.onended = () => {
      src.disconnect()
      g.disconnect()
    }
  }
}

function scheduleMusic(): void {
  if (!ctx || mode === 'off' || ctx.state !== 'running') return
  if (recorded(mode)) {
    nextBarTime = ctx.currentTime + 0.1
    return
  }
  const secPerBeat = 60 / bpmOf(mode)
  if (nextBarTime < ctx.currentTime) nextBarTime = ctx.currentTime + 0.1
  while (nextBarTime < ctx.currentTime + LOOKAHEAD_S) {
    for (const n of planBar(mode, barIndex, !lite)) {
      playNote(n.kind, nextBarTime + n.beat * secPerBeat, n.beats * secPerBeat, n.midi, n.vol)
    }
    if (!lite) crackle(nextBarTime, BEATS_PER_BAR * secPerBeat)
    nextBarTime += BEATS_PER_BAR * secPerBeat
    barIndex++
  }
}

function startMusicLoop(): void {
  if (timer || !ctx) return
  timer = setInterval(scheduleMusic, 120)
  scheduleMusic()
}

/** Switches the music (takes effect from the next bar). 'off' stops scheduling. */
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
    nextBarTime = Math.max(nextBarTime, t + 0.4)
  }
  syncTracks()
  if (next === 'off') {
    if (timer) clearInterval(timer)
    timer = null
    return
  }
  if (ctx) startMusicLoop()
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

/** Plays the scene's playlist (null = stop recorded music). Same scene: nothing changes. */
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

/** True when recorded music covers this scene (the generated music then stays quiet). */
function recorded(m: MusicMode): boolean {
  return canStream() && (Boolean(TRACKS[m]) || (m === 'novel' && trackEl !== null))
}

function syncTracks(): void {
  if (!canStream()) return
  const list = TRACKS[mode]
  if (list) playTracks(mode, list)
  else if (mode !== 'novel') playTracks(mode, null)
}

/*
 * Ambience: a recorded rain loop (CC0) on rainy days, soft, under the music.
 */
let rainWanted = false
let rainGain: GainNode | null = null
let rainSrc: AudioBufferSourceNode | null = null
let rainLoading = false

async function startRain(): Promise<void> {
  if (!ctx || !ambBus || rainSrc || rainLoading) return
  rainLoading = true
  try {
    const data = await (await fetch(audioUrl(RAIN_LOOP))).arrayBuffer()
    const buf = await ctx.decodeAudioData(data)
    if (!ctx || !ambBus || rainSrc) return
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
  } catch {
    // No rain file: silence is fine.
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

/*
 * Ambience: synthesized background layers on their own bus (own slider). Continuous layers
 * (street, fan, radio hiss, crowd) are filtered noise whose gains follow ambientMix; short
 * events (a car passing, birds, crickets, a radio tune, a far voice) are scheduled by chance.
 */
let ambPlace: AmbientPlace | null = null
let ambPart: DayPart = 'day'
let ambBusy = 0
let ambTimer: ReturnType<typeof setInterval> | null = null
let ambNoise: AudioBuffer | null = null
let ambEvents = 0
const layerGain: Partial<Record<keyof AmbientMix, GainNode>> = {}

/** Loudness of each continuous layer at mix level 1. */
const LAYER_VOL = { street: 0.22, fan: 0.12, radio: 0.025, crowd: 0.1 } as const
const MAX_AMB_EVENTS = 10

function loopNoise(filterType: BiquadFilterType, freq: number, q: number): GainNode | null {
  if (!ctx || !ambBus) return null
  if (!ambNoise) {
    // Four seconds, so the loop seam is never heard.
    ambNoise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const d = ambNoise.getChannelData(0)
    let last = 0
    // Slightly "brown" noise: warmer, less hiss than white.
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04
      d[i] = last * 3.5
    }
  }
  const src = ctx.createBufferSource()
  src.buffer = ambNoise
  src.loop = true
  const f = ctx.createBiquadFilter()
  f.type = filterType
  f.frequency.value = freq
  if (f.Q) f.Q.value = q
  const g = ctx.createGain()
  g.gain.value = 0.0001
  src.connect(f)
  f.connect(g)
  g.connect(ambBus)
  src.start(0, Math.random() * 3)
  return g
}

function ensureLayers(): void {
  if (!ctx || !ambBus || layerGain.street) return
  layerGain.street = loopNoise('lowpass', 420, 0.7) ?? undefined
  layerGain.fan = loopNoise('bandpass', 220, 1.2) ?? undefined
  layerGain.radio = loopNoise('bandpass', 1800, 0.8) ?? undefined
  layerGain.crowd = loopNoise('bandpass', 650, 0.9) ?? undefined
  // The fan's blades: a slow wobble on its gain.
  if (layerGain.fan && !lite) {
    const lfo = ctx.createOscillator()
    const depth = ctx.createGain()
    lfo.frequency.value = 5.5
    depth.gain.value = 0.25
    const wob = ctx.createGain()
    wob.gain.value = 1
    lfo.connect(depth)
    depth.connect(wob.gain)
    layerGain.fan.disconnect()
    layerGain.fan.connect(wob)
    wob.connect(ambBus)
    lfo.start()
  }
}

function currentMix(): AmbientMix {
  return ambientMix(ambPlace, ambPart, ambBusy)
}

function applyAmbience(): void {
  if (!ctx || !ambBus) return
  const mix = currentMix()
  const on = mix !== SILENT && ambientLevel > 0
  if (on) ensureLayers()
  const t = ctx.currentTime
  for (const k of ['street', 'fan', 'radio', 'crowd'] as const) {
    layerGain[k]?.gain.setTargetAtTime(Math.max(0.0001, mix[k] * LAYER_VOL[k]), t, 1.2)
  }
  if (on && !ambTimer) ambTimer = setInterval(ambientTick, 400)
  if (!on && ambTimer) {
    clearInterval(ambTimer)
    ambTimer = null
  }
}

/** One short ambience sound on the ambience bus (own small voice budget). */
function ambTone(freq: number, endFreq: number, type: OscillatorType, at: number, dur: number, vol: number, band?: number): void {
  if (!ctx || !ambBus || ambEvents >= MAX_AMB_EVENTS) return
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), at + dur)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + Math.min(0.02, dur / 3))
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  let tail: AudioNode = osc
  if (band) {
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = band
    osc.connect(f)
    tail = f
  }
  tail.connect(g)
  g.connect(ambBus)
  ambEvents++
  osc.onended = () => {
    ambEvents--
    osc.disconnect()
    g.disconnect()
  }
  osc.start(at)
  osc.stop(at + dur + 0.03)
}

/** A car passing: filtered noise that swells and fades, its tone rising then falling (Doppler). */
function carPass(level: number): void {
  if (!ctx || !ambBus || !ambNoise || ambEvents >= MAX_AMB_EVENTS) return
  const t = ctx.currentTime
  const dur = 2.4 + Math.random() * 1.5
  const src = ctx.createBufferSource()
  src.buffer = ambNoise
  const f = ctx.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.setValueAtTime(260, t)
  f.frequency.exponentialRampToValueAtTime(700, t + dur * 0.5)
  f.frequency.exponentialRampToValueAtTime(240, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.35 * level), t + dur * 0.5)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f)
  f.connect(g)
  g.connect(ambBus)
  ambEvents++
  src.onended = () => {
    ambEvents--
    src.disconnect()
    g.disconnect()
  }
  src.start(t, Math.random() * 1.5)
  src.stop(t + dur + 0.05)
}

/** Pentatonic notes for the radio's far-away tune (original, random each time). */
const RADIO_NOTES = [392, 440, 523, 587, 659, 784]

function ambientTick(): void {
  if (!ctx || ctx.state !== 'running' || ambientLevel <= 0) return
  const mix = currentMix()
  const t = ctx.currentTime + 0.05
  const roll = Math.random
  if (mix.street > 0.2 && roll() < 0.035 * mix.street) carPass(mix.street)
  if (mix.birds > 0 && roll() < 0.06 * mix.birds) {
    const n = 2 + Math.floor(roll() * 3)
    const base = 2600 + roll() * 900
    for (let i = 0; i < n; i++) ambTone(base, base * 1.35, 'sine', t + i * 0.11, 0.07, 0.03 * mix.birds)
  }
  if (mix.crickets > 0 && roll() < 0.12 * mix.crickets) {
    for (let i = 0; i < 3; i++) ambTone(4300, 4200, 'sine', t + i * 0.055, 0.03, 0.012 * mix.crickets)
  }
  if (lite) return
  if (mix.radio > 0 && roll() < 0.05 * mix.radio) {
    // A short phrase, squeezed through a narrow band like a small AM speaker.
    const len = 3 + Math.floor(roll() * 4)
    for (let i = 0; i < len; i++) {
      const f = RADIO_NOTES[Math.floor(roll() * RADIO_NOTES.length)]!
      ambTone(f, f, 'triangle', t + i * 0.28, 0.26, 0.05 * mix.radio, 1000)
    }
  }
  if (mix.crowd > 0 && roll() < 0.1 * mix.crowd) {
    const f = 150 + roll() * 120
    ambTone(f, f * (0.85 + roll() * 0.3), 'square', t, 0.12, 0.012 * mix.crowd, 700)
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
