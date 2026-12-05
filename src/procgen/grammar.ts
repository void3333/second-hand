import { nextRandom } from '../sim/rng'

export type Gender = 'm' | 'f'
export type Rule = string | { text: string; weight?: number; gender?: Gender }
export type Rules = Readonly<Record<string, readonly Rule[]>>

type Phrase = { text: string; gender?: Gender }
const token = /#([\w-]+)((?:\.[\p{L}]+)*)#/gu

function pluralWord(word: string): string {
  if (/ão$/iu.test(word)) return word.replace(/ão$/iu, 'ões')
  if (/m$/iu.test(word)) return word.replace(/m$/iu, 'ns')
  if (/[rz]$/iu.test(word) || /[iu]s$/iu.test(word)) return word + 'es'
  if (/s$/iu.test(word)) return word
  if (/al$/iu.test(word)) return word.replace(/al$/iu, 'ais')
  if (/el$/iu.test(word)) return word.replace(/el$/iu, 'éis')
  if (/ol$/iu.test(word)) return word.replace(/ol$/iu, 'óis')
  if (/ul$/iu.test(word)) return word.replace(/ul$/iu, 'uis')
  if (/il$/iu.test(word)) return word.replace(/il$/iu, 'is')
  return word + 's'
}

function modify({ text, gender }: Phrase, modifiers: string): string {
  const feminine = gender ? gender === 'f' : /a(?:\s|$)/iu.test(text.split(' ')[0])
  let plural = false
  for (const modifier of modifiers.split('.').slice(1)) {
    switch (modifier) {
      case 'maiuscula':
      case 'maiúscula': text = text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1); break
      case 'plural':
        text = text.replace(/^[\p{L}-]+/u, pluralWord)
        plural = true
        break
      case 'o': text = (feminine ? (plural ? 'as' : 'a') : (plural ? 'os' : 'o')) + ' ' + text; break
      case 'a': text = (plural ? 'as' : 'a') + ' ' + text; break
      case 'um': text = (feminine ? (plural ? 'umas' : 'uma') : (plural ? 'uns' : 'um')) + ' ' + text; break
      case 'uma': text = (plural ? 'umas' : 'uma') + ' ' + text; break
      default: throw new Error(`Modificador desconhecido: ${modifier}`)
    }
  }
  return text
}

// Expande símbolos com escolhas ponderadas a partir de uma semente.
// Cada instância conserva a expansão anterior de cada símbolo entre chamadas.
export function createGrammar(rules: Rules, seed: number) {
  let state = seed >>> 0
  let history = new Map<string, string>()

  function render(template: string, depth: number, previous: Map<string, string>): string {
    return template.replace(token, (_, symbol: string, modifiers: string) =>
      modify(expandSymbol(symbol, depth + 1, previous), modifiers))
  }

  function expandSymbol(symbol: string, depth: number, previous: Map<string, string>): Phrase {
    if (depth > 32) throw new Error(`Gramática excedeu a profundidade máxima em #${symbol}#`)
    const options = (rules[symbol] ?? []).map(rule =>
      typeof rule === 'string' ? { text: rule, weight: 1, gender: undefined } : { ...rule, weight: rule.weight ?? 1 },
    ).filter(rule => Number.isFinite(rule.weight) && rule.weight > 0)
    if (!options.length) throw new Error(`Símbolo sem regras válidas: #${symbol}#`)

    const last = previous.get(symbol)
    for (;;) {
      const total = options.reduce((sum, rule) => sum + rule.weight, 0)
      const [random, next] = nextRandom(state)
      state = next
      let point = random * total
      const picked = options.findIndex(rule => (point -= rule.weight) < 0)
      const [rule] = options.splice(picked < 0 ? options.length - 1 : picked, 1)
      const trial = new Map(previous)
      const text = render(rule.text, depth, trial)
      if (text === last && options.length) continue
      trial.set(symbol, text)
      for (const [key, value] of trial) previous.set(key, value)
      return { text, gender: rule.gender }
    }
  }

  return {
    expand(template: string): string {
      const previous = new Map(history)
      const text = render(template, 0, previous)
      history = previous
      return text
    },
  }
}
