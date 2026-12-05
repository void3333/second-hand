import { create } from 'zustand'
import {
  inWindow,
  capacityFor,
  answerAsk,
  bonusFor,
  buyItem,
  categoriesFor,
  buyOptionsFor,
  buyUpgrade,
  canBuyout,
  checkEnding,
  completeGoals,
  counterOffer,
  createInitialState,
  deliverOrder,
  endDay,
  findCombos,
  generateBuyers,
  inspectItem,
  makeSellerQueue,
  withFirstFind,
  dropItem,
  moveTo,
  normalizeShelf,
  openNegotiation,
  repairDays,
  scavenge,
  sellItem,
  scrapItem,
  scrapValue,
  shelfScore,
  startRepair,
  traffic,
  upgradeById,
  PREMISES,
  BUYOUT_COST,
  ENDINGS,
  rankIndex,
  rankProgress,
  spotBonus,
  scheduleArrivals,
  gaveUp,
  priceMultiplier,
  scheduleSellers,
  tensionPlan,
  startTension,
  finishTension,
  tonight,
  liveNight,
  deliverMail,
  actOnLetter,
  rollRunModifiers,
  autoFillStands,
  exposeUnit,
  storeUnit,
  totalStandSlots,
  addFoundItem,
  nextRandom,
  resolveOddity,
  makeOddity,
  oddityPlan,
  isRush,
  phaseAt,
  gradeDay,
  weatherFor,
  addSkillXp,
  type SkillId,
  maxRoundsFor,
  moodFuzzFor,
  repairCostFor,
  repairDaysFor,
  sellerMood,
  MAX_ROUNDS,
} from '../sim'
import type {
  Buyer,
  EndingId,
  Finding,
  GameState,
  ItemDef,
  Negotiation,
  PremisesId,
  Result,
  SellerOffer,
  DayStar,
  Oddity,
  OddOutcome,
  DayPhase,
  Tension,
  NightOutcome,
  StandId,
} from '../sim'
import { ITEMS, itemById } from './catalog'
import { emit, onGameEvent } from './events'
import { clearSave, loadSave, loadSession, resolveResume, writeSave, writeSession } from './save'
import { INTRO } from './intro'
import { useAmbient } from './ambient'
import { SCENES } from '../story/scenes'
import { CHATS, lifeNotes, type NpcId } from '../story/lives'
import { advance as advanceScene, choose as chooseOption, pickScene, startDialog } from '../story/engine'
import type { Deal, Dialog, Effect, Scene, StoryCtx } from '../story/engine'
import { ERROR_TEXT, FINDING_TEXT, money, nameOf, noteText } from './texts'
import { TUTORIAL } from './tutorial'
import { buyerResident, offerKey, rosterFor, sellerResident } from './residents'
import type { Resident } from './residents'
import { ENCOUNTER_SCENES, FOLLOWUP_SCENES, encountersFor } from '../story/encounters'


const MAX_LOG = 40
const REPAIR_COST_RATIO = 0.25

export function repairCost(def: ItemDef): number {
  return Math.round(def.basePrice * REPAIR_COST_RATIO)
}

export interface LogEntry {
  readonly id: number
  readonly text: string
}

export type Screen = 'title' | 'intro' | 'playing' | 'ended'
export type Modal = 'shop' | 'night' | 'news' | 'summary' | 'mail' | null

/** What the player did during a day, shown in the evening recap. */
export interface DaySummary {
  readonly day: number
  readonly sold: number
  readonly bought: number
  readonly profit: number
  /** Rent and other night expenses (negative or zero). */
  readonly night: number
  readonly stars: 0 | 1 | 2 | 3
  readonly money: number
  /** The three named stars (what counted, what was missing). */
  readonly checks?: readonly DayStar[]
  /** Best deal of the day: a sale's profit or a bargain bought below table. */
  readonly best?: DayBest | null
  /** Career rank at the start of the day, so the bar can fill on screen. */
  readonly rankBefore?: { readonly index: number; readonly progress: number }
  /** The very first day of the game: a bigger celebration. */
  readonly first?: boolean
}

export interface DayBest {
  readonly kind: 'sale' | 'find'
  readonly defId: string
  readonly name: string
  /** Profit (sale) or table value minus price paid (find). */
  readonly value: number
}

/** What the player has lived in the story: scenes seen, choices made (flags) and how each person feels. */
export interface StoryState {
  readonly seen: readonly string[]
  readonly flags: readonly string[]
  /** 0..100 per character id; grows with chats and good choices. */
  readonly affinity: Readonly<Record<string, number>>
  /** Last day you chatted with each person (one chat per person per day). */
  readonly chats: Readonly<Record<string, number>>
  /** Follow-up scenes waiting for their day, with who started them. */
  readonly pending?: Readonly<Record<string, { readonly day: number; readonly guest?: string; readonly vars?: Readonly<Record<string, string>> }>>
  /** Times each encounter was played. */
  readonly played?: Readonly<Record<string, number>>
  /** Last day you talked to each resident (one conversation per resident per day). */
  readonly talked?: Readonly<Record<string, number>>
  /** Encounters that started on their own today (a few per day). */
  readonly auto?: { readonly day: number; readonly n: number }
}

/** Who an encounter is with: the seller at the counter or a customer. */
export type TalkTarget = { readonly kind: 'seller' } | { readonly kind: 'buyer'; readonly id: string }
/** Encounters that start on their own when a seller walks in, per day. */
const AUTO_TALKS_PER_DAY = 3

const NO_STORY: StoryState = { seen: [], flags: [], affinity: {}, chats: {} }

interface DayMark {
  readonly sold: number
  readonly bought: number
  readonly profit: number
  /** Table value minus price paid over today's purchases (positive part). */
  readonly bargains?: number
  readonly best?: DayBest | null
  readonly rankIndex?: number
  readonly rankProgress?: number
}

/** The day starts here: stats and rank now, nothing bought or sold yet. */
function markOf(game: GameState): DayMark {
  const r = rankProgress(game)
  return { sold: game.stats.sold, bought: game.stats.bought, profit: game.stats.profit, bargains: 0, best: null, rankIndex: r.index, rankProgress: r.progress }
}

/** Keeps the bigger of the day's best deal and a new one. */
function withBest(mark: DayMark, best: DayBest, bargain = 0): DayMark {
  const cur = mark.best
  return { ...mark, bargains: (mark.bargains ?? 0) + Math.max(0, bargain), best: !cur || best.value > cur.value ? best : cur }
}

export interface GameStore {
  readonly screen: Screen
  readonly hasSave: boolean
  readonly game: GameState
  /** Sellers waiting today. The first one is at the counter. */
  readonly sellers: readonly SellerOffer[]
  readonly negotiation: Negotiation | null
  readonly buyers: readonly Buyer[]
  /** Pending counter-bids from buyers (by buyer id). */
  readonly bids: Readonly<Record<string, number>>
  readonly findings: Readonly<Record<string, Finding>>
  readonly log: readonly LogEntry[]
  /** The morning report. */
  readonly news: readonly string[]
  readonly modal: Modal
  readonly summary: DaySummary | null
  /** Current slide of the opening (kept so a reload does not restart it). */
  readonly introIndex: number
  readonly story: StoryState
  /** The conversation on screen, if any. */
  readonly dialog: Dialog | null
  /** A bizarre happening on screen (and how it ended, once chosen). */
  readonly oddity: { readonly event: Oddity; readonly result: OddOutcome | null } | null
  readonly dayMark: DayMark | null
  readonly nightDone: boolean
  /** A timed tension event on screen: its deadline (Date.now ms), clicks so far, and the result once over. */
  readonly tension: { readonly t: Tension; readonly endsAt: number; readonly clicks: number; readonly result: { readonly ok: boolean; readonly text: string } | null } | null
  /** Tonight's lived situation and how it ended (one per night; null = still free). */
  readonly nightStory: { readonly eventId: string; readonly title: string; readonly outcome: NightOutcome; readonly good: boolean; readonly itemName: string | null } | null
  readonly ending: EndingId | null
  readonly tutorialStep: number
  readonly tutorialOn: boolean

