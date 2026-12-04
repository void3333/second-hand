import { describe, expect, it } from 'vitest'
import { createInitialState, weatherOf } from '../sim'
import type { GameState } from '../sim'
import { CHARACTERS } from './characters'
import { advance, choose, currentOf, isChoice, lineText, pickScene, startDialog } from './engine'
import type { Dialog, Scene, StoryCtx } from './engine'
import { SCENES } from './scenes'

function ctxFor(game: GameState, flags: string[] = []): StoryCtx {
  return { game, flags: new Set(flags), weather: weatherOf(game.day), rank: 0, affinity: {} }
}
const at = (day: number, patch: Partial<GameState> = {}): GameState => ({ ...createInitialState(1), day, ...patch })

describe('story content', () => {
  it('has unique scene ids and valid characters and faces', () => {
    const ids = SCENES.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    const faceOk = (who: string, face?: string) => who === 'narrator' || !face || face in { neutral: 1, happy: 1, angry: 1, worried: 1, surprised: 1 }
    for (const s of SCENES) {
      expect(s.steps.length).toBeGreaterThan(0)
      for (const step of s.steps) {
        const lines = isChoice(step) ? step.choice.flatMap((c) => c.reply) : [step]
        if (isChoice(step)) {
          expect(step.choice.length).toBeGreaterThanOrEqual(2)
          for (const c of step.choice) expect(c.reply.length).toBeGreaterThan(0)
        }
        for (const l of lines) {
          expect(l.who === 'narrator' || l.who in CHARACTERS).toBe(true)
          expect(faceOk(l.who, l.face)).toBe(true)
        }
      }
    }
  })

  it('every line has text for any state (functions do not throw)', () => {
    const ctx = ctxFor(at(105), ['ze-debt'])
    for (const s of SCENES) {
      for (const step of s.steps) {
        const lines = isChoice(step) ? step.choice.flatMap((c) => c.reply) : [step]
        for (const l of lines) expect(lineText(l, ctx).length).toBeGreaterThan(0)
      }
    }
  })

  it('story starts after day 1 and only one scene is picked at a time, in order', () => {
    expect(pickScene(SCENES, ctxFor(at(1)), new Set())).toBeUndefined()
    expect(pickScene(SCENES, ctxFor(at(2)), new Set())?.id).toBe('marta-1')
    expect(pickScene(SCENES, ctxFor(at(2)), new Set(['marta-1']))).toBeUndefined()
  })

  it('the debt arc follows the flags', () => {
    const late = at(50)
    const ids = (flags: string[], seen: string[]) => pickScene(SCENES, ctxFor(late, flags), new Set(seen))?.id
    expect(ids([], ['marta-1', 'ze-phone-1', 'tigrao-1', 'moura-1', 'shop-move'])).not.toBe('tigrao-2')
    expect(ids(['ze-debt'], ['marta-1', 'ze-phone-1', 'tigrao-1', 'moura-1', 'shop-move', 'rain-1'])).toBe('tigrao-2')
  })
})

describe('story engine', () => {
  const scene: Scene = {
    id: 't',
    chapter: 'c',
    title: 't',
    when: () => true,
    steps: [
      { who: 'narrator', text: 'a' },
      { who: 'player', text: 'skipped', when: () => false },
      { choice: [{ text: 'x', reply: [{ who: 'player', text: 'r1' }, { who: 'player', text: 'r2' }] }, { text: 'y', reply: [{ who: 'player', text: 'ry' }] }] },
      { who: 'narrator', text: 'end' },
    ],
  }
  const ctx = ctxFor(at(2))
  const text = (d: Dialog) => {
    const c = currentOf(scene, d)
    return c?.kind === 'line' ? lineText(c.line, ctx) : c?.kind
  }

  it('walks lines, skips conditional ones, offers the choice, plays the reply, then continues', () => {
    let d = startDialog(scene, ctx)!
    expect(text(d)).toBe('a')
    d = advance(scene, d, ctx)!
    expect(text(d)).toBe('choice')
    const picked = choose(scene, d, 0, ctx)!
    d = picked.dialog!
    expect(text(d)).toBe('r1')
    d = advance(scene, d, ctx)!
    expect(text(d)).toBe('r2')
    d = advance(scene, d, ctx)!
    expect(text(d)).toBe('end')
    expect(advance(scene, d, ctx)).toBeNull()
  })

  it('a choice cannot be picked when there is none, nor out of range', () => {
    const d = startDialog(scene, ctx)!
    expect(choose(scene, d, 0, ctx)).toBeNull()
    const atChoice = advance(scene, d, ctx)!
    expect(choose(scene, atChoice, 9, ctx)).toBeNull()
  })
})
