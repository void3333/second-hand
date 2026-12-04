import type { DayNote, Finding, SimError } from '../sim'
import { eventById, goalById } from '../sim'
import { itemById } from './catalog'

export const ERROR_TEXT: Record<SimError, string> = {
  INVALID_PRICE: 'Preço inválido.',
  INVALID_REPAIR: 'Reparo inválido.',
  INSUFFICIENT_FUNDS: 'Dinheiro insuficiente.',
  STOCK_FULL: 'Estoque cheio (sem vaga ou sem espaço na prateleira).',
  NO_SPACE: 'Não cabe aí.',
  ITEM_NOT_FOUND: 'Item não encontrado.',
  // Deliberately vague: must not reveal whether the unit is defective.
  NOT_REPAIRABLE: 'Não foi possível consertar este item.',
  REPAIR_IN_PROGRESS: 'Este item está em reparo.',
  LOCKED: 'Ainda não dá: falta reputação, ordem ou lugar melhor.',
  ALREADY_OWNED: 'Você já tem isso.',
  ORDER_NOT_FOUND: 'Encomenda não encontrada.',
  WRONG_ITEM: 'Esse não é o modelo da encomenda (ou está em reparo).',
}

export const FINDING_TEXT: Record<Finding, string> = {
  defect: 'riscos e folgas nas peças: parece ter defeito.',
  fake: 'acabamento estranho, peças que não batem: parece falsificado.',
  stolen: 'sinais de adulteração: parece ser de origem duvidosa (roubado).',
  nothing: 'não achou nada suspeito (isso não garante nada).',
}

export function money(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
}

export function nameOf(defId: string): string {
  return itemById(defId)?.name ?? 'item'
}

export const SELLER_LABEL = {
  honest: 'Vendedor comum',
  desperate: 'Vendedor apertado (precisa de dinheiro rápido)',
  shady: 'Vendedor esquisito (olha para os lados)',
} as const

export const BUYER_LABEL = {
  haggler: 'Pechinchador: adora discutir preço',
  collector: 'Colecionador: só quer peças especiais',
  hurried: 'Apressado: não tem tempo a perder',
} as const

export function noteText(note: DayNote): string {
  switch (note.kind) {
    case 'rent-paid':
      return `Você pagou o aluguel da semana: ${money(note.amount)}.`
    case 'rent-forgiven':
      return `Faltou dinheiro para o aluguel (${money(note.amount)}). O Tio Zé deixou passar esta vez. Não haverá outra.`
    case 'event-started':
      return `${eventById(note.id)?.name ?? 'Novidade'}: ${eventById(note.id)?.text ?? ''}`
    case 'inspection-clean':
      return 'A fiscalização revistou a loja e não achou nada. Ufa.'
    case 'inspection-seized':
      return `A fiscalização apreendeu ${note.units} item(ns) de origem duvidosa e multou você em ${money(note.fine)}.${note.hidden > 0 ? ' O fundo falso salvou um item.' : ''}`
    case 'theft':
      return `Furto na madrugada: levaram ${nameOf(note.defId)} do estoque.`
    case 'theft-blocked':
      return 'O alarme disparou e espantou o ladrão.'
    case 'order-new':
      return `Encomenda nova: ${nameOf(note.defId)} por ${money(note.price)} até o dia ${note.deadline}.`
    case 'orders-expired':
      return `${note.count} encomenda(s) venceram o prazo.`
    case 'goal':
      return `Meta cumprida: ${goalById(note.id)?.name ?? note.id}!`
  }
}