  newGame: () => void
  beginIntro: () => void
  finishIntro: () => void
  continueGame: () => void
  saveNow: () => void
  toTitle: () => void
  acceptOffer: () => void
  counter: (price: number) => void
  declineOffer: () => void
  askBuyer: (buyerId: string, price: number) => void
  acceptBid: (buyerId: string) => void
  refuseBid: (buyerId: string) => void
  deliver: (orderId: string, uid: string) => void
  repair: (uid: string) => void
  scrap: (uid: string) => void
  moveStock: (uid: string, x: number, y: number, rotate: boolean) => boolean
  arrange: () => void
  /** Puts a unit on a piece of window furniture (swaps if the slot is taken). */
  exposeStock: (uid: string, stand: StandId, slot?: number) => boolean
  /** Takes a unit off the window, back to the stockroom. */
  storeStock: (uid: string) => boolean
  /** Opens a letter and does what it asks (pay, collect, open the parcel, take the reward). */
  openLetter: (id: string) => boolean
  /** One more click on the tension target (thief, generator). */
  tensionClick: () => void
  /** Picks an offer / answer of the tension event. */
  tensionChoose: (index: number) => void
  /** Ends the tension event now (time ran out, or the task is done). */
  finishTensionNow: () => void
  closeTension: () => void
  /** Lives one choice of one of tonight's situations. */
  liveNightChoice: (eventId: string, choice: number) => void
  inspect: (uid: string) => void
  nextDay: () => void
  buyUpgrade: (id: string) => void
  moveTo: (id: PremisesId) => void
  scavenge: (spotId: string) => void
  buyout: () => void
  setModal: (modal: Modal) => void
  /** Picks a choice of the current oddity (its outcome is rolled and applied). */
  chooseOddity: (index: number) => void
  closeOddity: () => void
  closeSummary: () => void
  checkStory: () => void
  talkTo: (npc: NpcId) => void
  /** Starts a conversation with the seller at the counter or a customer (once per resident per day). */
  chatWith: (target: TalkTarget, auto?: boolean) => boolean
  /** The resident behind a target, and whether you already talked today. */
  guestOf: (target: TalkTarget) => { readonly resident: Resident; readonly talked: boolean } | null
  advanceDialog: () => void
  chooseDialog: (index: number) => void
  skipDialog: () => void
  setIntroIndex: (index: number) => void
  tutorialNext: () => void
  tutorialSkip: () => void
  /** One step back (to reread). */
  tutorialBack: () => void
  /** Opens the tutorial again from the start (steps already done pass by themselves). */
  tutorialRestart: () => void
}

let nextLogId = 1
function addLog(log: readonly LogEntry[], ...texts: string[]): readonly LogEntry[] {
  const fresh = texts.map((text) => ({ id: nextLogId++, text })).reverse()
  return [...fresh, ...log].slice(0, MAX_LOG)
}

const allowedCategories = (game: GameState) => categoriesFor(game.premises)

/** Rolls the day's sellers (and opens the first negotiation) and buyers. */
function dayCrowd(game: GameState, tutorialFirstDay: boolean) {
  const t = traffic(game)
  const queue = makeSellerQueue(game, ITEMS, t.sellers)
  // Day 1 is gentle: honest sellers only, so the tutorial never starts with a trap.
  const honest = tutorialFirstDay
    ? queue.offers.map((o) => ({ ...o, seller: 'honest' as const, stolen: false, clue: null }))
    : queue.offers
  let g: GameState = { ...game, rngState: queue.rngState }
  // The very first seller of the game brings a find (the first ten minutes need a peak).
  const firstFind = tutorialFirstDay ? withFirstFind(g, ITEMS, honest) : { offers: honest, rngState: g.rngState }
  const offers = scheduleSellers(firstFind.offers, g.rngState ^ (g.day * 4099))
  g = { ...g, rngState: firstFind.rngState }
  const first = offers[0]
  let negotiation: Negotiation | null = null
  if (first) {
    const opened = openNegotiation(g.rngState, first)
    negotiation = opened.negotiation
    g = { ...g, rngState: opened.rngState }
  }
  const arrivals = generateBuyers(g, (id) => itemById(id), t.buyers)
  g = { ...g, rngState: arrivals.rngState }
  return { game: g, sellers: offers, negotiation, buyers: scheduleArrivals(arrivals.buyers, g.rngState ^ (g.day * 7919)) }
}

function fresh(): Pick<
  GameStore,
  'game' | 'sellers' | 'negotiation' | 'buyers' | 'bids' | 'findings' | 'log' | 'news' | 'modal' | 'nightDone' | 'nightStory' | 'tension' | 'ending' | 'tutorialStep' | 'tutorialOn' | 'dayMark'
> {
  const seed = Date.now() >>> 0
  // Each new year rolls its own rules (Codex's run modifiers): no two runs feel the same.
  const crowd = dayCrowd({ ...createInitialState(seed), runMods: rollRunModifiers(seed ^ 0x5eed), mailSeed: (seed ^ 0x3a11) >>> 0 }, true)
  return {
    game: crowd.game,
    sellers: crowd.sellers,
    negotiation: crowd.negotiation,
    buyers: crowd.buyers,
    bids: {},
    findings: {},
    log: addLog([], 'Setembro de 1999. A garagem do Tio Zé é sua. Boa sorte!', `Este ano no bairro: ${(crowd.game.runMods ?? []).map((m) => m.name).join(' · ')}.`),
    news: [],
    modal: null,
    nightDone: false,
    nightStory: null,
    tension: null,
    ending: null,
    tutorialStep: 0,
    tutorialOn: true,
    dayMark: markOf(crowd.game),
  }
}

/** The resident playing this seller / customer (name and voice for the log). */
function sellerWho(game: GameState, offer: SellerOffer) {
  return sellerResident(offer.seller, offerKey(game.day, offer))
}
function buyerWho(buyer: Buyer) {
  return buyerResident(buyer.type, buyer.id)
}

/** Old saves had the small shelf: bring the capacity up to the current rule (never down). */
function withCapacity(g: GameState): GameState {
  const cap = capacityFor(g.premises, g.upgrades)
  return cap > g.capacity ? { ...g, capacity: cap } : g
}

let storyTimer: ReturnType<typeof setTimeout> | null = null
/** Looks for a story scene to play a moment from now (lets sounds/animations finish first). */
function scheduleStoryCheck(ms: number): void {
  if (storyTimer) clearTimeout(storyTimer)
  storyTimer = setTimeout(() => useGameStore.getState().checkStory(), ms)
}

/** Sales in a row without losing a customer (cosmetic: sound and sparkles). */
let saleStreak = 0

