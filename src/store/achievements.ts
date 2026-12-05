import { create } from 'zustand'
import { ACHIEVEMENTS, checkAchievements, createAchProgress } from '../achievements'
import type { AchEvent, AchMeta, AchProgress, AchSnapshot, AchTier, Achievement } from '../achievements'
import { rankIndex } from '../sim'
import type { EndingId, Rarity } from '../sim'
import { itemById } from './catalog'
import { emit, onGameEvent } from './events'
import type { GameEvent } from './events'
import { useGameStore } from './gameStore'

/**
 * Achievements across runs: the catalog and the unlock rules are Codex's (src/achievements);
 * this keeps the save (its own key, so a new game never wipes it), feeds every game event to
 * the rules, and queues the toasts.
 */
const KEY = 'second-hand-achievements'
const VERSION = 1

export interface UnlockInfo {
  /** ISO date-time of the unlock. */
  readonly at: string
  readonly run: number
  readonly day: number
}

interface Saved {
  readonly version: number
  readonly unlocked: Readonly<Record<string, UnlockInfo>>
  readonly progress: AchProgress
  readonly meta: AchMeta
  /** Unlocks the player has already seen on the mural (the rest glow as new). */
  readonly seen: readonly string[]
}

export const EMPTY_META: AchMeta = {
  runs: 0,
  wins: 0,
  endingsSeen: [],
  totalSold: 0,
  totalProfit: 0,
  itemsOwned: [],
  raritiesFound: {},
  residentsMet: [],
  odditiesSeen: [],
}

function fresh(): Saved {
  return { version: VERSION, unlocked: {}, progress: createAchProgress(), meta: EMPTY_META, seen: [] }
}

function load(): Saved {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)
    if (!raw) return fresh()
    const p = JSON.parse(raw) as Partial<Saved>
    return {
      version: VERSION,
      unlocked: p.unlocked ?? {},
      progress: p.progress && typeof p.progress === 'object' ? p.progress : createAchProgress(),
      meta: { ...EMPTY_META, ...(p.meta ?? {}) },
      seen: p.seen ?? [],
    }
  } catch {
    return fresh()
  }
}

export const ACH_BY_ID: ReadonlyMap<string, Achievement> = new Map(ACHIEVEMENTS.map((a) => [a.id, a]))

interface AchStore extends Saved {
  /** Unlocked but not shown yet. */
  readonly toasts: readonly string[]
  readonly muralOpen: boolean
  /** Unlocks that were new when the mural opened (their ribbons stay while you look). */
  readonly fresh: readonly string[]
  shiftToast: () => void
  openMural: (open: boolean) => void
  /** Marks every unlock as seen (the mural was opened). */
  markSeen: () => void
}

export const useAchievements = create<AchStore>()((set, get) => ({
  ...load(),
  toasts: [],
  muralOpen: false,
  fresh: [],
  shiftToast: () => set({ toasts: get().toasts.slice(1) }),
  openMural: (muralOpen) => {
    if (!muralOpen) return set({ muralOpen })
    const all = Object.keys(get().unlocked)
    set({ muralOpen, fresh: all.filter((id) => !get().seen.includes(id)), seen: all })
  },
  markSeen: () => set({ seen: Object.keys(get().unlocked) }),
}))

function persist(s: AchStore): void {
  try {
    if (typeof localStorage === 'undefined') return
    const out: Saved = { version: VERSION, unlocked: s.unlocked, progress: s.progress, meta: s.meta, seen: s.seen }
    localStorage.setItem(KEY, JSON.stringify(out))
  } catch {
    // Storage blocked: achievements just do not persist.
  }
}
useAchievements.subscribe(persist)

const add = <T>(list: readonly T[], v: T): readonly T[] => (list.includes(v) ? list : [...list, v])

