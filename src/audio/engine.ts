import { BEATS_PER_BAR, bpmOf, midiToHz, planBar } from './music'
import type { MusicMode } from './music'

/**
 * WebAudio engine: synthesized effects and generative music. No audio files, no dependencies.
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
  if (next === 'off') {
    if (timer) clearInterval(timer)
    timer = null
    return
  }
  if (ctx) startMusicLoop()
}

/*
 * Ambience: what you hear under the music. Rain is three soft layers (a muffled bed that
 * breathes with slow gusts, a distant low rumble, and scattered droplets panned left/right,
 * plus the gutter dripping into the bucket now and then). Dry days get a bird now and then in
 * the morning and crickets at night. Everything sits low, under the music bus.
 */
let rainWanted = false
let ambientPart: 'day' | 'evening' | 'night' = 'day'
let rainNodes: { gain: GainNode; srcs: AudioBufferSourceNode[]; lfo: OscillatorNode } | null = null
let ambTimer: ReturnType<typeof setInterval> | null = null
let nextDrop = 0
let nextDrip = 0
let nextCritter = 0

/** Brown-ish noise (smoother than white): the base of the rain bed. */
let brownBuffer: AudioBuffer | null = null
function brown(c: Ctx): AudioBuffer {
  if (brownBuffer) return brownBuffer
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  brownBuffer = buf
  return buf
}

function startRainBed(c: Ctx, out: GainNode): void {
  const gain = c.createGain()
  gain.gain.value = 0.0001
  gain.connect(out)
  // Bed: brown noise, band-limited, like rain on a roof heard from inside.
  const bed = c.createBufferSource()
  bed.buffer = brown(c)
  bed.loop = true
  const bedLp = c.createBiquadFilter()
  bedLp.type = 'lowpass'
  bedLp.frequency.value = 1600
  const bedHp = c.createBiquadFilter()
  bedHp.type = 'highpass'
  bedHp.frequency.value = 180
  const bedGain = c.createGain()
  bedGain.gain.value = 0.55
  bed.connect(bedHp).connect(bedLp).connect(bedGain).connect(gain)
  // Hiss: a thin, very quiet layer of the finer drops.
  const hiss = c.createBufferSource()
  hiss.buffer = noiseBuffer
  hiss.loop = true
  const hissBp = c.createBiquadFilter()
  hissBp.type = 'bandpass'
  hissBp.frequency.value = 3800
  hissBp.Q.value = 0.6
  const hissGain = c.createGain()
  hissGain.gain.value = 0.06
  hiss.connect(hissBp).connect(hissGain).connect(gain)
  // Gusts: a slow LFO breathing the bed's volume.
  const lfo = c.createOscillator()
  lfo.frequency.value = 0.07
  const lfoAmt = c.createGain()
  lfoAmt.gain.value = 0.2
  lfo.connect(lfoAmt).connect(bedGain.gain)
  bed.start()
  hiss.start()
  lfo.start()
  rainNodes = { gain, srcs: [bed, hiss], lfo }
}

/** One droplet: a tiny filtered click somewhere left or right. */
function droplet(c: Ctx, out: GainNode, when: number, vol: number): void {
  if (!noiseBuffer) return
  const src = c.createBufferSource()
  src.buffer = noiseBuffer
  src.playbackRate.value = 0.8 + Math.random() * 0.6
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1800 + Math.random() * 3200
  bp.Q.value = 6
  const g = c.createGain()
  g.gain.setValueAtTime(vol, when)
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.03 + Math.random() * 0.03)
  const pan = c.createStereoPanner()
  pan.pan.value = Math.random() * 1.6 - 0.8
  src.connect(bp).connect(g).connect(pan).connect(out)
  src.start(when, Math.random() * 0.5, 0.08)
}

/** The gutter dripping into the bucket: a soft "plink" with a falling pitch. */
function drip(c: Ctx, out: GainNode, when: number): void {
  const o = c.createOscillator()
  o.type = 'sine'
  const f = 1200 + Math.random() * 500
  o.frequency.setValueAtTime(f, when)
  o.frequency.exponentialRampToValueAtTime(f * 0.55, when + 0.12)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, when)
  g.gain.exponentialRampToValueAtTime(0.03, when + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.22)
  const pan = c.createStereoPanner()
  pan.pan.value = 0.55
  o.connect(g).connect(pan).connect(out)
  o.start(when)
  o.stop(when + 0.25)
}

function chirp(c: Ctx, out: GainNode, when: number): void {
  // A small bird: two or three quick upward whistles.
  const n = 2 + Math.floor(Math.random() * 2)
  const base = 2600 + Math.random() * 1200
  const pan = c.createStereoPanner()
  pan.pan.value = Math.random() * 1.4 - 0.7
  pan.connect(out)
  for (let i = 0; i < n; i++) {
    const t = when + i * 0.11
    const o = c.createOscillator()
    o.frequency.setValueAtTime(base, t)
    o.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.07)
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.012, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08)
    o.connect(g).connect(pan)
    o.start(t)
    o.stop(t + 0.09)
  }
}

function crickets(c: Ctx, out: GainNode, when: number): void {
  // A cricket: a short train of high pulses.
  const f = 4300 + Math.random() * 500
  const pan = c.createStereoPanner()
  pan.pan.value = Math.random() * 1.6 - 0.8
  pan.connect(out)
  for (let i = 0; i < 6; i++) {
    const t = when + i * 0.045
    const o = c.createOscillator()
    o.frequency.value = f
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.006, t + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
    o.connect(g).connect(pan)
    o.start(t)
    o.stop(t + 0.035)
  }
}

function ambienceTick(): void {
  if (!ctx || !musicBus || ctx.state !== 'running') return
  const c = ctx
  const now = c.currentTime
  const horizon = now + 0.3
  if (rainWanted && rainNodes) {
    while (nextDrop < horizon) {
      if (nextDrop < now) nextDrop = now
      droplet(c, rainNodes.gain, nextDrop, 0.05 + Math.random() * 0.12)
      nextDrop += 0.05 + Math.random() * 0.22
    }
    if (nextDrip < now) nextDrip = now + 1 + Math.random() * 3
    if (nextDrip < horizon) {
      drip(c, rainNodes.gain, nextDrip)
      nextDrip += 1.5 + Math.random() * 3.5
    }
    return
  }
  if (nextCritter < now) nextCritter = now + 3 + Math.random() * 6
  if (nextCritter < horizon) {
    if (ambientPart === 'day') chirp(c, musicBus, nextCritter)
    else if (ambientPart === 'night') crickets(c, musicBus, nextCritter)
    nextCritter += ambientPart === 'night' ? 0.8 + Math.random() * 2.2 : 6 + Math.random() * 10
  }
}

function applyRain(): void {
  if (!ctx || !noiseBuffer || !musicBus) return
  if (rainWanted && !rainNodes) startRainBed(ctx, musicBus)
  if (rainNodes) rainNodes.gain.gain.setTargetAtTime(rainWanted ? 0.09 : 0.0001, ctx.currentTime, 1.5)
  if (!ambTimer) ambTimer = setInterval(ambienceTick, 120)
}

/** Soft rain under the music (volume follows the music slider). */
export function setRain(on: boolean): void {
  rainWanted = on
  applyRain()
}

/** Time of day for the dry-day ambience (birds in the morning, crickets at night). */
export function setAmbientPart(part: 'day' | 'evening' | 'night'): void {
  ambientPart = part
  applyRain()
}

export function isReady(): boolean {
  return ctx !== null && ctx.state === 'running'
}