export const useGameStore = create<GameStore>()((set, get) => {
  function sceneOf(id: string): Scene | undefined {
    return (
      SCENES.find((sc) => sc.id === id) ??
      CHATS.find((sc) => sc.id === id) ??
      ENCOUNTER_SCENES.find((sc) => sc.id === id) ??
      FOLLOWUP_SCENES.find((sc) => sc.id === id)
    )
  }

  /** The resident, item and price behind a conversation target. */
  function targetInfo(s: GameStore, target: TalkTarget) {
    if (target.kind === 'seller') {
      const offer = s.sellers[0]
      if (!offer) return null
      const resident = sellerResident(offer.seller, offerKey(s.game.day, offer))
      return resident ? { resident, side: 'seller' as const, type: `seller-${offer.seller}`, item: offer.def.name, price: s.negotiation?.ask ?? offer.askingPrice, table: offer.def.basePrice } : null
    }
    const buyer = s.buyers.find((b) => b.id === target.id)
    const unit = buyer && s.game.stock.find((u) => u.uid === buyer.stockUid)
    const def = unit && itemById(unit.defId)
    if (!buyer || !def) return null
    const resident = buyerResident(buyer.type, buyer.id)
    return resident ? { resident, side: 'buyer' as const, type: buyer.type, item: def.name, price: def.basePrice, table: def.basePrice } : null
  }

  /** A gift lands on the shelf: some unit of that rarity, if there is room. */
  function giveGift(game: GameState, rarity: NonNullable<Effect['gift']>): GameState {
    const pool = ITEMS.filter((d) => d.rarity === rarity)
    const def = pool[(game.day * 7 + game.nextUid * 13) % Math.max(1, pool.length)]
    if (!def) return game
    const r = buyItem({ ...game, money: game.money + 1 }, def, 1)
    if (!r.ok) return game
    emit({ type: 'buy', price: 0, uid: r.state.stock[r.state.stock.length - 1]?.uid, rarity: def.rarity })
    return r.state
  }

  /** A choice's effect on the deal with the guest: price, max the customer pays, or leaving. */
  function applyDeal(s: GameStore, target: Dialog['target'], deal: Deal | undefined): Partial<GameStore> {
    if (!deal || !target) return {}
    const name = s.dialog?.vars?.nome ?? 'O morador'
    if (target.kind === 'seller') {
      if (!s.sellers[0]) return {}
      if (deal.leave) {
        const next = nextSeller(s.game, s.sellers)
        return { game: next.game, sellers: next.sellers, negotiation: next.negotiation, log: addLog(s.log, `${name} foi embora sem negócio.`) }
      }
      if (deal.ask && s.negotiation) {
        const m = deal.ask
        const n = s.negotiation
        return { negotiation: { ...n, ask: Math.max(1, Math.round(n.ask * m)), reserve: Math.max(1, Math.round(n.reserve * m)) } }
      }
      return {}
    }
    const buyer = s.buyers.find((b) => b.id === target.id)
    if (!buyer) return {}
    if (deal.leave) {
      return {
        buyers: s.buyers.filter((b) => b.id !== buyer.id),
        bids: Object.fromEntries(Object.entries(s.bids).filter(([id]) => id !== buyer.id)),
        log: addLog(s.log, `${name} foi embora sem comprar.`),
      }
    }
    if (deal.max) return { buyers: s.buyers.map((b) => (b.id === buyer.id ? { ...b, maxPrice: Math.max(1, Math.round(b.maxPrice * deal.max!)) } : b)) }
    return {}
  }

  function storyCtx(s: GameStore): StoryCtx {
    const due = Object.fromEntries(Object.entries(s.story.pending ?? {}).map(([k, v]) => [k, v.day]))
    return { game: s.game, flags: new Set(s.story.flags), weather: weatherFor(s.game), rank: rankIndex(s.game), affinity: s.story.affinity, due }
  }

  /** Adds skill experience and announces a level-up (with the perks it unlocks). */
  function gain(game: GameState, skill: SkillId, amount: number): GameState {
    const r = addSkillXp(game, skill, amount)
    if (r.leveledTo !== null) emit({ type: 'skillup', skill, level: r.leveledTo, perks: r.unlocked.map((p) => p.name) })
    return r.state
  }

  /** Money, reputation and heat changes caused by a story choice (small and clamped). */
  function applyEffect(game: GameState, effect?: Effect): GameState {
    if (!effect) return game
    if (effect.gift) game = giveGift(game, effect.gift)
    return {
      ...game,
      money: Math.max(0, game.money + (effect.money ?? 0)),
      reputation: Math.min(100, Math.max(0, game.reputation + (effect.reputation ?? 0))),
      heat: Math.min(100, Math.max(0, game.heat + (effect.heat ?? 0))),
    }
  }

  /** Marks a scene as seen, applies its closing flags/effect and closes the conversation. */
  function finishScene(scene: Scene, skipped: boolean): void {
    void skipped
    const s = get()
    const flags = [...new Set([...s.story.flags, ...(scene.flags ?? [])])]
    const seen = s.story.seen.includes(scene.id) ? s.story.seen : [...s.story.seen, scene.id]
    const affinity = scene.affinity
      ? { ...s.story.affinity, [scene.affinity.who]: Math.min(100, (s.story.affinity[scene.affinity.who] ?? 0) + scene.affinity.amount) }
      : s.story.affinity
    set({ story: { ...s.story, seen, flags, affinity }, game: applyEffect(s.game, scene.effect), dialog: null })
    scheduleStoryCheck(1500)
  }

  /** Sets state, then advances the tutorial while its current step is satisfied. */
  function put(partial: Partial<GameStore>): void {
    set(partial)
    let { tutorialStep, tutorialOn, game, findings } = get()
    while (tutorialOn) {
      const step = TUTORIAL[tutorialStep]
      if (!step || !step.done || !step.done(game, Object.keys(findings).length)) break
      tutorialStep += 1
    }
    if (tutorialStep !== get().tutorialStep) set({ tutorialStep })
  }

  /** Goals + instant endings after any action that changes the game state. */
  function settle(game: GameState, extra: Partial<GameStore> = {}): void {
    const goals = completeGoals(game)
    const ending = checkEnding(goals.state, (id) => itemById(id))
    const logs = goals.done.map((g) => `Meta cumprida: ${g.name}! ${g.rewardMoney > 0 ? `+${money(g.rewardMoney)}` : ''}`.trim())
    if (goals.done.length > 0) emit({ type: 'goal', money: goals.done.reduce((sum, g) => sum + g.rewardMoney, 0) })
    const log = logs.length > 0 ? addLog(extra.log ?? get().log, ...logs) : (extra.log ?? get().log)
    if (ending) return finish(goals.state, ending, { ...extra, log })
    put({ ...extra, game: goals.state, log })
  }

  function finish(game: GameState, ending: EndingId, extra: Partial<GameStore> = {}): void {
    clearSave()
    emit({ type: 'ending', win: ENDINGS[ending].win, id: ending })
    set({ ...extra, game, ending, screen: 'ended', modal: null, hasSave: false })
  }

  function apply(result: Result, onOk: (game: GameState) => void): void {
    if (!result.ok) {
      set({ log: addLog(get().log, ERROR_TEXT[result.error]) })
      emit({ type: 'error' })
      return
    }
    onOk(result.state)
  }

  /** The seller at the counter is done: bring the next one. */
  function nextSeller(game: GameState, sellers: readonly SellerOffer[]) {
    const rest = sellers.slice(1)
    const next = rest[0]
    if (!next) return { game, sellers: rest, negotiation: null }
    const opened = openNegotiation(game.rngState, next)
    return { game: { ...game, rngState: opened.rngState }, sellers: rest, negotiation: opened.negotiation }
  }

  function completePurchase(price: number, prefix: string): void {
    const { game, sellers, log } = get()
    const offer = sellers[0]
    if (!offer) return
    apply(buyItem(game, offer.def, price, buyOptionsFor(game, offer)), (bought) => {
      const had = new Set(game.stock.map((u) => u.uid))
      emit({ type: 'buy', price, uid: bought.stock.find((u) => !had.has(u.uid))?.uid, rarity: offer.def.rarity })
      const next = nextSeller(bought, sellers)
      const bargain = offer.def.basePrice - price
      settle(next.game, {
        dayMark: withBest(get().dayMark ?? markOf(game), { kind: 'find', defId: offer.def.id, name: offer.def.name, value: bargain }, bargain),
        sellers: next.sellers,
        negotiation: next.negotiation,
        log: addLog(log, `${prefix}${offer.def.name} por ${money(price)}.`),
      })
    })
  }

  /** Applies the end of a tension event: lost pieces, customers walking out, the log. */
  function finishTensionWith(input: { clicks?: number; choice?: number }): void {
    const cur = get().tension
    if (!cur || cur.result) return
    const { findings, buyers, log } = get()
    const r = finishTension(get().game, cur.t, input, (id) => itemById(id))
    const lost = new Set(r.lost)
    const minute = useAmbient.getState().minutes
    const leaving = r.clearCustomers ? buyers.filter((b) => (b.arriveAt ?? 0) <= minute) : []
    for (const b of leaving) emit({ type: 'buyerLeft', name: buyerWho(b)?.name ?? 'Cliente' })
    if (r.bought) emit({ type: 'buy', price: 0, uid: r.state.stock[r.state.stock.length - 1]?.uid, rarity: r.bought.rarity })
    emit({ type: 'tension', phase: 'end', kind: cur.t.event.kind, ok: r.ok })
    if (!r.ok) saleStreak = 0
    const gone = new Set(leaving.map((b) => b.id))
    settle(normalizeShelf(r.state, (d) => itemById(d)), {
      tension: { ...cur, result: { ok: r.ok, text: r.text } },
      findings: Object.fromEntries(Object.entries(findings).filter(([k]) => !lost.has(k))),
      buyers: buyers.filter((b) => !lost.has(b.stockUid) && !gone.has(b.id)),
      log: addLog(log, `${cur.t.event.title}: ${r.text}`),
    })
  }

  function sellUnit(buyerId: string, price: number, bonus = 0): void {
    const { game, buyers, bids, findings, log } = get()
    const buyer = buyers.find((b) => b.id === buyerId)
    if (!buyer) return
    const uid = buyer.stockUid
    const name = nameOf(game.stock.find((s) => s.uid === uid)?.defId ?? '')
    const unit = game.stock.find((s) => s.uid === uid)
    const paid = unit?.paid ?? 0
    const def = unit ? itemById(unit.defId) : undefined
    apply(sellItem(game, uid, price), (soldState) => {
      // Remember the category (some mail stories wait for a sale of a kind).
      const sold = def ? { ...soldState, soldCats: [...(soldState.soldCats ?? []), def.category].slice(-40) } : soldState
      saleStreak += 1
      emit({ type: 'sale', price, profit: price - paid, streak: saleStreak, name, rarity: def?.rarity, paid, combo: bonus, window: unit ? inWindow(unit) : false })
      if (rankIndex(sold) > rankIndex(game)) emit({ type: 'rankup', rank: rankIndex(sold) })
      const gone = new Set(buyers.filter((b) => b.stockUid === uid).map((b) => b.id))
      const skilled = gain(sold, 'haggle', 3 + (price >= buyer.maxPrice * (1 + bonus) * 0.95 ? 3 : 0))
      settle(skilled, {
        dayMark: withBest(get().dayMark ?? markOf(game), { kind: 'sale', defId: unit?.defId ?? '', name, value: price - paid }),
        buyers: buyers.filter((b) => !gone.has(b.id)),
        bids: Object.fromEntries(Object.entries(bids).filter(([id]) => !gone.has(id))),
        findings: Object.fromEntries(Object.entries(findings).filter(([k]) => k !== uid)),
        log: addLog(log, `Você vendeu ${name} por ${money(price)}${bonus > 0 ? ` (combo de prateleira +${Math.round(bonus * 100)}%)` : ''}.`),
      })
    })
  }

  const saved = loadSave()
  const resume = resolveResume(loadSession(), saved, INTRO.length)
  const base =
    resume.screen === 'playing' && saved
      ? { ...fresh(), ...saved, game: normalizeShelf(withCapacity(saved.game), (id) => itemById(id)) }
      : resume.screen === 'ended' && resume.endGame
        ? { ...fresh(), game: resume.endGame }
        : fresh()
  if (resume.minutes !== null) useAmbient.setState({ minutes: resume.minutes })

  return {
    ...base,
    screen: resume.screen,
    modal: resume.modal,
    ending: resume.screen === 'ended' ? (resume.ending as EndingId) : null,
    summary: resume.modal === 'summary' ? (resume.summary as DaySummary | null) : null,
    dayMark: (resume.dayMark as DayMark | null) ?? null,
    introIndex: resume.introIndex,
    story: saved?.story ? { affinity: {}, chats: {}, ...saved.story } : NO_STORY,
    dialog: resume.screen === 'playing' ? ((resume.dialog as Dialog | null) ?? null) : null,
    oddity: null,
    hasSave: saved !== null,
    setIntroIndex: (introIndex) => set({ introIndex }),

    newGame: () => {
      clearSave()
      set({ ...fresh(), summary: null, story: NO_STORY, dialog: null, oddity: null, screen: 'playing', hasSave: false })
    },

    beginIntro: () => {
      emit({ type: 'start' })
      saleStreak = 0
      clearSave()
      set({ ...fresh(), summary: null, introIndex: 0, story: NO_STORY, dialog: null, oddity: null, screen: 'intro', hasSave: false })
    },

    finishIntro: () => set({ screen: 'playing' }),

    saveNow: () => {
      const s = get()
      if (s.screen !== 'playing') return
      persistGame(s)
      emit({ type: 'save', manual: true })
    },
    continueGame: () => {
      emit({ type: 'load' })
      const s = loadSave()
      if (!s) return
      set({ ...s, story: s.story ? { affinity: {}, chats: {}, ...s.story } : NO_STORY, dialog: null, oddity: null, summary: null, dayMark: null, game: normalizeShelf(withCapacity(s.game), (id) => itemById(id)), screen: 'playing', hasSave: true })
    },

    toTitle: () => set({ screen: 'title', hasSave: loadSave() !== null, modal: null }),

    acceptOffer: () => {
      const neg = get().negotiation
      if (neg) completePurchase(neg.ask, 'Você comprou ')
    },

    counter: (price) => {
      const { negotiation, sellers, game, log } = get()
      const offer = sellers[0]
      if (!offer || !negotiation) return
      const mood = sellerMood(negotiation, price, moodFuzzFor(game))
      const outcome = counterOffer(negotiation, price, { maxRounds: maxRoundsFor(game, MAX_ROUNDS), mood })
      if (outcome.kind === 'accepted') {
        const saved = Math.max(0, negotiation.ask - outcome.price) / Math.max(1, negotiation.ask)
        set({ game: gain(game, 'haggle', 4 + Math.round(saved * 20)) })
        completePurchase(outcome.price, 'Fechou! Você comprou ')
      } else if (outcome.kind === 'countered') {
        emit({ type: 'haggle', outcome: 'counter' })
        set({
          game: gain(game, 'haggle', 2),
          negotiation: outcome.negotiation,
          log: addLog(log, `Você propôs ${money(price)}. ${sellerWho(game, offer)?.name ?? 'O vendedor'} baixou para ${money(outcome.negotiation.ask)}.`),
        })
      } else {
        emit({ type: 'haggle', outcome: 'walked' })
        const next = nextSeller(game, sellers)
        put({
          game: next.game,
          sellers: next.sellers,
          negotiation: next.negotiation,
          log: addLog(log, `Você propôs ${money(price)}. ${sellerWho(game, offer)?.name ?? 'O vendedor'} foi embora irritado: "${sellerWho(game, offer)?.voice.angry ?? 'Assim não dá.'}"`),
        })
      }
    },

    declineOffer: () => {
      const { sellers, game, log } = get()
      const offer = sellers[0]
      if (!offer) return
      const next = nextSeller(game, sellers)
      put({
        game: next.game,
        sellers: next.sellers,
        negotiation: next.negotiation,
        log: addLog(log, `Você recusou: ${offer.def.name}.`),
      })
    },

    askBuyer: (buyerId, price) => {
      const { buyers, bids, log } = get()
      const buyer = buyers.find((b) => b.id === buyerId)
      if (!buyer) return
      // Shelf combos make the customer willing to pay more (his stored max stays the base value).
      const bonus = bonusFor(findCombos(get().game.stock, (id) => itemById(id)), buyer.stockUid) + spotBonus(get().game, buyer.stockUid, (id) => itemById(id))
      const outcome = answerAsk({ ...buyer, maxPrice: Math.round(buyer.maxPrice * (1 + bonus)) }, price)
      if (outcome.kind === 'buy') {
        sellUnit(buyerId, outcome.price, bonus)
      } else if (outcome.kind === 'counter') {
        // Haggling keeps him interested: the waiting clock starts again.
        const kept = { ...outcome.buyer, maxPrice: buyer.maxPrice, waitFrom: Math.floor(useAmbient.getState().minutes) }
        emit({ type: 'haggle', outcome: 'counter' })
        set({
          buyers: buyers.map((b) => (b.id === buyerId ? kept : b)),
          bids: { ...bids, [buyerId]: outcome.bid },
          log: addLog(log, `${buyerWho(buyer)?.name ?? 'O cliente'} achou caro e ofereceu ${money(outcome.bid)}.`),
        })
      } else {
        emit({ type: 'haggle', outcome: 'walked' })
        saleStreak = 0
        set({
          buyers: buyers.filter((b) => b.id !== buyerId),
          bids: Object.fromEntries(Object.entries(bids).filter(([id]) => id !== buyerId)),
          log: addLog(log, `Você pediu ${money(price)}. ${buyerWho(buyer)?.name ?? 'O cliente'} foi embora: "${buyerWho(buyer)?.voice.angry ?? 'Tá caro.'}"`),
        })
      }
    },

    acceptBid: (buyerId) => {
      const bid = get().bids[buyerId]
      if (bid !== undefined) sellUnit(buyerId, bid)
    },

    refuseBid: (buyerId) => {
      const { buyers, bids, log } = get()
      const buyer = buyers.find((b) => b.id === buyerId)
      set({
        buyers: buyers.filter((b) => b.id !== buyerId),
        bids: Object.fromEntries(Object.entries(bids).filter(([id]) => id !== buyerId)),
        log: addLog(log, `Você recusou a oferta. ${(buyer && buyerWho(buyer)?.name) ?? 'O cliente'} foi embora.`),
      })
    },

    deliver: (orderId, uid) => {
      const { game, findings, log } = get()
      const order = game.orders.find((o) => o.id === orderId)
      apply(deliverOrder(game, orderId, uid), (next) => {
        const delivered = next.orders.length < game.orders.length
        if (delivered) emit({ type: 'orderDelivered', price: order?.price ?? 0 })
        settle(next, {
          findings: delivered ? Object.fromEntries(Object.entries(findings).filter(([k]) => k !== uid)) : findings,
          buyers: get().buyers.filter((b) => b.stockUid !== uid || !delivered),
          log: addLog(
            log,
            delivered
              ? `Encomenda entregue: ${nameOf(order?.defId ?? '')} por ${money(order?.price ?? 0)}.`
              : 'O cliente recusou o aparelho: ele tem problema. Sua reputação caiu.',
          ),
        })
      })
    },

    repair: (uid) => {
      const { game, log } = get()
      const item = game.stock.find((s) => s.uid === uid)
      const def = item && itemById(item.defId)
      if (!item || !def) return set({ log: addLog(log, ERROR_TEXT.ITEM_NOT_FOUND) })
      const cost = repairCostFor(game, repairCost(def))
      const days = repairDaysFor(game, repairDays(game))
      apply(startRepair(game, uid, cost, days), (next) => {
        emit({ type: 'repair' })
        settle(gain(next, 'repair', 12), { log: addLog(log, `Reparo de ${def.name} iniciado: ${money(cost)}, ${days} dia(s).`) })
      })
    },

    scrap: (uid) => {
      const { game, buyers, bids, log } = get()
      const item = game.stock.find((s) => s.uid === uid)
      const def = item && itemById(item.defId)
      if (!item || !def) return set({ log: addLog(log, ERROR_TEXT.ITEM_NOT_FOUND) })
      const refund = scrapValue(def)
      apply(scrapItem(game, uid, refund), (next) => {
        emit({ type: 'scrap' })
        const gone = new Set(buyers.filter((b) => b.stockUid === uid).map((b) => b.id))
        settle(next, {
          buyers: buyers.filter((b) => !gone.has(b.id)),
          bids: Object.fromEntries(Object.entries(bids).filter(([id]) => !gone.has(id))),
          log: addLog(log, `${def.name} foi para o ferro-velho: +${money(refund)}.`),
        })
      })
    },

    moveStock: (uid, x, y, rotate) => {
      // Move or swap (dropping on one unit trades places). A blocked drop is shown on the shelf, not logged.
      const result = dropItem(get().game, uid, x, y, rotate)
      if (!result.ok) return false
      const before = Math.max(0, ...findCombos(get().game.stock, (id) => itemById(id)).map((c) => c.uids.length))
      const after = Math.max(0, ...findCombos(result.state.stock, (id) => itemById(id)).map((c) => c.uids.length))
      emit({ type: 'shelfMove' })
      if (after > before) emit({ type: 'combo', size: after })
      set({ game: result.state })
      return true
    },

    arrange: () => {
      const { game, log } = get()
      const next = autoFillStands(game, (id) => itemById(id))
      if (next === game) return set({ log: addLog(log, 'A vitrine já está cheia (ou o depósito está vazio).') })
      emit({ type: 'shelfMove' })
      const score = shelfScore(next, (id) => itemById(id), totalStandSlots(next)).score
      set({ game: next, log: addLog(log, `Vitrine arrumada. Nota da vitrine: ${score}.`) })
    },

    exposeStock: (uid, stand, slot) => {
      const { game } = get()
      const before = Math.max(0, ...findCombos(game.stock, (id) => itemById(id)).map((c) => c.uids.length))
      const r = exposeUnit(game, uid, stand, slot)
      if (!r.ok) {
        emit({ type: 'error' })
        return false
      }
      emit({ type: 'shelfMove' })
      const after = Math.max(0, ...findCombos(r.state.stock, (id) => itemById(id)).map((c) => c.uids.length))
      if (after > before) emit({ type: 'combo', size: after })
      set({ game: r.state })
      return true
    },

    storeStock: (uid) => {
      const r = storeUnit(get().game, uid)
      if (!r.ok) return false
      emit({ type: 'shelfMove' })
      set({ game: r.state })
      return true
    },

    inspect: (uid) => {
      const { game, findings, log } = get()
      if (findings[uid]) return set({ log: addLog(log, 'Este item já foi avaliado.') })
      const result = inspectItem(game, uid)
      if (!result.ok) {
        emit({ type: 'error' })
        return set({ log: addLog(log, ERROR_TEXT[result.error]) })
      }
      emit({ type: 'inspect', bad: result.finding !== 'nothing' })
      if (result.finding === 'fake') emit({ type: 'fakeFound' })
      if (result.finding === 'stolen') emit({ type: 'stolenFound' })
      settle(
        gain(
          {
            ...game,
            rngState: result.rngState,
            stats: { ...game.stats, inspections: game.stats.inspections + 1 },
          },
          'appraisal',
          result.finding !== 'nothing' ? 8 : 5,
        ),
        {
          findings: { ...findings, [uid]: result.finding },
          log: addLog(log, `${nameOf(game.stock.find((s) => s.uid === uid)?.defId ?? '')}: ${FINDING_TEXT[result.finding]}`),
        },
      )
    },

    nextDay: () => {
      const { game, log, ending } = get()
      if (ending) return
      emit({ type: 'shop', open: false })
      const result = endDay(game, (id) => itemById(id), ITEMS)
      if (result.ending) {
        const notes = result.notes.map(noteText)
        return finish(result.state, result.ending, { log: addLog(log, ...notes) })
      }
      const mark = get().dayMark ?? markOf(game)
      const sold = game.stats.sold - mark.sold
      const bought = game.stats.bought - mark.bought
      const profit = game.stats.profit - mark.profit
      const grade = gradeDay({
        sold,
        bought,
        profit,
        bargains: mark.bargains ?? 0,
        shelfScore: shelfScore(game, (id) => itemById(id), totalStandSlots(game)).score,
        windowItems: game.stock.filter(inWindow).length,
      })
      const summary: DaySummary = {
        day: game.day,
        sold,
        bought,
        profit,
        night: result.state.money - game.money,
        stars: grade.stars,
        checks: grade.checks,
        best: mark.best ?? null,
        rankBefore: mark.rankIndex === undefined ? undefined : { index: mark.rankIndex, progress: mark.rankProgress ?? 0 },
        first: game.day === 1,
        money: result.state.money,
      }
      emit({ type: 'dayEnd', day: game.day, profitToday: profit, sales: sold, stars: grade.stars })
      for (const note of result.notes) {
        if (note.kind === 'rent-paid') emit({ type: 'rentPaid', amount: note.amount, late: false })
        else if (note.kind === 'rent-forgiven') emit({ type: 'rentPaid', amount: 0, late: true })
        else if (note.kind === 'inspection-seized') emit({ type: 'seized', count: note.units, fine: note.fine })
      }
      // Morning: the window is set before the doors open (the rushes are up to you).
      const crowd = dayCrowd(autoFillStands(result.state, (id) => itemById(id)), false)
      const notes = result.notes.map(noteText)
      const day = crowd.game.day
      const goals = completeGoals(crowd.game)
      const goalLogs = goals.done.map((g) => `Meta cumprida: ${g.name}!`)
      const lines = [...notes, ...goalLogs.filter((g) => !notes.includes(g)), ...lifeNotes(day)]
      const stillAlive = checkEnding(goals.state, (id) => itemById(id))
      if (stillAlive) return finish(goals.state, stillAlive, { log })
      // The morning mail: late bills are charged with the fee, then today's letters arrive.
      const mail = deliverMail({ ...goals.state, mailSeed: goals.state.mailSeed ?? ((goals.state.rngState ^ 0x3a11) >>> 0) })
      const mailLines = mail.late.map((l) => `Multa! O boleto de ${l.from} venceu e saiu ${money(Math.round(-(l.money ?? 0) * 1.5))}. Reputação −2.`)
      const newLetters = (mail.state.inbox ?? []).filter((l) => l.day === mail.state.day).length
      emit({ type: 'mail', count: newLetters, late: mail.late.length })
      put({
        game: mail.state,
        sellers: crowd.sellers,
        negotiation: crowd.negotiation,
        buyers: crowd.buyers,
        bids: {},
        nightDone: false,
        nightStory: null,
        tension: null,
        news: lines.length > 0 ? lines : ['Um dia tranquilo na vizinhança.'],
        summary,
        dayMark: markOf(goals.state),
        modal: 'summary',
        log: addLog(log, `Amanheceu o dia ${day}.`, ...lines, ...mailLines, ...(newLetters > 0 ? [`📬 Chegaram ${newLetters} carta(s).`] : [])),
      })
    },

    tensionClick: () => {
      const cur = get().tension
      if (!cur || cur.result) return
      const clicks = cur.clicks + 1
      set({ tension: { ...cur, clicks } })
      if (clicks >= (cur.t.need ?? 5)) get().finishTensionNow()
    },

    tensionChoose: (index) => {
      const cur = get().tension
      if (!cur || cur.result) return
      finishTensionWith({ choice: index })
    },

    finishTensionNow: () => {
      const cur = get().tension
      if (!cur || cur.result) return
      finishTensionWith({ clicks: cur.clicks })
    },

    closeTension: () => set({ tension: null }),

    liveNightChoice: (eventId, choice) => {
      const { game, log, nightStory } = get()
      if (nightStory) return
      const event = tonight(game).find((e) => e.id === eventId)
      if (!event) return
      const r = liveNight(game, event, choice, ITEMS, allowedCategories(game))
      if (!r) return
      emit({ type: 'night', good: r.good, id: event.id })
      if (r.item) emit({ type: 'buy', price: 0, uid: r.state.stock[r.state.stock.length - 1]?.uid, rarity: r.item.rarity })
      settle(normalizeShelf(r.state, (d) => itemById(d)), {
        nightStory: { eventId, title: event.title, outcome: r.outcome, good: r.good, itemName: r.item?.name ?? null },
        log: addLog(log, `${event.title}: ${r.outcome.text}${r.item ? ` Você ficou com ${r.item.name}.` : ''}`),
      })
    },

    openLetter: (id) => {
      const { game, log } = get()
      const letter = (game.inbox ?? []).find((l) => l.id === id)
      const r = actOnLetter(game, id, ITEMS, allowedCategories(game))
      if (!r.ok) {
        emit({ type: 'error' })
        set({ log: addLog(log, r.error === 'INSUFFICIENT_FUNDS' ? 'Dinheiro não dá para pagar este boleto agora.' : r.error === 'STOCK_FULL' ? 'Sem espaço no estoque para o pacote. Venda algo antes.' : ERROR_TEXT[r.error]) })
        return false
      }
      const o = r.outcome
      emit({ type: 'letter', kind: o.kind === 'item' ? 'item' : o.kind })
      if (o.kind === 'item' || (o.kind === 'reward' && o.def)) {
        const def = o.kind === 'item' ? o.def : o.def
        const added = r.state.stock[r.state.stock.length - 1]
        if (def) emit({ type: 'buy', price: 0, uid: added?.uid, rarity: def.rarity })
      }
      const text =
        o.kind === 'paid' ? `Você pagou ${money(o.amount)} (${letter?.from ?? 'boleto'}).`
        : o.kind === 'collected' ? `Você recebeu ${money(o.amount)} pelo correio.`
        : o.kind === 'item' ? (o.def ? `Pacote aberto: ${o.def.name}! Foi para o depósito.` : 'O pacote estava vazio. Só papel picado.')
        : o.kind === 'reward' ? `Fim da história "${letter?.chainTitle ?? ''}": ${o.reward.kind === 'money' ? money(o.reward.amount) : o.reward.kind === 'rep' ? `+${o.reward.amount} de reputação` : (o.def?.name ?? 'um item')}!`
        : ''
      settle(normalizeShelf(r.state, (d) => itemById(d)), text ? { log: addLog(log, text) } : {})
      return true
    },

    buyUpgrade: (id) => {
      const { game, log } = get()
      apply(buyUpgrade(game, id), (next) => {
        emit({ type: 'upgradeBought', id })
        settle(normalizeShelf(next, (d) => itemById(d)), { log: addLog(log, `Melhoria comprada: ${upgradeById(id)?.name ?? id}.`) })
      })
    },

    moveTo: (id) => {
      const { game, log } = get()
      apply(moveTo(game, id), (next) => {
        emit({ type: 'moved', premises: id })
        settle(normalizeShelf(next, (d) => itemById(d)), { log: addLog(log, `Você se mudou para: ${PREMISES[id].name}!`) })
      })
    },

    scavenge: (spotId) => {
      const { game, log, nightDone } = get()
      if (nightDone) return set({ log: addLog(log, 'Você já saiu para garimpar esta noite.') })
      const result = scavenge(game, spotId, ITEMS, allowedCategories(game))
      if (!result.ok || !result.outcome) {
        return set({ log: addLog(log, result.ok ? 'Nada aconteceu.' : ERROR_TEXT[result.error]) })
      }
      const outcome = result.outcome
      emit({ type: 'scavenged', outcome: outcome.kind === 'found' ? 'found' : outcome.kind === 'junk' ? 'junk' : 'hurt', rarity: outcome.kind === 'found' ? outcome.def.rarity : undefined })
      const text =
        outcome.kind === 'found'
          ? `Você garimpou ${outcome.def.name} (de graça!). Falta descobrir o estado dele.`
          : outcome.kind === 'junk'
            ? 'Só achou sucata que não serve para nada.'
            : `Você se machucou no garimpo e gastou ${money(outcome.cost)} no farmacêutico.`
      settle(gain(result.state, 'scavenge', 6), { nightDone: true, log: addLog(log, text) })
    },

    chooseOddity: (index) => {
      const { oddity, game, log, findings, buyers } = get()
      if (!oddity || oddity.result) return
      const choice = oddity.event.choices[index] ?? oddity.event.choices[oddity.event.choices.length - 1]
      if (!choice) return
      const [roll, rngState] = nextRandom(game.rngState)
      const outcome = resolveOddity(choice, roll)
      let g: GameState = {
        ...game,
        rngState,
        money: Math.max(0, game.money + (outcome.money ?? 0)),
        reputation: Math.max(0, Math.min(100, game.reputation + (outcome.rep ?? 0))),
        heat: Math.max(0, Math.min(100, game.heat + (outcome.heat ?? 0))),
      }
      const extra: string[] = []
      let lostUid: string | null = null
      if (outcome.loseItem) {
        const pool = g.stock.filter((u) => u.repairDaysLeft === 0)
        const [r2, rng2] = nextRandom(g.rngState)
        const lost = pool[Math.floor(r2 * pool.length)]
        g = { ...g, rngState: rng2 }
        if (lost) {
          lostUid = lost.uid
          g = { ...g, stock: g.stock.filter((u) => u.uid !== lost.uid) }
          extra.push(`Você perdeu: ${nameOf(lost.defId)}.`)
        }
      }
      if (outcome.item) {
        const want = outcome.item
        const cats = allowedCategories(g)
        const pool = ITEMS.filter((d) => d.rarity === want.rarity && (want.category ? d.category === want.category : cats.includes(d.category)))
        const [r3, rng3] = nextRandom(g.rngState)
        g = { ...g, rngState: rng3 }
        const def = pool[Math.floor(r3 * pool.length)]
        if (def) {
          const found = addFoundItem(g, def)
          if (found.ok) {
            g = found.state
            extra.push(`Ganhou: ${def.name}!`)
          } else extra.push(`Não coube na prateleira: ${def.name} ficou para trás.`)
        }
      }
      const good = (outcome.money ?? 0) > 0 || (outcome.rep ?? 0) > 0 || Boolean(outcome.item)
      const bad = (outcome.money ?? 0) < 0 || (outcome.rep ?? 0) < 0 || (outcome.heat ?? 0) > 0 || Boolean(lostUid)
      emit({ type: 'oddityResult', tone: bad && !good ? 'bad' : good && !bad ? 'good' : bad ? 'bad' : 'neutral', lost: Boolean(lostUid), kind: oddity.event.id.split('-')[0] })
      settle(g, {
        oddity: { event: oddity.event, result: outcome },
        findings: lostUid ? Object.fromEntries(Object.entries(findings).filter(([k]) => k !== lostUid)) : findings,
        buyers: lostUid ? buyers.filter((b) => b.stockUid !== lostUid) : buyers,
        log: addLog(log, `${oddity.event.title}: ${outcome.text}`, ...extra),
      })
    },

    closeOddity: () => set({ oddity: null }),

    buyout: () => {
      const { game } = get()
      if (!canBuyout(game)) return set({ log: addLog(get().log, `Você precisa estar na Galeria com ${money(BUYOUT_COST)} em caixa.`) })
      finish({ ...game, money: game.money - BUYOUT_COST }, 'buyout')
    },

    closeSummary: () => {
      const { game, modal } = get()
      if (modal !== 'summary') return
      emit({ type: 'newDay', day: game.day })
      set({ modal: 'news', summary: null })
    },
    checkStory: () => {
      const s = get()
      if (s.screen !== 'playing' || s.modal || s.dialog || s.game.day < 2) return
      // Consequences first: a follow-up whose day has come, played with the same resident.
      const ctx0 = storyCtx(s)
      const fu = FOLLOWUP_SCENES.find((sc) => !s.story.seen.includes(sc.id) && sc.when(ctx0))
      if (fu) {
        const p = s.story.pending?.[fu.id]
        const d = startDialog(fu, ctx0)
        if (d) return set({ dialog: { ...d, guest: p?.guest, vars: p?.vars } })
      }
      const scene = pickScene(SCENES, storyCtx(s), new Set(s.story.seen))
      if (!scene) return
      const dialog = startDialog(scene, storyCtx(s))
      if (dialog) set({ dialog })
    },

    guestOf: (target) => {
      const s = get()
      const t = targetInfo(s, target)
      return t ? { resident: t.resident, talked: s.story.talked?.[t.resident.id] === s.game.day } : null
    },

    chatWith: (target, auto = false) => {
      const s = get()
      if (s.screen !== 'playing' || s.modal || s.dialog) return false
      const t = targetInfo(s, target)
      if (!t || s.story.talked?.[t.resident.id] === s.game.day) return false
      const ctx = storyCtx(s)
      const list = encountersFor(t.side, t.resident.role, ctx, s.story.played ?? {})
      if (list.length === 0) return false
      let h = Math.imul(s.game.day * 7919 + t.resident.id.length * 131 + t.resident.id.charCodeAt(t.resident.id.length - 1), 2654435761) >>> 0
      h = (h ^ (h >>> 13)) >>> 0
      const enc = list[h % list.length]!
      const scene = ENCOUNTER_SCENES.find((sc) => sc.id === `enc:${enc.id}`)
      const base = scene && startDialog(scene, ctx)
      if (!base) return false
      const first = t.resident.name
      const vars = { nome: first, item: t.item, preco: money(t.price), tabela: money(t.table), type: t.type, seed: String(h) }
      const auto0 = s.story.auto?.day === s.game.day ? s.story.auto : { day: s.game.day, n: 0 }
      emit({ type: 'chat', residentId: t.resident.id })
      set({
        dialog: { ...base, guest: t.resident.id, vars, target },
        story: {
          ...s.story,
          talked: { ...s.story.talked, [t.resident.id]: s.game.day },
          played: { ...s.story.played, [enc.id]: (s.story.played?.[enc.id] ?? 0) + 1 },
          auto: auto ? { day: s.game.day, n: auto0.n + 1 } : auto0,
        },
      })
      return true
    },

    talkTo: (npc) => {
      const s = get()
      if (s.screen !== 'playing' || s.modal || s.dialog) return
      if ((s.story.chats[npc] ?? 0) === s.game.day) return
      const ctx = storyCtx(s)
      const seen = new Set(s.story.seen)
      const chat = CHATS.find((c) => c.chat === npc && !seen.has(c.id) && c.when(ctx))
      const chats = { ...s.story.chats, [npc]: s.game.day }
      if (chat) {
        const dialog = startDialog(chat, ctx)
        set({ story: { ...s.story, chats }, dialog })
      } else {
        // Nothing new to say: a short hello still warms things up a little.
        set({ story: { ...s.story, chats, affinity: { ...s.story.affinity, [npc]: Math.min(100, (s.story.affinity[npc] ?? 0) + 1) } } })
      }
    },

    advanceDialog: () => {
      const s = get()
      const scene = s.dialog ? sceneOf(s.dialog.sceneId) : undefined
      if (!s.dialog || !scene) return set({ dialog: null })
      const next = advanceScene(scene, s.dialog, storyCtx(s))
      if (next) set({ dialog: { ...s.dialog, ...next } })
      else finishScene(scene, false)
    },

    chooseDialog: (index) => {
      const s = get()
      const scene = s.dialog ? sceneOf(s.dialog.sceneId) : undefined
      if (!s.dialog || !scene) return
      const picked = chooseOption(scene, s.dialog, index, storyCtx(s))
      if (!picked) return
      const { choice } = picked
      const dialog = picked.dialog ? { ...s.dialog, ...picked.dialog } : null
      const flags = choice.flag && !s.story.flags.includes(choice.flag) ? [...s.story.flags, choice.flag] : s.story.flags
      const pending = choice.schedule
        ? { ...s.story.pending, [choice.schedule.scene]: { day: s.game.day + choice.schedule.inDays, guest: s.dialog.guest, vars: s.dialog.vars } }
        : s.story.pending
      const deal = applyDeal({ ...s, game: applyEffect(s.game, choice.effect) }, s.dialog.target, choice.deal)
      set({ story: { ...s.story, flags, pending }, game: applyEffect(s.game, choice.effect), ...deal, dialog })
      if (!dialog) finishScene(scene, false)
    },

    skipDialog: () => {
      const s = get()
      const scene = s.dialog ? sceneOf(s.dialog.sceneId) : undefined
      if (scene) finishScene(scene, true)
      else set({ dialog: null })
    },

    setModal: (modal) => {
      const was = get().modal
      set({ modal })
      if (was === 'news' && modal === null) scheduleStoryCheck(500)
    },

    tutorialNext: () => put({ tutorialStep: get().tutorialStep + 1 }),
    tutorialSkip: () => set({ tutorialOn: false }),
    tutorialBack: () => set({ tutorialStep: Math.max(0, get().tutorialStep - 1) }),
    tutorialRestart: () => set({ tutorialOn: true, tutorialStep: 0 }),
  }
})

