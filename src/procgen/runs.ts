import { seededRandom } from './random'

export type RunEffectKey =
  | 'importPricePct'
  | 'rainChancePts'
  | 'rivalPressurePct'
  | 'uncleHelpPct'
  | 'fairWeekday'
  | 'audioDemandPct'
  | 'rentPct'
  | 'repairCostPct'
  | 'customerTrafficPct'
  | 'inspectionChancePts'

export interface RunEffect {
  key: RunEffectKey
  value: number
}

export interface RunModifier {
  id: string
  name: string
  description: string
  effects: RunEffect[]
}

function modifier(id: string, name: string, description: string, key: RunEffectKey, value: number): RunModifier {
  return { id, name, description, effects: [{ key, value }] }
}

const modifiers = [
  modifier('high-dollar', 'Ano do dólar alto', 'Os importados custam 20% a mais.', 'importPricePct', 20),
  modifier('good-exchange', 'Câmbio manso', 'Os importados custam 12% a menos.', 'importPricePct', -12),
  modifier('customs-delay', 'Caixas na alfândega', 'Os importados custam 8% a mais enquanto as caixas esperam.', 'importPricePct', 8),
  modifier('wet-block', 'Bairro chuvoso', 'A chance de chuva sobe 20 pontos percentuais.', 'rainChancePts', 20),
  modifier('dry-season', 'Quarteirão seco', 'A chance de chuva cai 15 pontos percentuais.', 'rainChancePts', -15),
  modifier('passing-showers', 'Pancada no telhado', 'A chance de chuva sobe 8 pontos percentuais.', 'rainChancePts', 8),
  modifier('rival-corner', 'Rival na esquina', 'A pressão da concorrência sobe 25%.', 'rivalPressurePct', 25),
  modifier('quiet-rival', 'A outra loja fecha cedo', 'A pressão da concorrência cai 15%.', 'rivalPressurePct', -15),
  modifier('rival-flyers', 'Panfletos no poste', 'A pressão da concorrência sobe 10%.', 'rivalPressurePct', 10),
  modifier('generous-uncle', 'Tio Zé generoso', 'A ajuda do Tio Zé vale 25% a mais.', 'uncleHelpPct', 25),
  modifier('uncle-savings', 'Tio Zé apertado', 'A ajuda do Tio Zé vale 15% a menos.', 'uncleHelpPct', -15),
  modifier('uncle-extra', 'Fundo da gaveta', 'A ajuda do Tio Zé vale 10% a mais.', 'uncleHelpPct', 10),
  modifier('thursday-fair', 'Feira toda quinta', 'A feira de usados acontece às quintas.', 'fairWeekday', 4),
  modifier('saturday-fair', 'Feira de sábado', 'A feira de usados acontece aos sábados.', 'fairWeekday', 6),
  modifier('sunday-fair', 'Domingo no pátio', 'A feira de usados acontece aos domingos.', 'fairWeekday', 0),
  modifier('radio-collector', 'Colecionador na cidade', 'A procura por itens de áudio sobe 22%.', 'audioDemandPct', 22),
  modifier('quiet-audio', 'Rádios encalhados', 'A procura por itens de áudio cai 16%.', 'audioDemandPct', -16),
  modifier('radio-club', 'Clube dos ouvintes', 'A procura por itens de áudio sobe 12%.', 'audioDemandPct', 12),
  modifier('rent-freeze', 'Acordo no aluguel', 'O aluguel custa 12% a menos.', 'rentPct', -12),
  modifier('rent-increase', 'Reajuste do imóvel', 'O aluguel custa 18% a mais.', 'rentPct', 18),
  modifier('empty-properties', 'Placas de aluga-se', 'O aluguel custa 22% a menos.', 'rentPct', -22),
  modifier('repair-coop', 'Bancada comunitária', 'O conserto custa 18% a menos.', 'repairCostPct', -18),
  modifier('parts-shortage', 'Peças em falta', 'O conserto custa 16% a mais.', 'repairCostPct', 16),
  modifier('donated-tools', 'Ferramentas doadas', 'O conserto custa 8% a menos.', 'repairCostPct', -8),
  modifier('open-bus-stop', 'Ponto na porta', 'O fluxo de clientes sobe 18%.', 'customerTrafficPct', 18),
  modifier('street-works', 'Obra na calçada', 'O fluxo de clientes cai 15%.', 'customerTrafficPct', -15),
  modifier('school-open', 'Aulas no quarteirão', 'O fluxo de clientes sobe 9%.', 'customerTrafficPct', 9),
  modifier('invoice-campaign', 'Campanha do recibo', 'A chance de fiscalização sobe 8 pontos percentuais.', 'inspectionChancePts', 8),
  modifier('office-recess', 'Plantão reduzido', 'A chance de fiscalização cai 5 pontos percentuais.', 'inspectionChancePts', -5),
  modifier('extra-inspector', 'Visita com prancheta', 'A chance de fiscalização sobe 4 pontos percentuais.', 'inspectionChancePts', 4),
] as const

// Sorteia dois ou três modificadores para a partida, cada um em um eixo distinto.
// Pct é variação relativa, Pts é diferença em pontos percentuais e a semana começa no domingo (0).
export function runModifiers(seed: number): RunModifier[] {
  const random = seededRandom(seed)
  const count = random() < 0.5 ? 2 : 3
  let available: readonly RunModifier[] = modifiers
  const chosen: RunModifier[] = []
  for (let i = 0; i < count; i++) {
    const selected = available[Math.floor(random() * available.length)]
    chosen.push({ ...selected, effects: selected.effects.map(effect => ({ ...effect })) })
    const keys = new Set(selected.effects.map(effect => effect.key))
    available = available.filter(mod => mod.effects.every(effect => !keys.has(effect.key)))
  }
  return chosen
}
