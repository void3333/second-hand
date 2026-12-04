/**
 * Generative background music: a slow lo-fi loop in A minor (Am - F - C - G), built bar by bar.
 * planBar is pure (same input, same notes) so it can be tested; engine.ts plays the notes.
 */
export type MusicMode = 'off' | 'title' | 'calm' | 'tense'

export interface Note {
  readonly kind: 'pad' | 'bass' | 'arp' | 'hat'
  /** Start, in beats from the bar start. */
  readonly beat: number
  readonly beats: number
  /** MIDI note (ignored for hat). */
  readonly midi: number
  readonly vol: number
}

export const BEATS_PER_BAR = 4

export const BPM: Readonly<Record<Exclude<MusicMode, 'off'>, number>> = { title: 66, calm: 78, tense: 98 }

/** Chord roots (MIDI) for the 4-bar loop, and the third (minor/major) above each. */
const PROGRESSION = [
  { root: 57, third: 3 }, // Am
  { root: 53, third: 4 }, // F
  { root: 60, third: 4 }, // C
  { root: 55, third: 4 }, // G
] as const

/** The tense loop swaps in darker chords: Am - Dm - E - Am (E as a plain fifth). */
const TENSE = [
  { root: 57, third: 3 },
  { root: 62, third: 3 },
  { root: 64, third: 4 },
  { root: 57, third: 3 },
] as const

/** Small repeatable arpeggio shapes (offsets in semitones from the chord root). */
const ARP_SHAPES: readonly (readonly number[])[] = [
  [12, 15, 19, 15, 24, 19, 15, 19],
  [12, 19, 24, 19, 15, 19, 12, 15],
  [12, 16, 19, 24, 19, 16, 12, 16],
]

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

/** Notes of one bar. `bar` counts up forever; the progression repeats every 4 bars. */
export function planBar(mode: Exclude<MusicMode, 'off'>, bar: number, rich = true): Note[] {
  const chords = mode === 'tense' ? TENSE : PROGRESSION
  const chord = chords[((bar % 4) + 4) % 4]
  if (!chord) return []
  const notes: Note[] = []
  const volume = mode === 'title' ? 1.15 : 1

  // Pad: root, third and fifth held for the whole bar.
  for (const interval of [0, chord.third, 7]) {
    notes.push({ kind: 'pad', beat: 0, beats: BEATS_PER_BAR, midi: chord.root + interval, vol: 0.045 * volume })
  }
  // Bass on beats 1 and 3 (a walking fifth on the tense loop).
  notes.push({ kind: 'bass', beat: 0, beats: 1.5, midi: chord.root - 12, vol: 0.11 })
  notes.push({ kind: 'bass', beat: 2, beats: 1.5, midi: chord.root - (mode === 'tense' ? 5 : 12), vol: 0.09 })

  if (rich && mode !== 'title') {
    const shape = ARP_SHAPES[Math.floor(bar / 4) % ARP_SHAPES.length] ?? ARP_SHAPES[0] ?? []
    // Rest on some steps so the loop breathes; deterministic from the bar number.
    shape.forEach((offset, i) => {
      if (mode === 'calm' && (i + bar) % 4 === 3) return
      notes.push({ kind: 'arp', beat: i * 0.5, beats: 0.45, midi: chord.root + offset, vol: mode === 'tense' ? 0.034 : 0.026 })
    })
    for (let i = 0; i < 4; i++) {
      notes.push({ kind: 'hat', beat: i + 0.5, beats: 0.1, midi: 0, vol: mode === 'tense' ? 0.03 : 0.018 })
    }
  }
  return notes
}
