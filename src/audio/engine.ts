import { BEATS_PER_BAR, bpmOf, midiToHz, planBar } from './music'
import type { MusicMode } from './music'
import { RAIN_LOOP, TRACKS, audioUrl } from './tracks'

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

type Ctx = AudioContext

let ctx: Ctx | null = null
let master: GainNode | null = null
let sfxBus: GainNode | null = null
let musicBus: GainNode | null = null
let musicLP: BiquadFilterNode | null = null
let muffled = false
let noiseBuffer: AudioBuffer | null = null
let sfxLevel = 0.7
let musicLevel = 0.5
let lite = false
let mode: MusicMode = 'off'
let nextBarTime = 0
let barIndex = 0
let timer: ReturnType<typeof setInterval> | null = null
let activeVoices = 0
const lastPlayed = new Map<Sfx, number>()

const MAX_VOICES = 28
const LOOKAHEAD_S = 0.5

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
    sfxBus.connect(master)
    musicBus.connect(musicLP)
    musicLP.connect(master)
    applyLevels()
    setTimeout(() => {
      syncTracks()
      applyRain()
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
}

/** Pause/menu: the music goes behind a wall (muffled and quieter) until you come back. */
export function setMuffled(on: boolean): void {
  if (on === muffled) return
  muffled = on
  applyLevels()
}

export function setLevels(music: number, sfx: number): void {
  musicLevel = music
  sfxLevel = sfx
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
  if (!ctx || !o.bus || activeVoices >= (lite ? 14 : MAX_VOICES)) return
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
  if (!ctx || !noiseBuffer || !sfxBus || activeVoices >= (lite ? 14 : MAX_VOICES)) return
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
}

/** Same sound at most this often (ms): stops floods from fast clicking or dragging. */
const MIN_GAP: Partial<Record<Sfx, number>> = { click: 40, tick: 45, type: 28, snap: 60, pickup: 60, coin: 60 }

export function play(name: Sfx, semitones = 0): void {
  if (!ctx || ctx.state !== 'running' || sfxLevel <= 0) return
  const now = performance.now()
  const gap = MIN_GAP[name] ?? 0
  if (gap > 0 && now - (lastPlayed.get(name) ?? -1e9) < gap) return
  lastPlayed.set(name, now)
  pitchMul = 2 ** (semitones / 12)
  EFFECTS[name]()
  pitchMul = 1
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
  if (!ctx || !musicBus || rainSrc || rainLoading) return
  rainLoading = true
  try {
    const data = await (await fetch(audioUrl(RAIN_LOOP))).arrayBuffer()
    const buf = await ctx.decodeAudioData(data)
    if (!ctx || !musicBus || rainSrc) return
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    rainGain = ctx.createGain()
    rainGain.gain.value = 0.0001
    src.connect(rainGain)
    rainGain.connect(musicBus)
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
  if (!ctx || !musicBus) return
  if (rainWanted && !rainSrc) void startRain()
  if (rainGain) rainGain.gain.setTargetAtTime(rainWanted ? 0.55 : 0.0001, ctx.currentTime, 1.5)
}

/** Rain under the music (volume follows the music slider). */
export function setRain(on: boolean): void {
  rainWanted = on
  applyRain()
}

/** Time of day (kept for callers; the recorded ambience does not change with it yet). */
export function setAmbientPart(part: 'day' | 'evening' | 'night'): void {
  void part
}

export function isReady(): boolean {
  return ctx !== null && ctx.state === 'running'
}
