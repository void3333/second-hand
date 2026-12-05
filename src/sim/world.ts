import { isFairDay, runPct } from './runmods'
import type { GameState, PremisesId, Result, SimError } from './types'

/** Day 1 is 1 September 1999; the year ends on day 122 (31 December). */
export const LAST_DAY = 122
export const RENT_EVERY_DAYS = 7
/** Rent grows by this fraction of the base each week. */
export const RENT_GROWTH = 0.05
/** Weeks 1-2 the landlord (Tio Zé) charges half. */
export const RENT_DISCOUNT_WEEKS = 2

export interface Premises {
  readonly id: PremisesId
  readonly name: string
  readonly capacity: number
  /** Base rent per week. */
  readonly rent: number
  /** Price to move in (0 = starting place). */
  readonly cost: number
  readonly minReputation: number
  /** Extra sellers and buyers per day. */
  readonly traffic: number
}

export const PREMISES: Readonly<Record<PremisesId, Premises>> = {
  garage: { id: 'garage', name: 'Garagem do Tio Zé', capacity: 10, rent: 200, cost: 0, minReputation: 0, traffic: 0 },
  shop: { id: 'shop', name: 'Lojinha na Rua 7', capacity: 20, rent: 300, cost: 2500, minReputation: 45, traffic: 3 },
  gallery: { id: 'gallery', name: 'Box na Galeria Central', capacity: 40, rent: 480, cost: 9000, minReputation: 65, traffic: 6 },
}

export const PREMISES_ORDER: readonly PremisesId[] = ['garage', 'shop', 'gallery']

export interface Upgrade {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly cost: number
  readonly premises: PremisesId
}

/** One-time shop upgrades. `premises` = the minimum place needed to buy it. */
export const UPGRADES: readonly Upgrade[] = [
  { id: 'shelves', name: 'Prateleiras extras', description: '+4 vagas no estoque.', cost: 300, premises: 'garage' },
  { id: 'phone', name: 'Linha telefônica', description: '+1 vendedor por dia.', cost: 250, premises: 'garage' },
  { id: 'window', name: 'Vitrine', description: '+1 cliente por dia.', cost: 300, premises: 'garage' },
  { id: 'lens', name: 'Lupa e multímetro', description: 'Inspeção acerta 15 pontos a mais.', cost: 400, premises: 'garage' },
  { id: 'bench', name: 'Bancada de reparo', description: 'Consertos levam 1 dia em vez de 2.', cost: 450, premises: 'garage' },
  { id: 'alarm', name: 'Alarme', description: 'Evita furtos e reduz a atenção da polícia.', cost: 500, premises: 'shop' },
  { id: 'safe', name: 'Fundo falso', description: 'Esconde 1 item roubado da fiscalização.', cost: 600, premises: 'shop' },
  { id: 'shelves2', name: 'Estante grande', description: '+6 vagas no estoque.', cost: 900, premises: 'shop' },
  { id: 'ads', name: 'Anúncio na rádio', description: '+1 cliente por dia e mais reputação por venda.', cost: 1000, premises: 'shop' },
  { id: 'lawyer', name: 'Advogado de confiança', description: 'Multas da fiscalização caem pela metade.', cost: 2500, premises: 'gallery' },
]

const SHELF_BONUS: Readonly<Record<string, number>> = { shelves: 4, shelves2: 6 }

export function upgradeById(id: string): Upgrade | undefined {
  return UPGRADES.find((u) => u.id === id)
}

export function hasUpgrade(state: GameState, id: string): boolean {
  return state.upgrades.includes(id)
}

/** Items are small on the shelf (big in the detail card): every place holds 4× the base. */
export const CAPACITY_SCALE = 4

export function capacityFor(premises: PremisesId, upgrades: readonly string[]): number {
  return CAPACITY_SCALE * (PREMISES[premises].capacity + upgrades.reduce((sum, id) => sum + (SHELF_BONUS[id] ?? 0), 0))
}

