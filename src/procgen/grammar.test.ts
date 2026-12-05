import { describe, expect, it } from 'vitest'
import { createGrammar } from './grammar'

const rules = {
  part: ['fita', 'rádio', 'cabo', 'console', 'válvula', 'placa', 'antena', 'controle', 'fonte', 'microfone'],
  finish: ['riscado', 'limpo', 'usado', 'guardado', 'lacrado', 'surrado', 'polido', 'antigo', 'brilhante', 'fosco'],
  place: ['do bairro', 'do porão', 'do galpão', 'da garagem', 'do centro', 'da feira', 'do estoque', 'do armário', 'da rua', 'do depósito'],
}
const phrase = (seed: number) => createGrammar(rules, seed).expand('#part.maiuscula# — #finish# — #place#')

describe('gramática procedural', () => {
  it('repete a sequência com a mesma semente e dá pelo menos 60% de resultados distintos', () => {
    const results = Array.from({ length: 1000 }, (_, seed) => phrase(seed))
    expect(results).toEqual(Array.from({ length: 1000 }, (_, seed) => phrase(seed)))
    expect(new Set(results).size).toBeGreaterThanOrEqual(600)
    for (const text of results) expect(text).not.toMatch(/[{}#]| {2}|\b(?:Sony|Nintendo|Philips|Panasonic|Gradiente)\b/iu)
  })

  it('pondera a primeira escolha e alterna expansões possíveis', () => {
    const weighted = { place: [{ text: 'feira', weight: 9 }, 'garagem', { text: 'rua', weight: 0 }] }
    const first = Array.from({ length: 1000 }, (_, seed) => createGrammar(weighted, seed).expand('#place#'))
    expect(first.filter(text => text === 'feira').length).toBeGreaterThan(850)
    const grammar = createGrammar(weighted, 7)
    const picks = Array.from({ length: 20 }, () => grammar.expand('#place#'))
    expect(new Set(picks)).toEqual(new Set(['feira', 'garagem']))
    expect(picks.every((text, i) => text !== picks[i - 1])).toBe(true)
  })

  it('expande regras aninhadas e aplica artigo, plural e maiúscula em sequência', () => {
    const grammar = createGrammar({
      origin: ['#radio.o.maiuscula# e #item.plural.um#'],
      radio: ['rádio'],
      item: [{ text: 'válvula', gender: 'f' }],
    }, 1)
    expect(grammar.expand('#origin#')).toBe('O rádio e umas válvulas')
    expect(grammar.expand('#item.a# e #item.uma#')).toBe('a válvula e uma válvula')
  })

  it('identifica símbolo ausente e interrompe ciclos sem saída', () => {
    const grammar = createGrammar({ loop: ['#loop#'] }, 1)
    expect(() => grammar.expand('#absent#')).toThrow('Símbolo sem regras válidas')
    expect(() => grammar.expand('#loop#')).toThrow('profundidade máxima')
  })
})
