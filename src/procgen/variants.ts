import type { Category, Rarity } from '../sim/types'
import { seededRandom } from './random'

export interface VariantContext {
  readonly category: Category
  readonly rarity: Rarity
  /** Set only after a defect has already been shown to the player. */
  readonly knownDefect?: boolean
}

export interface ItemVariant {
  readonly color: string
  readonly edition: string
  readonly accessories: readonly string[]
  readonly serial: string
  readonly defect?: string
  /** Suggested signed price adjustment in percent. */
  readonly pricePct: number
}

const details: Record<Category, { edition: string[]; accessory: string[]; defect: string[] }> = {
  audio: {
    edition: ["Fiação de baile","Lote de estúdio"],
    accessory: ["adaptador de antena","folha de sintonia"],
    defect: ["chiado no canal esquerdo","mau contato no botão de volume"],
  },
  video: {
    edition: ["Série de locadora","Lote escolar"],
    accessory: ["cabo de vídeo","cartão de rebobinar"],
    defect: ["imagem perde a cor depois de aquecer","ejetor trava no fim do curso"],
  },
  games: {
    edition: ["Caixa de feira","Lote de salão"],
    accessory: ["segundo controle","folha de códigos a lápis"],
    defect: ["botão de pulo prende no fundo","conector perde sinal quando mexe no cabo"],
  },
  phones: {
    edition: ["Série de balcão","Lote de portaria"],
    accessory: ["fio espiral reserva","folha de ramais"],
    defect: ["campainha falha no toque longo","disco demora a voltar"],
  },
  computing: {
    edition: ["Lote do noturno","Montagem de escritório"],
    accessory: ["disquete de teste","folha de atalhos"],
    defect: ["tecla de espaço falha no canto","unidade perde a leitura em disco cheio"],
  },
  photo: {
    edition: ["Caixa da quermesse","Lote de estúdio fotográfico"],
    accessory: ["alça de pulso","bolsa para rolo"],
    defect: ["avanço prende no meio do rolo","disparo do flash demora a recarregar"],
  },
  office: {
    edition: ["Série da cooperativa","Lote de escritório"],
    accessory: ["bloco de segunda via","rolo de papel curto"],
    defect: ["rolo puxa a folha para o lado","tecla de total perde o primeiro toque"],
  },
  toys: {
    edition: ["Série de pescaria","Lote de recreio"],
    accessory: ["pilha de teste","cartela de peças"],
    defect: ["rodinha dianteira enrosca na curva","mola perde força depois da segunda volta"],
  },
  tools: {
    edition: ["Série da bancada","Lote de obra"],
    accessory: ["estojo de ponteiras","guia de medidas"],
    defect: ["trava escapa sob pressão","mandril fica pesado na primeira volta"],
  },
  home: {
    edition: ["Edição de cozinha","Lote de mostruário"],
    accessory: ["copo medidor","folha de receitas"],
    defect: ["seletor pula a velocidade baixa","tampa vibra quando o motor esquenta"],
  },
  music: {
    edition: ["Série de ensaio","Lote de palco"],
    accessory: ["cabo de ensaio","estojo de tecido"],
    defect: ["afinação sobe depois do primeiro acorde","seletor de timbre falha na segunda posição"],
  },
  car: {
    edition: ["Série de estrada","Lote de oficina"],
    accessory: ["conjunto de fusíveis","moldura de painel"],
    defect: ["memória de sintonia se perde ao desligar","plugue folga no primeiro encaixe"],
  },
}

const colors = [
  { text: 'cinza de balcão', price: 0 },
  { text: 'marfim amarelado', price: -12 },
  { text: 'âmbar translúcido', price: 12 },
  { text: 'azul petróleo', price: 8 },
  { text: 'verde garrafa', price: 10 },
  { text: 'vinho fosco', price: 5 },
  { text: 'chumbo riscado', price: -10 },
  { text: 'creme de fábrica', price: 0 },
]
const fancy = { uncommon: 3, rare: 9, epic: 13, legendary: 18, common: 0 } satisfies Record<Rarity, number>

// Cria acabamento, edição, acessórios e série a partir da semente de uma unidade.
// Somente uma inspeção já divulgada permite gerar o relato específico de defeito.
export function variantFor(seed: number, { category, rarity, knownDefect }: VariantContext): ItemVariant {
  const random = seededRandom(seed)
  const pick = <T>(pool: readonly T[]) => pool[Math.floor(random() * pool.length)]
  const entry = details[category]
  const color = pick(colors)
  const special = random() < 0.36
  const edition = special ? pick(entry.edition) : 'Série de linha'
  const accessories = random() < 0.4 ? [pick(entry.accessory)] : []
  const serial = `${pick(['AL', 'PR', 'BX', 'LG', 'VL', 'CZ'])}-${String(Math.floor(random() * 10_000)).padStart(4, '0')}`
  const defect = knownDefect ? pick(entry.defect) : undefined
  const delta = color.price + (special ? 15 + fancy[rarity] : 0) + (accessories.length ? 10 : 0) - (defect ? 25 : 0)
  return { color: color.text, edition, accessories, serial, ...(defect ? { defect } : {}), pricePct: Math.max(-30, Math.min(50, delta)) }
}
