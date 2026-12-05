import type { Category, Rarity } from '../sim/types'
import { nextRandom } from '../sim/rng'
import { createGrammar } from './grammar'

export interface ProvenanceContext {
  category: Category
  rarity: Rarity
  stolen?: boolean
  fake?: boolean
}

export interface Provenance {
  origin: string
  wear: string
  secret?: string
}

const origins = [
  'Veio da mudança de uma família', 'Sobrou de uma herança da avó', 'Saiu de um penhor vencido',
  'Passou pela sucata do bairro', 'Veio da feira de domingo', 'Foi trocado por serviço de bancada',
  'Sobrou do bazar da escola', 'Saiu do estoque de uma oficina', 'Estava num lote de fim de leilão',
  'Veio de um armário fechado havia anos', 'Era de uma loja que encerrou o aluguel', 'Foi doado numa quermesse',
  'Chegou na caçamba da mudança', 'Saiu de um galpão perto da estação', 'Passou pela bancada de um vizinho',
  'Voltou de um empréstimo antigo', 'Veio de uma mudança de escritório', 'Estava na caixa de uma obra parada',
  'Foi vendido depois de uma viagem', 'Foi deixado em consignação',
]

const places = [
  'perto da praça', 'nos fundos da padaria', 'atrás do terminal', 'no fim da rua do mercado',
  'ao lado do campo de várzea', 'na parte baixa do bairro', 'perto da subestação', 'do outro lado da ponte',
]

const wearByCategory: Record<Category, readonly string[]> = {
  audio: ['Uma fita ficou presa na tampa', 'Tem feltro novo num pé só', 'Graves e agudos foram marcados a lápis'],
  video: ['Tem uma fita dentro ainda', 'A tomada de antena está riscada', 'O cabo tem nó perto do plugue'],
  games: ['Tem senha anotada no forro', 'O encaixe tem marca de borracha', 'A caixa tem carimbo de locadora'],
  phones: ['Sobrou um número embaixo do visor', 'O fio tem uma emenda antiga', 'O gancho tem marca de fita adesiva'],
  computing: ['Tem etiqueta de patrimônio escolar', 'Sobrou um disquete na bolsa', 'O cabo passa por uma presilha artesanal'],
  photo: ['Sobrou um negativo no bolso do estojo', 'Tem data escrita no forro', 'O estojo pegou pó de giz'],
  office: ['Ficou um pedaço de papel-carbono na gaveta', 'O cabo tem etiqueta de expediente', 'O visor tem marca de corretivo'],
  toys: ['Tem iniciais a lápis no compartimento da pilha', 'A caixa traz placar rabiscado', 'O fundo tem marca de tinta guache'],
  tools: ['O cabo tem marca de morsa', 'Sobrou um parafuso nos fundos do estojo', 'A empunhadura tem serragem'],
  home: ['O cabo tem um nó perto da base', 'A caixa tem receita no verso', 'Um pé tem calço de feltro'],
  music: ['Tem cifra no forro do estojo', 'O cabo tem marca de fita de palco', 'O botão de afinar está polido'],
  car: ['Tem recibo de pedágio no fundo da caixa', 'O fusível veio preso com papel', 'A moldura guarda marca de painel'],
}

const sharedWear = [
  'Tem um adesivo de time raspado', 'Tem um nome escrito a caneta: Lu', 'Tem uma marca de copo na caixa',
  'Tem duas faixas de sol na parte de trás', 'O feltro da base foi trocado', 'A etiqueta traz preço a lápis',
  'O cabo tem uma marca de barbante', 'O lacre traz um carimbo torto', 'Tem marca redonda de um parafuso maior',
]

const suspectOrigins = [
  'Foi entregue contra recibo sem assinatura', 'O último dono pediu pagamento longe do balcão',
  'Foi deixado antes de a feira abrir', 'Veio acompanhado de um endereço sem número',
]
const suspectWear = [
  'A placa de patrimônio foi removida', 'O número de série tem um risco fundo',
  'O nome de um comércio ainda aparece sob a fita',
]
const imitationWear = [
  'A tipografia da etiqueta muda no meio do nome', 'O número do manual não bate com a plaqueta',
  'O relevo da caixa fica fora do centro', 'A etiqueta foi colada sobre outra de tamanho diferente',
]
const secrets = [
  'Há uma chave pequena debaixo do feltro', 'Um recibo antigo leva a uma banca sem placa',
  'Alguém rabiscou uma data ainda futura dentro da tampa', 'O forro esconde metade de uma ficha de guarda-volumes',
  'Um papel dobrado marca o local da próxima troca', 'A caixa tem um compartimento que só abre de lado',
]
const secretChance: Record<Rarity, number> = {
  common: 0.015, uncommon: 0.025, rare: 0.045, epic: 0.07, legendary: 0.12,
}

// Dá a cada unidade uma origem, uma marca de uso e, raramente, um segredo.
// Contextos suspeitos deixam pistas no recibo, na carcaça ou na etiqueta.
export function provenanceFor(seed: number, { category, rarity, stolen, fake }: ProvenanceContext): Provenance {
  const [roll, state] = nextRandom(seed)
  const grammar = createGrammar({
    origin: stolen ? suspectOrigins : origins,
    place: places,
    wear: fake ? imitationWear : stolen ? suspectWear : [...wearByCategory[category], ...sharedWear],
    secret: secrets,
  }, state)
  const origin = grammar.expand('#origin#, #place#.')
  const wear = grammar.expand('#wear#.')
  return roll < secretChance[rarity] ? { origin, wear, secret: grammar.expand('#secret#.') } : { origin, wear }
}
