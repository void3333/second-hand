import { describe, expect, it } from 'vitest'
import { ENCOUNTERS, FOLLOWUPS, encountersFor } from './encounters'
import { renderText } from './engine'
import type { Step, StoryCtx } from './engine'
import { createInitialState } from '../sim'

const ctx = (day: number): StoryCtx => ({ game: { ...createInitialState(1), day }, flags: new Set(), weather: 'clear', rank: 0, affinity: {} })

function* texts(steps: readonly Step[]): Generator<string> {
  for (const st of steps) {
    if ('choice' in st) for (const c of st.choice) { yield c.text; yield* texts(c.reply) }
    else if (typeof st.text === 'string') yield st.text
  }
}

describe('encounters (conversations that change the deal)', () => {
  it('has many encounters with unique ids, every tone and at least one choice each', () => {
    expect(ENCOUNTERS.length).toBeGreaterThanOrEqual(30)
    expect(new Set(ENCOUNTERS.map((e) => e.id)).size).toBe(ENCOUNTERS.length)
    expect(new Set(ENCOUNTERS.map((e) => e.tone)).size).toBe(5)
    for (const e of ENCOUNTERS) expect(e.steps.some((s) => 'choice' in s), e.id).toBe(true)
  })

  it('every scheduled follow-up exists', () => {
    const ids = new Set(FOLLOWUPS.map((f) => f.id))
    for (const e of ENCOUNTERS)
      for (const st of e.steps) if ('choice' in st) for (const c of st.choice) if (c.schedule) expect(ids.has(c.schedule.scene), `${e.id} → ${c.schedule.scene}`).toBe(true)
  })

  it('fills every placeholder and picks a variant', () => {
    const vars = { nome: 'Dona Cida', item: 'Rádio', preco: 'R$ 40', tabela: 'R$ 60', seed: '7' }
    for (const e of [...ENCOUNTERS.map((x) => x.steps), ...FOLLOWUPS.map((f) => f.steps)])
      for (const t of texts(e)) expect(renderText(t, vars), t).not.toMatch(/[{}]/)
    expect(['a', 'b']).toContain(renderText('{a|b}', { seed: '3' }))
  })

  it('offers something for sellers and customers from day 1, and respects minDay', () => {
    expect(encountersFor('seller', 'seller-honest', ctx(1), {}).length).toBeGreaterThan(0)
    expect(encountersFor('buyer', 'buyer-haggler', ctx(1), {}).length).toBeGreaterThan(0)
    expect(encountersFor('seller', 'seller-shady', ctx(1), {}).some((e) => (e.minDay ?? 1) > 1)).toBe(false)
  })
})
