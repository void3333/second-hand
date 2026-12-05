import { runPct } from './runmods'
import type { GameState } from './types'

/**
 * Skills that level up by use (Skyrim style): do something a lot and it gets better,
 * unlocking perks. Foundation only: a few perks are live, the rest are placeholders
 * (`planned: true`) so the UI and saves are ready for them.
 */
export type SkillId = 'haggle' | 'appraisal' | 'repair' | 'scavenge'

export const SKILL_IDS: readonly SkillId[] = ['haggle', 'appraisal', 'repair', 'scavenge']

export interface Perk {
  readonly id: string
  readonly level: number
  readonly name: string
  readonly text: string
  /** Not implemented yet: shown as "em breve" so the plan is visible. */
  readonly planned?: boolean
}

export interface SkillDef {
  readonly id: SkillId
  readonly name: string
  readonly blurb: string
  /** PLACEHOLDER-ART: icon file name to be drawn later (public/assets/ui/skill-<id>.png). */
  readonly icon: string
  readonly perks: readonly Perk[]
}

export const SKILLS: Readonly<Record<SkillId, SkillDef>> = {
  haggle: {
    id: 'haggle',
    name: 'Pechincha',
    blurb: 'Ganha experiência a cada oferta, compra boa e venda certeira.',
    icon: 'skill-haggle',
    perks: [
      { id: 'haggle-read', level: 2, name: 'Olhar atento', text: 'A régua mostra o humor do outro lado enquanto você arrasta.' },
      { id: 'haggle-rounds', level: 4, name: 'Lábia', text: '+1 tentativa ao comprar de um vendedor.' },
      { id: 'haggle-poker', level: 6, name: 'Cara de paisagem', text: 'A leitura de humor erra bem menos.' },
      { id: 'haggle-master', level: 8, name: 'Mestre da régua', text: 'Mostra a faixa quente de preço na régua.', planned: true },
    ],
  },
  appraisal: {
    id: 'appraisal',
    name: 'Avaliação',
    blurb: 'Cresce ao inspecionar aparelhos e descobrir defeitos.',
    icon: 'skill-appraisal',
    perks: [
      { id: 'appraisal-eye', level: 2, name: 'Olho treinado', text: 'Mostra o risco de defeito já na oferta do vendedor.', planned: true },
      { id: 'appraisal-fake', level: 5, name: 'Faro de falsificação', text: 'Dá um aviso quando o item parece réplica.', planned: true },
    ],
  },
  repair: {
    id: 'repair',
    name: 'Conserto',
    blurb: 'Cresce ao consertar aparelhos com defeito.',
    icon: 'skill-repair',
    perks: [
      { id: 'repair-light', level: 3, name: 'Mão leve', text: 'Conserto 15% mais barato.' },
      { id: 'repair-fast', level: 6, name: 'Atalho de bancada', text: 'Conserto leva 1 dia a menos (mínimo 1).' },
    ],
  },
  scavenge: {
    id: 'scavenge',
    name: 'Garimpo',
    blurb: 'Cresce a cada garimpada noturna.',
    icon: 'skill-scavenge',
    perks: [{ id: 'scavenge-nose', level: 3, name: 'Faro de sucata', text: 'Garimpo acha itens um pouco melhores.', planned: true }],
  },
}

/** Total XP needed to reach level n+1 (index = level - 1). Level 10 is the top. */
export const XP_FOR_LEVEL: readonly number[] = [0, 30, 80, 150, 250, 380, 550, 760, 1020, 1350]
export const MAX_SKILL_LEVEL = XP_FOR_LEVEL.length

export function skillXp(state: GameState, id: SkillId): number {
  return state.skills?.[id] ?? 0
}

export function levelFromXp(xp: number): number {
  let level = 1
  XP_FOR_LEVEL.forEach((need, i) => {
    if (xp >= need) level = i + 1
  })
  return level
}

export function skillLevel(state: GameState, id: SkillId): number {
  return levelFromXp(skillXp(state, id))
}

/** Progress (0..1) inside the current level. */
export function skillProgress(state: GameState, id: SkillId): number {
  const xp = skillXp(state, id)
  const level = levelFromXp(xp)
  const from = XP_FOR_LEVEL[level - 1] ?? 0
  const to = XP_FOR_LEVEL[level]
  if (to === undefined) return 1
  return Math.min(1, (xp - from) / (to - from))
}

/** Adds experience. Returns the new state and the perks unlocked by the level-up (if any). */
export function addSkillXp(state: GameState, id: SkillId, amount: number): { state: GameState; leveledTo: number | null; unlocked: readonly Perk[] } {
  if (!(amount > 0)) return { state, leveledTo: null, unlocked: [] }
  const before = skillLevel(state, id)
  const skills = { haggle: 0, appraisal: 0, repair: 0, scavenge: 0, ...state.skills, [id]: skillXp(state, id) + amount }
  const next = { ...state, skills }
  const after = skillLevel(next, id)
  const unlocked = after > before ? SKILLS[id].perks.filter((p) => p.level > before && p.level <= after && !p.planned) : []
  return { state: next, leveledTo: after > before ? after : null, unlocked }
}

/** True when the skill is high enough for a (live) perk. */
export function hasPerk(state: GameState, perkId: string): boolean {
  for (const def of Object.values(SKILLS)) {
    const perk = def.perks.find((p) => p.id === perkId)
    if (perk) return !perk.planned && skillLevel(state, def.id) >= perk.level
  }
  return false
}

/** Mood-hint blur: 12% at the start, 6% with "Cara de paisagem". */
export function moodFuzzFor(state: GameState): number {
  return hasPerk(state, 'haggle-poker') ? 0.06 : 0.12
}

/** Tries the player gets when buying from a seller. */
export function maxRoundsFor(state: GameState, base: number): number {
  return base + (hasPerk(state, 'haggle-rounds') ? 1 : 0)
}

/** Repair cost and time after skill perks. */
export function repairCostFor(state: GameState, cost: number): number {
  const base = Math.round(cost * runPct(state, 'repairCostPct'))
  return hasPerk(state, 'repair-light') ? Math.max(1, Math.round(base * 0.85)) : Math.max(1, base)
}
export function repairDaysFor(state: GameState, days: number): number {
  return hasPerk(state, 'repair-fast') ? Math.max(1, days - 1) : days
}