/** Save-wide totals after one event. */
export function nextMeta(meta: AchMeta, e: GameEvent, defIdOfUid: (uid: string) => string | undefined): AchMeta {
  switch (e.type) {
    case 'start':
      return { ...meta, runs: meta.runs + 1 }
    case 'ending':
      return { ...meta, wins: meta.wins + (e.win ? 1 : 0), endingsSeen: e.id ? (add(meta.endingsSeen, e.id) as EndingId[]) : meta.endingsSeen }
    case 'sale':
      return { ...meta, totalSold: meta.totalSold + 1, totalProfit: meta.totalProfit + e.profit }
    case 'buy': {
      const defId = e.uid ? defIdOfUid(e.uid) : undefined
      const rarities = e.rarity ? { ...meta.raritiesFound, [e.rarity]: (meta.raritiesFound[e.rarity] ?? 0) + 1 } : meta.raritiesFound
      return { ...meta, itemsOwned: defId ? add(meta.itemsOwned, defId) : meta.itemsOwned, raritiesFound: rarities as Partial<Record<Rarity, number>> }
    }
    case 'chat':
      return { ...meta, residentsMet: add(meta.residentsMet, e.residentId) }
    case 'oddityResult':
      return e.kind ? { ...meta, odditiesSeen: add(meta.odditiesSeen, e.kind) } : meta
    default:
      return meta
  }
}

/** The public picture of the run the rules may read (no hidden defect/fake/stolen flags). */
export function snapshotOf(): AchSnapshot {
  const s = useGameStore.getState()
  const g = s.game
  const skills = g.skills ?? {}
  return {
    day: g.day,
    money: g.money,
    reputation: g.reputation,
    heat: g.heat,
    premises: g.premises,
    capacity: g.capacity,
    upgrades: g.upgrades,
    goalsDone: g.goalsDone,
    graceUsed: g.graceUsed,
    ...(s.ending ? { ending: s.ending } : {}),
    stats: g.stats,
    skills: { haggle: skills.haggle ?? 0, appraisal: skills.appraisal ?? 0, repair: skills.repair ?? 0, scavenge: skills.scavenge ?? 0 },
    rank: rankIndex(g),
    stock: g.stock.flatMap((u) => {
      const def = itemById(u.defId)
      return def ? [{ defId: u.defId, paid: u.paid, repaired: u.repaired, rarity: def.rarity, category: def.category }] : []
    }),
    story: { seen: s.story.seen, flags: s.story.flags, affinity: s.story.affinity, played: s.story.played ?? {} },
  }
}

const TIER_ORDER: Readonly<Record<AchTier, number>> = { secreta: 0, grande: 1, media: 2, pequena: 3 }

function handle(e: GameEvent): void {
  if (e.type === 'achievement' || e.type === 'save' || e.type === 'load' || e.type === 'error') return
  const st = useAchievements.getState()
  const game = useGameStore.getState().game
  const meta = nextMeta(st.meta, e, (uid) => game.stock.find((u) => u.uid === uid)?.defId)
  const { progress, unlocked } = checkAchievements({ event: e as AchEvent, snapshot: snapshotOf(), meta }, st.progress)
  if (unlocked.length === 0) {
    if (meta !== st.meta || progress !== st.progress) useAchievements.setState({ meta, progress })
    return
  }
  const at = new Date().toISOString()
  const info: UnlockInfo = { at, run: meta.runs, day: game.day }
  const added = Object.fromEntries(unlocked.map((id) => [id, info]))
  // Biggest first, so a pile of unlocks ends on the small ones.
  const order = [...unlocked].sort((a, b) => TIER_ORDER[ACH_BY_ID.get(a)?.tier ?? 'pequena'] - TIER_ORDER[ACH_BY_ID.get(b)?.tier ?? 'pequena'])
  useAchievements.setState({ meta, progress, unlocked: { ...st.unlocked, ...added }, toasts: [...st.toasts, ...order] })
  for (const id of order) emit({ type: 'achievement', id, tier: ACH_BY_ID.get(id)?.tier ?? 'pequena' })
}

// After the action that emitted the event has written its state (events fire mid-action).
onGameEvent((e) => queueMicrotask(() => handle(e)))