// Remember which screen the player is on (and the hour), always: F5 or closing the tab changes nothing.
let lastSession = ''
function saveSession(): void {
  const s = useGameStore.getState()
  const data = {
    screen: s.screen,
    modal: s.modal,
    summary: s.summary,
    dayMark: s.dayMark,
    dialog: s.dialog,
    introIndex: s.introIndex,
    ending: s.ending,
    endGame: s.screen === 'ended' ? s.game : null,
    minutes: Math.floor(useAmbient.getState().minutes / 5) * 5,
  }
  const json = JSON.stringify(data)
  if (json === lastSession) return
  lastSession = json
  writeSession(data)
}
useGameStore.subscribe(saveSession)
useAmbient.subscribe(saveSession)
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', saveSession)
  document.addEventListener('visibilitychange', () => document.hidden && saveSession())
}

// Story: look for a scene after milestones, and once after loading a game that was open.
onGameEvent((e) => {
  if (e.type === 'rankup' || e.type === 'goal' || e.type === 'newDay') scheduleStoryCheck(e.type === 'newDay' ? 2500 : 1800)
})
if (typeof window !== 'undefined' && useGameStore.getState().screen === 'playing') scheduleStoryCheck(1500)

/** Writes the whole game to storage (autosave and the manual Save button share it). */
function persistGame(s: GameStore): void {
  writeSave({
    game: s.game,
    sellers: s.sellers,
    negotiation: s.negotiation,
    buyers: s.buyers,
    bids: s.bids,
    findings: s.findings,
    log: s.log,
    news: s.news,
    modal: null,
    nightDone: s.nightDone,
    ending: null,
    tutorialStep: s.tutorialStep,
    tutorialOn: s.tutorialOn,
    story: s.story,
  })
}

