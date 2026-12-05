/**
 * Cozy generative music: a slow lo-fi loop with seventh chords, soft electric piano, a round bass,
 * a gentle kick and brushes, plus vinyl crackle (engine.ts). planBar is pure so it can be tested.
 */
/**
 * Music scenes: every situation of the game has its own chords, tempo and instruments,
 * so the soundtrack follows what you are doing (like mission music in big open-world games).
 */
export type MusicMode =
  | 'off'
  | 'title' // main menu
  | 'intro' // the opening story
  | 'calm' // the shop during the day (fallback)
  | 'morning' // 08:00-11:30: coffee and the radio
  | 'rush' // lunch and after-work rushes: busy, fun, a little frantic
  | 'afternoon' // 14:00-17:00: lazy sun on the counter
  | 'dusk' // the after-work light, warm and urgent
  | 'rain' // rainy day
  | 'night' // after 19:00
  | 'tense' // police on your tail
  | 'novel' // dialogue scenes
  | 'summary' // end of day report
  | 'shop' // buying upgrades
  | 'scavenge' // night scavenging
  | 'win'
  | 'lose'

export interface Note {
  readonly kind: 'pad' | 'bass' | 'keys' | 'kick' | 'brush'
  /** Start, in beats from the bar start. */
  readonly beat: number
  readonly beats: number
  /** MIDI note (ignored for kick/brush). */
  readonly midi: number
  readonly vol: number
}

export const BEATS_PER_BAR = 4

interface Chord {
  readonly root: number
  /** Chord tones above the root, in semitones. */
  readonly tones: readonly number[]
}

const MAJ7 = [0, 4, 7, 11]
const MIN7 = [0, 3, 7, 10]
const DOM7 = [0, 4, 7, 10]
const SIX = [0, 4, 7, 9]

const c = (root: number, tones: readonly number[]): Chord => ({ root, tones })

interface Scene {
  readonly bpm: number
  readonly chords: readonly Chord[]
  readonly drums: 'none' | 'brush' | 'soft' | 'groove'
  /** Chance (0-1) that a melody slot stays silent. */
  readonly rest: number
  readonly slots: readonly number[]
  /** Semitones added to melody octaves (24 = bell-like music box). */
  readonly high: boolean
  /** Soft stab on the downbeat. */
  readonly stab: boolean
}

const SCENES: Readonly<Record<Exclude<MusicMode, 'off'>, Scene>> = {
  title: { bpm: 62, chords: [c(48, MAJ7), c(57, MIN7), c(53, MAJ7), c(55, SIX)], drums: 'none', rest: 0.25, slots: [1.67, 3], high: false, stab: false },
  intro: { bpm: 58, chords: [c(53, MAJ7), c(57, MIN7), c(50, MIN7), c(55, SIX)], drums: 'none', rest: 0.45, slots: [1.67, 3.33], high: true, stab: false },
  calm: { bpm: 72, chords: [c(53, MAJ7), c(52, MIN7), c(50, MIN7), c(48, MAJ7)], drums: 'soft', rest: 0.32, slots: [1.33, 2, 2.67, 3.33], high: false, stab: true },
  morning: { bpm: 70, chords: [c(48, MAJ7), c(57, MIN7), c(53, MAJ7), c(55, SIX)], drums: 'brush', rest: 0.35, slots: [1, 2, 2.67, 3.33], high: true, stab: true },
  rush: { bpm: 104, chords: [c(50, MIN7), c(55, DOM7), c(48, MAJ7), c(57, DOM7)], drums: 'groove', rest: 0.16, slots: [0.5, 1, 1.5, 2, 2.5, 3, 3.5], high: false, stab: true },
  afternoon: { bpm: 64, chords: [c(53, MAJ7), c(52, MIN7), c(50, MIN7), c(55, SIX)], drums: 'brush', rest: 0.46, slots: [1.33, 2.67, 3.33], high: false, stab: false },
  dusk: { bpm: 80, chords: [c(51, MAJ7), c(48, MIN7), c(53, MIN7), c(46, DOM7)], drums: 'soft', rest: 0.26, slots: [1, 1.67, 2.33, 3, 3.5], high: false, stab: true },
  rain: { bpm: 64, chords: [c(50, MIN7), c(46, MAJ7), c(53, MAJ7), c(48, SIX)], drums: 'brush', rest: 0.4, slots: [1.33, 2.67, 3.33], high: false, stab: true },
  night: { bpm: 54, chords: [c(48, MAJ7), c(52, MIN7), c(57, MIN7), c(53, MAJ7)], drums: 'none', rest: 0.5, slots: [1, 2.33, 3.33], high: true, stab: false },
  tense: { bpm: 84, chords: [c(57, MIN7), c(50, MIN7), c(52, DOM7), c(57, MIN7)], drums: 'groove', rest: 0.32, slots: [1.33, 2, 2.67, 3.33], high: false, stab: true },
  novel: { bpm: 60, chords: [c(53, MAJ7), c(55, SIX), c(52, MIN7), c(57, MIN7)], drums: 'none', rest: 0.4, slots: [1, 2.5, 3.33], high: false, stab: false },
  summary: { bpm: 76, chords: [c(48, MAJ7), c(53, MAJ7), c(57, MIN7), c(55, SIX)], drums: 'soft', rest: 0.2, slots: [1, 1.67, 2.33, 3, 3.5], high: true, stab: true },
  shop: { bpm: 80, chords: [c(50, MIN7), c(55, DOM7), c(48, MAJ7), c(57, MIN7)], drums: 'brush', rest: 0.28, slots: [1.33, 2, 2.67, 3.33], high: false, stab: true },
  scavenge: { bpm: 68, chords: [c(57, MIN7), c(52, MIN7), c(50, MIN7), c(52, DOM7)], drums: 'brush', rest: 0.55, slots: [1.67, 3.33], high: false, stab: false },
  win: { bpm: 88, chords: [c(48, MAJ7), c(53, MAJ7), c(55, SIX), c(48, MAJ7)], drums: 'groove', rest: 0.12, slots: [0.67, 1.33, 2, 2.67, 3.33], high: true, stab: true },
  lose: { bpm: 50, chords: [c(57, MIN7), c(53, MAJ7), c(50, MIN7), c(52, DOM7)], drums: 'none', rest: 0.5, slots: [1.67, 3], high: false, stab: false },
}

