import { describe, expect, it } from 'vitest'
import { CAST_WITH_ART } from '../store/castArt.gen'
import { commentFor } from './commentary'
import type { CommentSituation } from './commentary'
import { expectCleanText } from './testText'

const situations = [
  'lostCustomer', 'bigSale', 'combo', 'perfectDay', 'rushStart', 'rushWin', 'rushLoss', 'rentSoon',
  'fakeFound', 'robbery', 'loss', 'bigAchievement', 'oddity',
] satisfies CommentSituation[]

describe('comentários da loja', () => {
  it('repete a semente e produz pelo menos 45% de falas diferentes em 1.000 chamadas', () => {
    const ctx = { day: 15, neighborId: [...CAST_WITH_ART][0] }
    const generate = () => Array.from({ length: 1000 }, (_, seed) => commentFor(seed, situations[seed % situations.length], ctx))
    const comments = generate()
    expect(comments).toEqual(generate())
    expect(new Set(comments.map(comment => comment.text)).size).toBeGreaterThanOrEqual(450)
    expect(new Set(comments.map(comment => comment.who))).toEqual(new Set(['tio-ze', ctx.neighborId]))
    for (const comment of comments) expectCleanText(comment.text)
  })

  it('sempre usa o Tio Zé quando não há vizinho testemunhando', () => {
    for (const situation of situations) expect(commentFor(8, situation, { day: 15 }).who).toBe('tio-ze')
  })
})
