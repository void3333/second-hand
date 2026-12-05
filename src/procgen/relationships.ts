import { seededRandom, seedForKey } from './random'

export interface SocialResident {
  readonly id: string
  readonly name: string
  readonly neighborhood: string
}

export type RelationshipKind = 'friend' | 'rival'

export interface ResidentRelationship {
  readonly kind: RelationshipKind
  readonly pair: readonly [string, string]
}

export interface RelationshipLine {
  readonly who: string
  readonly about: string
  readonly text: string
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index--) {
    const pick = Math.floor(random() * (index + 1))
    ;[result[index], result[pick]] = [result[pick], result[index]]
  }
  return result
}

function ordered(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a]
}

// Sorteia amizades de bairro e algumas rivalidades entre moradores ilustrados.
// Cada morador tem no máximo uma amizade e uma rivalidade nesta tabela.
export function residentRelationships(
  seed: number,
  residents: readonly SocialResident[],
  illustrated: ReadonlySet<string>,
): ResidentRelationship[] {
  const unique = new Map(residents.filter(resident => illustrated.has(resident.id)).map(resident => [resident.id, resident]))
  const byNeighborhood = new Map<string, string[]>()
  for (const id of [...unique.keys()].sort()) {
    const { neighborhood } = unique.get(id)!
    const group = byNeighborhood.get(neighborhood) ?? []
    group.push(id)
    byNeighborhood.set(neighborhood, group)
  }
  const edges: ResidentRelationship[] = []
  const friendship = new Map<string, string>()
  const leftovers: string[] = []

  function makeFriends(members: readonly string[]) {
    for (let index = 0; index + 1 < members.length; index += 2) {
      const [a, b] = ordered(members[index], members[index + 1])
      edges.push({ kind: 'friend', pair: [a, b] })
      friendship.set(a, b)
      friendship.set(b, a)
    }
  }

  for (const [neighborhood, group] of [...byNeighborhood].sort(([a], [b]) => a < b ? -1 : 1)) {
    const members = shuffle(group, seededRandom(seedForKey(seed, neighborhood)))
    makeFriends(members)
    if (members.length % 2) leftovers.push(members.at(-1)!)
  }
  const random = seededRandom(seedForKey(seed, 'relations'))
  makeFriends(shuffle(leftovers, random))
  const candidates = shuffle([...unique.keys()].sort(), random)
  for (let index = 0; index + 1 < candidates.length; index += 2) {
    const [a, b] = ordered(candidates[index], candidates[index + 1])
    if (friendship.get(a) !== b && random() < 0.45) edges.push({ kind: 'rival', pair: [a, b] })
  }
  return edges
}

const voices: Readonly<Record<RelationshipKind, readonly ((name: string) => string)[]>> = {
  friend: [
    name => `${name} me indicou seu balcão. Disse que aqui a conversa é direta.`,
    name => `Vim por causa de ${name}. A gente confere preço no mesmo caderno.`,
    name => `Quem me falou da loja foi ${name}. A gente divide até o jornal de domingo.`,
    name => `Eu e ${name} combinamos de passar aqui. Se chegar depois, diz que eu vim.`,
  ],
  rival: [
    name => `Se ${name} aparecer, não conta qual caixa eu fiquei olhando.`,
    name => `Eu e ${name} temos uma disputa de quem acha primeiro. Hoje eu cheguei cedo.`,
    name => `Pode deixar meu recibo separado? ${name} gosta de comparar até a hora da compra.`,
    name => `Eu e ${name} já discutimos pelo último rolo de fita. Desta vez tem prateleira para todo mundo.`,
  ],
}

// Escreve uma fala que cita um vizinho ligado ao personagem no grafo da partida.
// Sem um vínculo conhecido ou com nome ausente, deixa o jogo usar a fala normal.
export function relationshipLine(
  seed: number,
  speakerId: string,
  relationships: readonly ResidentRelationship[],
  residents: readonly SocialResident[],
): RelationshipLine | undefined {
  const available = relationships.filter(edge => edge.pair.includes(speakerId))
  if (!available.length) return
  const random = seededRandom(seedForKey(seed, speakerId))
  const edge = available[Math.floor(random() * available.length)]
  const about = edge.pair[0] === speakerId ? edge.pair[1] : edge.pair[0]
  const name = residents.find(resident => resident.id === about)?.name
  if (!name) return
  const lines = voices[edge.kind]
  return { who: speakerId, about, text: lines[Math.floor(random() * lines.length)](name) }
}