export function bpmOf(mode: Exclude<MusicMode, 'off'>): number {
  return SCENES[mode].bpm
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/** Deterministic pseudo-random 0..1 from integers (same bar = same melody). */
function hash(a: number, b: number): number {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Notes of one bar. `bar` counts up forever; the progression repeats every 4 bars. */
export function planBar(mode: Exclude<MusicMode, 'off'>, bar: number, rich = true): Note[] {
  const sc = SCENES[mode]
  const chord = sc.chords[((bar % 4) + 4) % 4]
  if (!chord) return []
  const notes: Note[] = []
  const calmer = sc.drums === 'none'

  // Pad: the whole chord, one octave up, slow swell.
  for (const t of chord.tones) {
    notes.push({ kind: 'pad', beat: 0, beats: BEATS_PER_BAR, midi: chord.root + 12 + t, vol: 0.03 })
  }
  // Round bass: root on 1, fifth on the "and" of 3 (only the root in the slow scenes).
  notes.push({ kind: 'bass', beat: 0, beats: calmer ? 3.6 : 2.2, midi: chord.root - 12, vol: calmer ? 0.1 : 0.12 })
  if (!calmer) notes.push({ kind: 'bass', beat: 2.67, beats: 1.2, midi: chord.root - 5, vol: 0.08 })
  if (!rich) return notes

  const tones = chord.tones
  if (sc.stab) {
    for (const t of tones.slice(1)) notes.push({ kind: 'keys', beat: 0.02, beats: 1.4, midi: chord.root + 12 + t, vol: 0.03 })
  }
  sc.slots.forEach((beat, i) => {
    if (hash(bar, i) < sc.rest) return // rest: let it breathe
    const tone = tones[Math.floor(hash(bar, i + 11) * tones.length)] ?? 0
    const octave = sc.high ? (hash(bar, i + 23) < 0.7 ? 24 : 12) : hash(bar, i + 23) < 0.5 ? 24 : 12
    notes.push({ kind: 'keys', beat, beats: 1.1, midi: chord.root + octave + tone, vol: 0.042 })
  })

  if (sc.drums !== 'none') {
    if (sc.drums !== 'brush') {
      notes.push({ kind: 'kick', beat: 0, beats: 0.3, midi: 0, vol: sc.drums === 'groove' ? 0.18 : 0.16 })
      notes.push({ kind: 'kick', beat: 2.67, beats: 0.3, midi: 0, vol: 0.1 })
    }
    notes.push({ kind: 'brush', beat: 1, beats: 0.2, midi: 0, vol: 0.028 })
    notes.push({ kind: 'brush', beat: 3, beats: 0.2, midi: 0, vol: 0.028 })
    if (sc.drums === 'groove') {
      notes.push({ kind: 'brush', beat: 2, beats: 0.2, midi: 0, vol: 0.022 })
      notes.push({ kind: 'brush', beat: 3.5, beats: 0.2, midi: 0, vol: 0.016 })
    }
  }
  return notes
}
