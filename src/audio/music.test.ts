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
    for (const mode of ['title', 'calm', 'tense'] as const) {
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

  it('title is soft (no arpeggio or hats) and lite mode drops them too', () => {
    expect(planBar('title', 0).some((n) => n.kind === 'arp' || n.kind === 'hat')).toBe(false)
    expect(planBar('calm', 0, false).some((n) => n.kind === 'arp' || n.kind === 'hat')).toBe(false)
    expect(planBar('calm', 0).some((n) => n.kind === 'arp')).toBe(true)
  })

  it('tense mode uses a different chord set', () => {
    const roots = (mode: 'calm' | 'tense') => [0, 1, 2, 3].map((b) => planBar(mode, b).find((n) => n.kind === 'bass')?.midi)
    expect(roots('tense')).not.toEqual(roots('calm'))
  })
})