// Autosave while playing; a quiet "saved" cue at most every 25 seconds.
let lastAutoCue = 0
useGameStore.subscribe((s) => {
  if (s.screen !== 'playing') return
  persistGame(s)
  const now = Date.now()
  if (now - lastAutoCue > 25000) {
    if (lastAutoCue !== 0) emit({ type: 'save', manual: false })
    lastAutoCue = now
  }
})


/*
 * Sometimes the seller who just walked in starts talking on their own (a few times a day,
 * never during the tutorial or on day 1): people, not just prices.
 */
let lastCounter = ''
useGameStore.subscribe((s) => {
  const offer = s.sellers[0]
  const key = offer ? `${s.game.day}:${offerKey(s.game.day, offer)}` : ''
  if (key === lastCounter) return
  lastCounter = key
  if (!offer || s.screen !== 'playing' || s.tutorialOn || s.game.day < 2) return
  const auto = s.story.auto?.day === s.game.day ? s.story.auto.n : 0
  if (auto >= AUTO_TALKS_PER_DAY) return
  let h = Math.imul(key.length * 97 + s.game.day * 31 + s.sellers.length * 7, 2654435761) >>> 0
  h = (h ^ (h >>> 15)) >>> 0
  if (h % 100 >= 45) return
  setTimeout(() => useGameStore.getState().chatWith({ kind: 'seller' }, true), 900)
})

