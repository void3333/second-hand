import type { Category } from '../sim/types'
import { seededRandom, seedForKey } from './random'

const phases = ['manha', 'almoco', 'tarde', 'fimTarde', 'noite'] as const
const weekdays = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'] as const
const categoryHints: Readonly<Record<Category, string>> = {
  audio: 'Repara no som antes de olhar a etiqueta.',
  video: 'Vira a caixa para conferir os encaixes.',
  games: 'Confere se os botões voltam direito.',
  phones: 'Encosta o ouvido no fone antes de perguntar o preço.',
  computing: 'Procura o manual junto dos cabos.',
  photo: 'Abre o estojo antes de olhar a lente.',
  office: 'Anota a marcação do visor no primeiro papel que acha.',
  toys: 'Dá corda antes de fechar a caixa.',
  tools: 'Pesa a ferramenta na mão e só depois pergunta.',
  home: 'Confere se o fio alcançaria a tomada da cozinha.',
  music: 'Bate o pé no tempo enquanto espera.',
  car: 'Olha o plugue e imagina o caminho do fio pelo painel.',
}
const categories = Object.keys(categoryHints) as Category[]

export type ResidentVisitPhase = (typeof phases)[number]
export type ResidentWeekday = (typeof weekdays)[number]
type MemoryKind = 'bought' | 'declined' | 'waited' | 'talked'

export interface RoutineResident {
  readonly id: string
  readonly traits?: readonly string[]
}

export interface ResidentRoutine {
  readonly phase: ResidentVisitPhase
  readonly weekday: ResidentWeekday
  readonly category: Category
  readonly habit: string
  readonly memoryHooks: readonly { readonly kind: MemoryKind; readonly text: string }[]
}

const habits: Readonly<Partial<Record<string, string>>> = {
  metódico: 'Dobra o recibo exatamente no meio.',
  paciente: 'Espera no mesmo canto mesmo quando muda a fila.',
  apressado: 'Já chega contando quanto falta para o ônibus.',
  nostálgico: 'Procura data escrita no fundo das caixas.',
  fofoqueiro: 'Começa a visita perguntando da loja ao lado.',
  supersticioso: 'Escolhe a segunda caixa da pilha quando pode.',
  distraído: 'Deixa uma lista no balcão antes de sair.',
  brincalhão: 'Bate de leve na campainha e inventa um toque diferente.',
}

const memoryLines: Readonly<Record<MemoryKind, readonly string[]>> = {
  bought: ['O que levei da outra vez ficou na mesa de casa.', 'Guardei o recibo da última compra.', 'Vim contar como foi com o aparelho que comprei.'],
  declined: ['Da outra vez fui embora para fazer a conta.', 'Fiquei pensando depois de recusar a proposta.', 'Na visita passada eu deixei o negócio em aberto.'],
  waited: ['Da outra vez esperei do lado da vitrine.', 'Ainda lembro de onde começava a fila.', 'Na visita passada fiquei perto da porta até chegar minha vez.'],
  talked: ['Aquela conversa me acompanhou até em casa.', 'Você lembra do assunto que ficou no balcão?', 'Outro dia lembrei do que você me contou.'],
}
const kinds = Object.keys(memoryLines) as MemoryKind[]

// Dá a um morador com retrato horários e preferências estáveis por partida.
// Cada gancho de memória só se aplica se a visita anterior tiver o evento indicado.
export function residentRoutine(
  seed: number,
  resident: RoutineResident,
  illustrated: ReadonlySet<string>,
): ResidentRoutine | undefined {
  if (!illustrated.has(resident.id)) return
  const random = seededRandom(seedForKey(seed, resident.id))
  const pick = <T>(pool: readonly T[]) => pool[Math.floor(random() * pool.length)]
  const phase = pick(phases)
  const weekday = pick(weekdays)
  const category = pick(categories)
  const traitHabits = (resident.traits ?? []).flatMap(trait => habits[trait] ? [habits[trait]] : [])
  return {
    phase, weekday, category,
    habit: pick([categoryHints[category], ...traitHabits]),
    memoryHooks: kinds.map(kind => ({ kind, text: pick(memoryLines[kind]) })),
  }
}
