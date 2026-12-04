import { describe, expect, it } from 'vitest'
import { BEATS_PER_BAR, midiToHz, planBar } from './music'

describe('music plan', () => {
  it('midiToHz: A4 is 440 Hz and an octave doubles', () => {
    expect(midiToHz(69)).toBeCloseTo(440)
    expect(midiToHz(81)).toBeCloseTo(880)
  })

  it('is deterministic and repeats the 4-bar progression', () => {
    expect(planBar('calm', 2)).toEqual(planBar('calm', 2))
    const pads = (bar: number) => planBar('calm', bar).filter((n) => n.kind === 'pad').map((n) => n.midi)
    expect(pads(0)).toEqual(pads(4))
    expect(pads(0)).not.toEqual(pads(1))
  })

  it('every note stays inside its bar and has sane volume', () => {
    for (const mode of ['title', 'intro', 'calm', 'rain', 'night', 'tense', 'novel', 'summary', 'shop', 'scavenge', 'win', 'lose'] as const) {
      for (let bar = 0; bar < 16; bar++) {
        for (const n of planBar(mode, bar)) {
          expect(n.beat).toBeGreaterThanOrEqual(0)
          expect(n.beat).toBeLessThan(BEATS_PER_BAR)
          expect(n.vol).toBeGreaterThan(0)
          expect(n.vol).toBeLessThan(0.2)
        }
      }
    }
  })

  it('title has no drums and lite mode keeps only pad and bass', () => {
    expect(planBar('title', 0).some((n) => n.kind === 'kick' || n.kind === 'brush')).toBe(false)
    expect(planBar('calm', 0, false).every((n) => n.kind === 'pad' || n.kind === 'bass')).toBe(true)
    expect(planBar('calm', 0).some((n) => n.kind === 'keys')).toBe(true)
  })

  it('tense mode uses a different chord set', () => {
    const roots = (mode: 'calm' | 'tense') => [0, 1, 2, 3].map((b) => planBar(mode, b).find((n) => n.kind === 'bass')?.midi)
    expect(roots('tense')).not.toEqual(roots('calm'))
  })
})

describe('music scenes', () => {
  it('every scene has its own tempo or chords and slow scenes have no drums', async () => {
    const { bpmOf } = await import('./music')
    const scenes = ['title', 'intro', 'calm', 'rain', 'night', 'tense', 'novel', 'summary', 'shop', 'scavenge', 'win', 'lose'] as const
    const sig = new Set(scenes.map((m) => `${bpmOf(m)}:${[0, 1, 2, 3].map((b) => planBar(m, b).find((n) => n.kind === 'pad')?.midi).join(',')}`))
    expect(sig.size).toBe(scenes.length)
    for (const m of ['night', 'novel', 'lose', 'intro'] as const) {
      expect(planBar(m, 0).some((n) => n.kind === 'kick')).toBe(false)
    }
    expect(planBar('win', 0).some((n) => n.kind === 'kick')).toBe(true)
  })
})