/* The day's cast is handed out in a fixed order (counter queue, then customers), so nobody
 * appears twice and no two people share a face; a reload keeps the same people. */
let rosterKey = ''
function castToday(s: GameStore): void {
  const key = `${s.game.day}|${s.sellers.length}|${s.buyers.length}`
  if (key === rosterKey) return
  rosterKey = key
  rosterFor(s.game.day)
  for (const o of s.sellers) sellerResident(o.seller, offerKey(s.game.day, o))
  for (const b of s.buyers) buyerResident(b.type, b.id)
}
castToday(useGameStore.getState())
useGameStore.subscribe(castToday)

/*
 * Customers who wait too long give up and leave: the sale is lost and the streak breaks.
 * The waiting clock stops while a conversation, a modal or the first tutorial day is on.
 */
let lastWaitMinute = useAmbient.getState().minutes
useAmbient.subscribe(({ minutes }) => {
  const delta = minutes - lastWaitMinute
  lastWaitMinute = minutes
  const s = useGameStore.getState()
  if (s.screen !== 'playing' || s.buyers.length === 0 || delta <= 0) return
  const inside = (b: Buyer) => (b.arriveAt ?? 0) <= minutes
  if (s.dialog || s.modal || s.oddity || (s.tutorialOn && s.game.day === 1)) {
    // Paused: push every waiting clock forward by the time that passed.
    useGameStore.setState({ buyers: s.buyers.map((b) => (inside(b) ? { ...b, waitFrom: (b.waitFrom ?? b.arriveAt ?? 0) + delta } : b)) })
    return
  }
  // A customer walking in looks at the window as it is now: if what they wanted left the
  // display (sold or taken to the back), they pick something else on show, or walk out.
  const targeted = new Set(s.buyers.filter((b) => inside(b) && b.id).map((b) => b.stockUid))
  const shown = s.game.stock.filter((u) => u.stand !== undefined && u.repairDaysLeft <= 0)
  let repicked = false
  const empty: Buyer[] = []
  const buyers = s.buyers.map((b) => {
    if (!inside(b)) return b
    // Already wants a piece that still exists (on display, or even taken to the back): keep it.
    if (b.stockUid && s.game.stock.some((u) => u.uid === b.stockUid)) return b
    if (shown.some((u) => u.uid === b.stockUid)) return b
    const old = itemById(s.game.stock.find((u) => u.uid === b.stockUid)?.defId ?? '')
    const pick = shown.find((u) => !targeted.has(u.uid))
    if (!pick) {
      empty.push(b)
      return b
    }
    targeted.add(pick.uid)
    repicked = true
    const def = itemById(pick.defId)
    const ratio = b.priceFraction ?? (old && old.basePrice > 0 ? b.maxPrice / old.basePrice : 0.9)
    const mult = def ? priceMultiplier(s.game, def.category) : 1
    return { ...b, stockUid: pick.uid, maxPrice: Math.max(1, Math.round((def?.basePrice ?? 0) * ratio * (b.priceFraction !== undefined ? mult : 1))) }
  })
  if (empty.length > 0) {
    const ids = new Set(empty.map((b) => b.id))
    for (const b of empty) emit({ type: 'buyerLeft', name: buyerWho(b)?.name ?? 'Cliente' })
    useGameStore.setState({
      buyers: buyers.filter((b) => !ids.has(b.id)),
      log: addLog(s.log, ...empty.map((b) => `${buyerWho(b)?.name ?? 'Um cliente'} olhou a vitrine vazia e foi embora.`)),
    })
    return
  }
  if (repicked) {
    useGameStore.setState({ buyers })
    return
  }
  const gone = s.buyers.filter((b) => gaveUp(b, minutes))
  if (gone.length === 0) return
  saleStreak = 0
  const ids = new Set(gone.map((b) => b.id))
  const lines = gone.map((b) => {
    const who = buyerWho(b)
    emit({ type: 'buyerLeft', name: who?.name ?? 'Cliente' })
    return `${who?.name ?? 'Um cliente'} cansou de esperar e foi embora: "${who?.voice.angry ?? 'Demora demais.'}"`
  })
  useGameStore.setState({
    buyers: s.buyers.filter((b) => !ids.has(b.id)),
    bids: Object.fromEntries(Object.entries(s.bids).filter(([id]) => !ids.has(id))),
    log: addLog(s.log, ...lines),
  })
})

