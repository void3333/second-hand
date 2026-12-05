import type { Category, Rarity } from '../sim'
import type { Condition } from './cardLook'
import { hashOf } from './cardLook'

/**
 * The line at the bottom of an item's card. A small starter set: Codex's generator
 * (src/procgen/flavor.ts) replaces it with thousands of combinations when it lands.
 */
const BY_CATEGORY: Readonly<Record<Category, readonly string[]>> = {
  audio: ['Ainda toca a fita que ninguém lembra de quem é.', 'O botão de volume vai até o 10. Ninguém nunca passou do 6.', 'Tem cheiro de festa de garagem.'],
  video: ['Já passou três finais de novela e uma Copa inteira.', 'A imagem chia um pouco, como tudo que viveu muito.', 'Tem uma fita presa lá dentro desde 1994.'],
  games: ['Assopra o cartucho que funciona. Sempre funciona.', 'Tem um save de alguém que nunca terminou o jogo.', 'Rendeu mais brigas de irmão que qualquer herança.'],
  phones: ['Toca alto o bastante para acordar a rua inteira.', 'A antena puxa, estica e, às vezes, até pega sinal.', 'Ainda lembra o número da pizzaria de 1997.'],
  computing: ['Faz um barulho de avião antes de ligar. Faz parte.', 'Tem um papel de parede de golfinho que ninguém apagou.', 'O disquete de instalação vem junto, com fita crepe.'],
  photo: ['Guardou aniversários, casamentos e um dedo na frente.', 'O flash cega, mas a foto sai linda.', 'Ainda tem um filme pela metade lá dentro.'],
  office: ['Já fez mais cálculo que o contador do bairro.', 'Bate tão forte que a mesa treme.', 'Assinou contratos, cartas de amor e boletos.'],
  toys: ['Sobreviveu a três primos e um cachorro.', 'As pilhas acabaram em 1992. A alegria, não.', 'Tem nome escrito a caneta embaixo.'],
  tools: ['Conserta tudo, menos a saudade.', 'Pesa como se tivesse alma de ferro.', 'O dono anterior jurava que era o melhor da cidade.'],
  home: ['Esquenta, gira e faz barulho, tudo ao mesmo tempo.', 'Toda casa do bairro já teve um igualzinho.', 'A tomada tem um remendo de fita isolante.'],
  music: ['Já tocou em casamento, velório e churrasco, na mesma semana.', 'Afinado na medida do possível.', 'Tem um adesivo de banda que ninguém conhece.'],
  car: ['Saiu de um carro que hoje é só lembrança.', 'Toca a rádio AM melhor que muita casa.', 'Veio com o parafuso e o cheiro de estrada.'],
}

const BY_CONDITION: Partial<Readonly<Record<Condition, readonly string[]>>> = {
  lixo: ['Vende no estado. O estado não é bom.', 'Se ligar, é lucro.', 'Melhor nem perguntar onde estava.'],
  defeito: ['Liga, pisca e desiste.', 'O defeito está lá. Você viu.'],
  falso: ['A logo está quase certa. Quase.', 'Bonito demais para ser verdade.'],
  reparado: ['Remendado com carinho e um pouco de solda.', 'Voltou da bancada melhor do que foi.'],
}

const BY_RARITY: Partial<Readonly<Record<Rarity, readonly string[]>>> = {
  epic: ['Colecionador vê isso e esquece o preço.', 'Desses, só se acha um por bairro.'],
  legendary: ['Dizem que só existem três. Este é um deles.', 'Tem gente que atravessa a cidade para ver um destes.'],
}

export function flavorFor(id: string, uid: string, category: Category, rarity: Rarity, condition: Condition): string {
  const h = hashOf(`${id}|${uid}`)
  const special = BY_CONDITION[condition] ?? BY_RARITY[rarity]
  // Condition or rarity speaks first when it has something to say (two times in three).
  if (special && h % 3 !== 0) return special[(h >>> 3) % special.length]!
  const list = BY_CATEGORY[category]
  return list[(h >>> 5) % list.length]!
}
