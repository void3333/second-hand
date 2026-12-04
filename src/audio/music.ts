/**
 * Cozy generative music: a slow lo-fi loop with seventh chords, soft electric piano, a round bass,
 * a gentle kick and brushes, plus vinyl crackle (engine.ts). planBar is pure so it can be tested.
 */
export type MusicMode = 'off' | 'title' | 'calm' | 'tense'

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

export const BPM: Readonly<Record<Exclude<MusicMode, 'off'>, number>> = { title: 62, calm: 72, tense: 84 }

interface Chord {
  readonly root: number
  /** Chord tones above the root, in semitones. */
  readonly tones: readonly number[]
}

const MAJ7 = [0, 4, 7, 11]
const MIN7 = [0, 3, 7, 10]
const DOM7 = [0, 4, 7, 10]

/** Calm: Fmaj7 - Em7 - Dm7 - Cmaj7 (warm and open). */
const CALM: readonly Chord[] = [
  { root: 53, tones: MAJ7 },
  { root: 52, tones: MIN7 },
  { root: 50, tones: MIN7 },
  { root: 48, tones: MAJ7 },
]
/** Title: Cmaj7 - Am7 - Fmaj7 - G6, slower and dreamier. */
const TITLE: readonly Chord[] = [
  { root: 48, tones: MAJ7 },
  { root: 57, tones: MIN7 },
  { root: 53, tones: MAJ7 },
  { root: 55, tones: [0, 4, 7, 9] },
]
/** Tense: still soft, but leans on minor and a dominant: Am7 - Dm7 - E7 - Am7. */
const TENSE: readonly Chord[] = [
  { root: 57, tones: MIN7 },
  { root: 50, tones: MIN7 },
  { root: 52, tones: DOM7 },
  { root: 57, tones: MIN7 },
]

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
  const chords = mode === 'tense' ? TENSE : mode === 'title' ? TITLE : CALM
  const chord = chords[((bar % 4) + 4) % 4]
  if (!chord) return []
  const notes: Note[] = []

  // Pad: the whole chord, one octave up, slow swell.
  for (const t of chord.tones) {
    notes.push({ kind: 'pad', beat: 0, beats: BEATS_PER_BAR, midi: chord.root + 12 + t, vol: 0.03 })
  }
  // Round bass: root on 1, fifth on the "and" of 3.
  notes.push({ kind: 'bass', beat: 0, beats: 2.2, midi: chord.root - 12, vol: 0.12 })
  notes.push({ kind: 'bass', beat: 2.67, beats: 1.2, midi: chord.root - 5, vol: 0.08 })
  if (!rich) return notes

  // Electric piano: a soft stab on the downbeat, then a few melody notes from the chord tones.
  const tones = chord.tones
  if (mode !== 'title') {
    for (const t of tones.slice(1)) {
      notes.push({ kind: 'keys', beat: 0.02, beats: 1.4, midi: chord.root + 12 + t, vol: 0.03 })
    }
  }
  const slots = mode === 'title' ? [1.67, 3] : [1.33, 2, 2.67, 3.33]
  slots.forEach((beat, i) => {
    const roll = hash(bar, i)
    if (roll < (mode === 'title' ? 0.25 : 0.32)) return // rest: let it breathe
    const tone = tones[Math.floor(hash(bar, i + 11) * tones.length)] ?? 0
    const octave = hash(bar, i + 23) < 0.5 ? 24 : 12
    notes.push({ kind: 'keys', beat, beats: 1.1, midi: chord.root + octave + tone, vol: 0.042 })
  })

  if (mode !== 'title') {
    notes.push({ kind: 'kick', beat: 0, beats: 0.3, midi: 0, vol: 0.16 })
    notes.push({ kind: 'kick', beat: 2.67, beats: 0.3, midi: 0, vol: 0.1 })
    notes.push({ kind: 'brush', beat: 1, beats: 0.2, midi: 0, vol: 0.028 })
    notes.push({ kind: 'brush', beat: 3, beats: 0.2, midi: 0, vol: 0.028 })
    if (mode === 'tense') notes.push({ kind: 'brush', beat: 2, beats: 0.2, midi: 0, vol: 0.02 })
  }
  return notes
}