/*
 * Oddities: 0-2 bizarre happenings a day, at hours rolled when the day starts. They never
 * interrupt a conversation, a modal or the tutorial day; a missed slot waits for a free moment.
 */
let oddDay = -1
let oddPlan: readonly number[] = []
let oddNext = 0
useAmbient.subscribe(({ minutes }) => {
  const s = useGameStore.getState()
  if (s.screen !== 'playing') return
  if (oddDay !== s.game.day) {
    oddDay = s.game.day
    oddPlan = oddityPlan(s.game.rngState, s.game.day)
    oddNext = 0
  }
  const at = oddPlan[oddNext]
  if (at === undefined || minutes < at) return
  if (s.dialog || s.modal || s.oddity || s.tutorialOn) return
  oddNext++
  const shelf = s.game.stock.map((u) => itemById(u.defId)?.name).filter((n): n is string => Boolean(n))
  const event = makeOddity((s.game.rngState ^ Math.imul(s.game.day * 31 + oddNext, 2654435761)) >>> 0, { day: s.game.day, shelf, money: s.game.money })
  emit({ type: 'oddity' })
  useGameStore.setState({ oddity: { event, result: null } })
})

/* Each rush is a round: count the customers served and lost while it lasts, report at its end. */
let rushPhase: DayPhase | null = null
let rushServed = 0
let rushLost = 0
onGameEvent((e) => {
  if (!rushPhase) return
  if (e.type === 'sale') rushServed++
  else if (e.type === 'buyerLeft') rushLost++
})
useAmbient.subscribe(({ minutes }) => {
  const phase = phaseAt(minutes)
  if (phase === rushPhase) return
  if (rushPhase && useGameStore.getState().screen === 'playing') emit({ type: 'rush', phase: rushPhase, served: rushServed, lost: rushLost })
  rushPhase = isRush(phase) ? phase : null
  rushServed = 0
  rushLost = 0
})

/*
 * Tension events: at most one a day, at an hour rolled when the day starts (in a rush when it
 * can). Never during the tutorial, a conversation, a modal or an oddity. The clock keeps running.
 */
let tensionDay = -1
let tensionAt: number | null = null
useAmbient.subscribe(({ minutes }) => {
  const s = useGameStore.getState()
  if (s.screen !== 'playing') return
  if (tensionDay !== s.game.day) {
    tensionDay = s.game.day
    tensionAt = tensionPlan((s.game.mailSeed ?? s.game.rngState) >>> 0, s.game.day)
  }
  if (tensionAt === null || minutes < tensionAt) return
  if (s.dialog || s.modal || s.oddity || s.tension || s.tutorialOn) return
  tensionAt = null
  const started = startTension(s.game, ITEMS, allowedCategories(s.game), weatherFor(s.game))
  emit({ type: 'tension', phase: 'start', kind: started.tension.event.kind })
  useGameStore.setState({ game: started.state, tension: { t: started.tension, endsAt: Date.now() + started.tension.event.seconds * 1000, clicks: 0, result: null } })
})
