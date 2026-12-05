import { mailChains, nextChainLetter } from '../procgen/mailChains'
import type { ChainReward } from '../procgen/mailChains'
import { morningMail } from '../procgen/mail'
import type { Mail } from '../procgen/mail'
import { addFoundItem } from './actions'
import { nextRandom } from './rng'
import type { Category, GameState, ItemDef, Rarity, SimError } from './types'
import { daysUntilPayday } from './world'

/**
 * The morning mail (Codex's generators: src/procgen/mail.ts and mailChains.ts): letters,
 * bills, payments, parcels and serialized stories. Pure; the inbox lives in the save.
 *  - Bills and collections must be paid; one left for the next morning costs 50% more and
 *    a little reputation (forgetting hurts).
 *  - Payments are collected; parcels are opened (the item goes to the stockroom).
 *  - A story's last chapter carries its reward, given when you read it.
 */
export type LetterAction = 'pay' | 'collect' | 'open' | 'read'

export interface Letter {
  readonly id: string
  readonly day: number
  readonly kind: Mail['kind'] | 'chain'
  readonly from: string
  readonly subject: string
  readonly body: string
  /** Negative = to pay, positive = to collect. */
  readonly money?: number
  readonly item?: { readonly category: Category; readonly rarity: Rarity; readonly strange?: boolean }
  readonly reward?: ChainReward
  readonly chainTitle?: string
  readonly chainStep?: number
  readonly chainLength?: number
  /** Read, and its action (if any) done. */
  readonly done: boolean
  readonly opened: boolean
}

export interface ChainProgress {
  readonly sent: number
  readonly lastSentDay?: number
}

export const LATE_FEE = 0.5
export const LATE_REP = 2

/** What the letter asks of you. */
export function letterAction(l: Pick<Letter, 'money' | 'item' | 'reward'>): LetterAction {
  if (l.money !== undefined && l.money < 0) return 'pay'
  if (l.money !== undefined && l.money > 0) return 'collect'
  if (l.item) return 'open'
  return 'read'
}

/**
 * The morning delivery: unpaid bills from before are charged with the late fee, then today's
 * letters (Codex's morning mail plus at most one story chapter whose condition is met) arrive.
 */
export function deliverMail(state: GameState): { state: GameState; late: readonly Letter[] } {
  const seed = (state.mailSeed ?? 1) >>> 0
  let s = state
  const late = (s.inbox ?? []).filter((l) => !l.done && l.money !== undefined && l.money < 0)
  let money = s.money
  let rep = s.reputation
  for (const l of late) {
    money -= Math.round(-(l.money ?? 0) * (1 + LATE_FEE))
    rep -= LATE_REP
  }
  // Old letters stay one more day to be read, then leave the box (unpaid ones were just settled).
  const kept = (s.inbox ?? []).filter((l) => l.day >= s.day - 1 && !late.includes(l))
  const sales = (s.soldCats ?? []).slice(-12)
  const today = morningMail(seed, {
    day: s.day,
    money: s.money,
    reputation: s.reputation,
    heat: s.heat,
    premises: s.premises,
    rentDueInDays: daysUntilPayday(s.day),
    lastSales: sales,
  }).map(
    (m): Letter => ({
      id: m.id,
      day: s.day,
      kind: m.kind,
      from: m.from,
      subject: m.subject,
      body: m.body,
      ...(m.money !== undefined ? { money: m.money } : {}),
      ...(m.itemHint ? { item: m.itemHint } : {}),
      done: false,
      opened: false,
    }),
  )
  // One story chapter at most per morning, from the first story that can go on.
  const chains = mailChains(seed)
  const progress = { ...(s.chainProgress ?? {}) }
  const ctx = { day: s.day, money: s.money, reputation: s.reputation, soldCategories: (s.soldCats ?? []) as Category[] }
  for (const chain of chains) {
    const p = progress[chain.id] ?? { sent: 0 }
    const next = nextChainLetter(chain, p, ctx)
    if (!next) continue
    today.push({
      id: next.id,
      day: s.day,
      kind: 'chain',
      from: next.from,
      subject: next.subject,
      body: next.body,
      ...(next.reward ? { reward: next.reward } : {}),
      chainTitle: chain.title,
      chainStep: next.chainStep,
      chainLength: chain.chapters.length,
      done: false,
      opened: false,
    })
    progress[chain.id] = { sent: next.chainStep, lastSentDay: s.day }
    break
  }
  s = { ...s, money: Math.max(0, money), reputation: Math.max(0, Math.min(100, rep)), inbox: [...kept, ...today], chainProgress: progress }
  return { state: s, late }
}