/** Days a repair takes (bench halves it). */
export function repairDays(state: GameState): number {
  return hasUpgrade(state, 'bench') ? 1 : 2
}

/** Rent due on payday (week = 1, 2, 3...), before the year's rules. */
export function rentForWeek(premises: PremisesId, week: number): number {
  const base = PREMISES[premises].rent * (1 + RENT_GROWTH * (week - 1))
  const full = Math.round(base)
  return week <= RENT_DISCOUNT_WEEKS ? Math.round(full / 2) : full
}

/**
 * Rent this run actually charges: the year's rent rule scales it, and in the first weeks
 * Tio Zé's discount grows or shrinks with how generous he is this year.
 */
export function rentDue(state: Pick<GameState, 'premises' | 'day' | 'runMods'>, week = weekOf(state.day)): number {
  const full = Math.round(PREMISES[state.premises].rent * (1 + RENT_GROWTH * (week - 1)) * runPct(state, 'rentPct'))
  if (week > RENT_DISCOUNT_WEEKS) return full
  const discount = Math.min(0.9, Math.max(0, 0.5 * runPct(state, 'uncleHelpPct')))
  return Math.round(full * (1 - discount))
}

export function weekOf(day: number): number {
  return Math.ceil(day / RENT_EVERY_DAYS)
}

export function isPayday(day: number): boolean {
  return day % RENT_EVERY_DAYS === 0
}

export function daysUntilPayday(day: number): number {
  return (RENT_EVERY_DAYS - (day % RENT_EVERY_DAYS)) % RENT_EVERY_DAYS
}

/** Calendar date of a game day, e.g. "01/09/1999". */
export function dateOf(day: number): string {
  const d = new Date(Date.UTC(1999, 8, day))
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}/${d.getUTCFullYear()}`
}

export function traffic(state: GameState): { sellers: number; buyers: number } {
  const place = PREMISES[state.premises].traffic
  const buyers =
    13 +
    place +
    (hasUpgrade(state, 'window') ? 1 : 0) +
    (hasUpgrade(state, 'ads') ? 1 : 0) +
    (state.reputation >= 60 ? 1 : 0)
  return {
    // The flea-market weekday of this run brings one more seller to the counter (two broke the balance).
    sellers: 5 + place + (hasUpgrade(state, 'phone') ? 1 : 0) + (isFairDay(state) ? 1 : 0),
    buyers: Math.max(1, Math.round(buyers * runPct(state, 'customerTrafficPct'))),
  }
}

function fail(error: SimError): Result {
  return { ok: false, error }
}

export function buyUpgrade(state: GameState, id: string): Result {
  const up = upgradeById(id)
  if (!up) return fail('ITEM_NOT_FOUND')
  if (hasUpgrade(state, id)) return fail('ALREADY_OWNED')
  if (PREMISES_ORDER.indexOf(state.premises) < PREMISES_ORDER.indexOf(up.premises)) return fail('LOCKED')
  if (state.money < up.cost) return fail('INSUFFICIENT_FUNDS')
  const upgrades = [...state.upgrades, id]
  return {
    ok: true,
    state: {
      ...state,
      money: state.money - up.cost,
      upgrades,
      capacity: capacityFor(state.premises, upgrades),
    },
  }
}

/** Move to a bigger place: needs the money and reputation; upgrades come along. */
export function moveTo(state: GameState, id: PremisesId): Result {
  const place = PREMISES[id]
  if (PREMISES_ORDER.indexOf(id) !== PREMISES_ORDER.indexOf(state.premises) + 1) return fail('LOCKED')
  if (state.reputation < place.minReputation) return fail('LOCKED')
  if (state.money < place.cost) return fail('INSUFFICIENT_FUNDS')
  return {
    ok: true,
    state: {
      ...state,
      money: state.money - place.cost,
      premises: id,
      capacity: capacityFor(id, state.upgrades),
    },
  }
}
