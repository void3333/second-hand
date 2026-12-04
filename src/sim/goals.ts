import type { GameState } from './types'

export interface Goal {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly check: (state: GameState) => boolean
  readonly rewardMoney: number
  readonly rewardReputation: number
}

const place = (state: GameState, order: number) =>
  ['garage', 'shop', 'gallery'].indexOf(state.premises) >= order

export const GOALS: readonly Goal[] = [
  { id: 'first-buy', name: 'Primeira compra', description: 'Compre seu primeiro aparelho.', check: (s) => s.stats.bought >= 1, rewardMoney: 50, rewardReputation: 0 },
  { id: 'first-sale', name: 'Primeira venda', description: 'Venda um aparelho para um cliente.', check: (s) => s.stats.sold >= 1, rewardMoney: 50, rewardReputation: 1 },
  { id: 'sales-10', name: 'Freguesia', description: 'Faça 10 vendas.', check: (s) => s.stats.sold >= 10, rewardMoney: 150, rewardReputation: 2 },
  { id: 'inspector', name: 'Olho clínico', description: 'Inspecione 10 aparelhos.', check: (s) => s.stats.inspections >= 10, rewardMoney: 100, rewardReputation: 0 },
  { id: 'repairer', name: 'Mão de fada', description: 'Conserte 3 aparelhos.', check: (s) => s.stats.repairs >= 3, rewardMoney: 200, rewardReputation: 2 },
  { id: 'scavenger', name: 'Garimpeiro', description: 'Garimpe 5 aparelhos à noite.', check: (s) => s.stats.scavenged >= 5, rewardMoney: 150, rewardReputation: 0 },
  { id: 'shop', name: 'Lojinha própria', description: 'Mude para a lojinha na Rua 7.', check: (s) => place(s, 1), rewardMoney: 300, rewardReputation: 5 },
  { id: 'cash-2000', name: 'Caixa de R$ 2.000', description: 'Junte R$ 2.000 em dinheiro.', check: (s) => s.money >= 2000, rewardMoney: 0, rewardReputation: 3 },
  { id: 'order-1', name: 'Encomenda entregue', description: 'Entregue uma encomenda de cliente.', check: (s) => s.stats.ordersDone >= 1, rewardMoney: 100, rewardReputation: 2 },
  { id: 'name', name: 'Nome na praça', description: 'Alcance 70 de reputação.', check: (s) => s.reputation >= 70, rewardMoney: 300, rewardReputation: 0 },
  { id: 'sales-50', name: 'Casa cheia', description: 'Faça 50 vendas.', check: (s) => s.stats.sold >= 50, rewardMoney: 600, rewardReputation: 3 },
  { id: 'gallery', name: 'Box na Galeria', description: 'Mude para a Galeria Central.', check: (s) => place(s, 2), rewardMoney: 1000, rewardReputation: 5 },
  { id: 'cash-10000', name: 'Caixa de R$ 10.000', description: 'Junte R$ 10.000 em dinheiro.', check: (s) => s.money >= 10000, rewardMoney: 0, rewardReputation: 5 },
  { id: 'clean', name: 'Ficha limpa', description: 'Chegue ao dia 30 com a atenção da polícia abaixo de 10.', check: (s) => s.day >= 30 && s.heat < 10, rewardMoney: 400, rewardReputation: 3 },
]

export function goalById(id: string): Goal | undefined {
  return GOALS.find((g) => g.id === id)
}

/** Completes every goal that is now met. Returns the new state and the goals just done. */
export function completeGoals(state: GameState): { state: GameState; done: readonly Goal[] } {
  const done = GOALS.filter((g) => !state.goalsDone.includes(g.id) && g.check(state))
  if (done.length === 0) return { state, done }
  return {
    state: {
      ...state,
      money: state.money + done.reduce((s, g) => s + g.rewardMoney, 0),
      reputation: Math.min(100, state.reputation + done.reduce((s, g) => s + g.rewardReputation, 0)),
      goalsDone: [...state.goalsDone, ...done.map((g) => g.id)],
    },
    done,
  }
}