export type LetterOutcome = { readonly kind: 'paid' | 'collected'; readonly amount: number } | { readonly kind: 'item'; readonly def: ItemDef | null } | { readonly kind: 'reward'; readonly reward: ChainReward; readonly def?: ItemDef | null } | { readonly kind: 'read' }

/** Opens a letter and does what it asks (pay, collect, open the parcel, take the reward). */
export function actOnLetter(
  state: GameState,
  id: string,
  items: readonly ItemDef[],
  allowed: readonly Category[],
): { ok: true; state: GameState; outcome: LetterOutcome } | { ok: false; error: SimError } {
  const letter = (state.inbox ?? []).find((l) => l.id === id)
  if (!letter) return { ok: false, error: 'ITEM_NOT_FOUND' }
  const mark = (s: GameState): GameState => ({ ...s, inbox: (s.inbox ?? []).map((l) => (l.id === id ? { ...l, done: true, opened: true } : l)) })
  if (letter.done) return { ok: true, state, outcome: { kind: 'read' } }
  const action = letterAction(letter)
  if (action === 'pay') {
    const amount = -(letter.money ?? 0)
    if (state.money < amount) return { ok: false, error: 'INSUFFICIENT_FUNDS' }
    return { ok: true, state: mark({ ...state, money: state.money - amount }), outcome: { kind: 'paid', amount } }
  }
  if (action === 'collect') {
    const amount = letter.money ?? 0
    return { ok: true, state: mark({ ...state, money: state.money + amount }), outcome: { kind: 'collected', amount } }
  }
  const giveItem = (s: GameState, want: { category?: Category; rarity: Rarity; strange?: boolean }): { ok: true; state: GameState; def: ItemDef | null } | { ok: false; error: SimError } => {
    // A "strange" parcel climbs one rarity step: someone sent you something odd.
    const ladder: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']
    const rarity = want.strange ? (ladder[Math.min(4, ladder.indexOf(want.rarity) + 1)] ?? want.rarity) : want.rarity
    let pool = items.filter((d) => d.rarity === rarity && (want.category ? d.category === want.category : allowed.includes(d.category)))
    if (pool.length === 0) pool = items.filter((d) => d.rarity === rarity)
    const [roll, rng] = nextRandom(s.rngState)
    const def = pool[Math.floor(roll * pool.length)] ?? null
    let next: GameState = { ...s, rngState: rng }
    if (def) {
      const r = addFoundItem(next, def)
      if (!r.ok) return { ok: false, error: r.error }
      next = r.state
    }
    return { ok: true, state: next, def }
  }
  if (action === 'open' && letter.item) {
    const g = giveItem(state, letter.item)
    if (!g.ok) return g
    return { ok: true, state: mark(g.state), outcome: { kind: 'item', def: g.def } }
  }
  if (letter.reward) {
    const r = letter.reward
    if (r.kind !== 'item') {
      const next = r.kind === 'money' ? { ...state, money: state.money + r.amount } : { ...state, reputation: Math.min(100, state.reputation + r.amount) }
      return { ok: true, state: mark(next), outcome: { kind: 'reward', reward: r } }
    }
    const g = giveItem(state, { category: r.category, rarity: r.rarity })
    if (!g.ok) return g
    return { ok: true, state: mark(g.state), outcome: { kind: 'reward', reward: r, def: g.def } }
  }
  return { ok: true, state: mark(state), outcome: { kind: 'read' } }
}

/** Letters still waiting for you (unread, or a bill still unpaid). */
export function pendingLetters(state: Pick<GameState, 'inbox'>): number {
  return (state.inbox ?? []).filter((l) => !l.done).length
}
