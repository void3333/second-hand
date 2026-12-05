import { describe, expect, it } from 'vitest'
import { morningMail } from './mail'
import type { MailContext } from './mail'
import { expectCleanText } from './testText'

const ctx: MailContext = {
  day: 3, money: 70, reputation: 25, heat: 2, premises: 'shop',
  rentDueInDays: 3, lastSales: ['Rádio do Pátio'],
}

describe('correio da manhã', () => {
  it('varia pelo menos 65% entre as manhãs com carta de 1.000 sementes e mantém a mesma semente estável', () => {
    const generate = () => Array.from({ length: 1000 }, (_, seed) => morningMail(seed, ctx))
    const results = generate()
    expect(results).toEqual(generate())
    const nonempty = results.filter(mail => mail.length > 0)
    expect(nonempty.length).toBeLessThan(950)
    expect(new Set(nonempty.map(mail => JSON.stringify(mail))).size / nonempty.length).toBeGreaterThan(0.65)
    expect(new Set(results.map(mail => mail.length))).toEqual(new Set([0, 1, 2, 3, 4]))
    const letters = results.flat()
    expect(new Set(letters.map(letter => letter.kind)).size).toBe(7)
    expect(letters.some(letter => letter.itemHint?.rarity === 'epic')).toBe(true)
    expect(letters.some(letter => letter.itemHint?.strange)).toBe(true)
    for (const mail of results) expect(new Set(mail.map(letter => letter.id)).size).toBe(mail.length)
    for (const { from, subject, body } of letters) for (const text of [from, subject, body]) expectCleanText(text)
  })

  it('mantém capítulos consecutivos com a mesma identificação, mesmo trocando a semente', () => {
    const mail = [9, 10, 11, 12].map(day => morningMail(day * 17, { ...ctx, day })[0])
    expect(mail.map(letter => letter.chainStep)).toEqual([1, 2, 3, 4])
    expect(new Set(mail.map(letter => letter.chainId)).size).toBe(1)
    expect(new Set(mail.map(letter => letter.body)).size).toBe(4)
    expect(morningMail(21, { ...ctx, day: 13 }).some(letter => letter.kind === 'mystery')).toBe(false)
  })

  it('condiciona cobranças e pagamentos ao contexto', () => {
    const quiet = { ...ctx, money: 500, heat: 0, rentDueInDays: 12, lastSales: [] }
    for (let seed = 0; seed < 100; seed++) {
      expect(morningMail(seed, quiet).every(letter => letter.money === undefined)).toBe(true)
    }
  })
})
