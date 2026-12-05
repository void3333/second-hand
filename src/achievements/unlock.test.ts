import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES, checkAchievements, createAchProgress } from './index'
import type { AchEvent, AchInput, AchMeta, AchSnapshot } from './index'

const snapshot: AchSnapshot = {
  day: 1, money: 300, reputation: 0, heat: 0, premises: 'garage', capacity: 40,
  upgrades: [], goalsDone: [], graceUsed: false,
  stats: { bought: 0, sold: 0, profit: 0, inspections: 0, repairs: 0, scavenged: 0, stolenSold: 0, fakesSold: 0, ordersDone: 0 },
  skills: { haggle: 0, appraisal: 0, repair: 0, scavenge: 0 },
  rank: 0, stock: [], story: { seen: [], flags: [], affinity: {}, played: {} },
}
const meta: AchMeta = {
  runs: 1, wins: 0, endingsSeen: [], totalSold: 0, totalProfit: 0, itemsOwned: [], raritiesFound: {},
  residentsMet: [], odditiesSeen: [],
}

function input(event: AchEvent, overrides: Partial<Omit<AchInput, 'event'>> = {}): AchInput {
  return { event, snapshot, meta, ...overrides }
}

describe('catálogo de conquistas', () => {
  it('tem dez conquistas por categoria, com IDs, imagens, nomes e vinhetas únicos', () => {
    const fields = ['id', 'icon', 'name', 'vignette'] as const
    expect(ACHIEVEMENTS).toHaveLength(100)
    for (const key of fields) expect(new Set(ACHIEVEMENTS.map(badge => badge[key])).size).toBe(100)
    for (const category of Object.keys(ACHIEVEMENT_CATEGORIES)) {
      expect(ACHIEVEMENTS.filter(badge => badge.category === category)).toHaveLength(10)
    }
    for (const badge of ACHIEVEMENTS) {
      expect(badge.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)+$/)
      expect(badge.icon).toBe(`assets/achievements/${badge.id}.png`)
      expect(Boolean(badge.hidden)).toBe(badge.tier === 'secreta')
    }
  })

  it('permite chegar às 100 conquistas e as registra uma vez só', () => {
    const sequences: AchEvent[] = [
      { type: 'shop', open: true },
      { type: 'buy', price: 25 }, { type: 'sale', price: 15, paid: 20, profit: -5, streak: 1 },
      { type: 'sale', price: 600, profit: 350, paid: 250, combo: 0.1, streak: 1, rarity: 'rare', window: true },
      { type: 'sale', price: 800, profit: 300, paid: 500, streak: 2, rarity: 'epic' },
      ...Array.from({ length: 15 }, (_, index): AchEvent => ({
        type: 'sale', price: 80, paid: 50, profit: 30, combo: 0.1, streak: index + 3, window: true,
      })),
      ...Array.from({ length: 10 }, (): AchEvent => ({ type: 'haggle', outcome: 'counter' })),
      { type: 'haggle', outcome: 'walked' }, { type: 'orderDelivered', price: 75 },
      { type: 'skillup', skill: 'haggle', level: 6, perks: [] },
      { type: 'skillup', skill: 'repair', level: 5, perks: [] },
      { type: 'skillup', skill: 'scavenge', level: 3, perks: [] },
      { type: 'rankup', rank: 1 }, { type: 'combo', size: 3 }, { type: 'upgradeBought', id: 'shelves' },
      { type: 'inspect', bad: true }, { type: 'fakeFound' }, { type: 'stolenFound' },
      ...Array.from({ length: 10 }, (): AchEvent => ({ type: 'scrap' })),
      { type: 'scavenged', outcome: 'junk' }, { type: 'scavenged', outcome: 'hurt' },
      { type: 'scavenged', outcome: 'found', rarity: 'rare' },
      ...[9, 10, 11].map((day): AchEvent => ({ type: 'dayEnd', day, profitToday: 300, sales: 5, stars: 3 })),
      { type: 'newDay', day: 122 }, { type: 'rentPaid', amount: 150, late: false },
      { type: 'moved', premises: 'shop' }, { type: 'moved', premises: 'gallery' },
      { type: 'goal' }, { type: 'chat', residentId: 'resident-1' }, { type: 'oddity' },
      { type: 'oddityResult', tone: 'good', lost: false }, { type: 'oddityResult', tone: 'bad', lost: true },
      { type: 'rush', phase: 'tarde', served: 3, lost: 0 }, { type: 'seized', count: 2, fine: 300 },
      { type: 'ending', win: true, id: 'buyout' },
      { type: 'ending', win: true, id: 'prosper' },
      { type: 'ending', win: false, id: 'survivor' }, { type: 'start' },
    ]
    const milestones = input({ type: 'load' }, {
      snapshot: { ...snapshot, day: 60, money: 2500, reputation: 70, graceUsed: true,
        upgrades: ['shelves', 'lens', 'bench', 'window', 'phone'],
        goalsDone: ['first-buy', 'first-sale', 'sales-10', 'inspector', 'repairer', 'scavenger', 'order-1'],
        stats: { ...snapshot.stats, sold: 50, inspections: 15, repairs: 12, scavenged: 15, ordersDone: 5 },
        stock: (['audio', 'video', 'music', 'home', 'office'] as const).map((category, index) => ({
          defId: `${category}-1`, paid: 50, repaired: index < 2, rarity: 'rare', category,
        })),
      },
      meta: { ...meta, runs: 4, wins: 3, totalSold: 1000, totalProfit: 6000,
        endingsSeen: ['buyout', 'prosper', 'survivor'],
        itemsOwned: Array.from({ length: 200 }, (_, i) => `item-${i}`),
        residentsMet: Array.from({ length: 50 }, (_, i) => `resident-${i}`),
        raritiesFound: { common: 100, uncommon: 70, rare: 25, epic: 4, legendary: 1 },
        odditiesSeen: ['goteira', 'radio', 'troca'],
      },
    })
    const campaign = [...sequences.map(event => input(event, { meta: { ...meta, runs: 4 } })), milestones]
    let progress = createAchProgress()
    const notices: string[] = []
    for (const event of campaign) {
      const result = checkAchievements(event, progress)
      progress = result.progress
      notices.push(...result.unlocked)
    }
    expect(ACHIEVEMENTS.map(badge => badge.id).filter(id => !notices.includes(id))).toEqual([])
    expect(notices).toHaveLength(100)
    progress = JSON.parse(JSON.stringify(progress))
    for (const event of campaign) {
      const result = checkAchievements(event, progress)
      expect(result.unlocked).toEqual([])
      progress = result.progress
    }
    expect(progress.unlocked).toHaveLength(100)
  })

  it('não revela autenticidade ou procedência por compra, venda ou estatísticas ocultas', () => {
    let progress = createAchProgress()
    const extra = { ...snapshot, stats: { ...snapshot.stats, fakesSold: 1, stolenSold: 1 } }
    const unit = { defId: 'audio-1', paid: 35, repaired: false, rarity: 'common', category: 'audio', hasDefect: true, isFake: true, stolen: true } as const
    for (const event of [
      { type: 'buy', price: 35 },
      { type: 'sale', price: 45, profit: 10, streak: 1 },
      { type: 'inspect', bad: true },
    ] satisfies AchEvent[]) {
      progress = checkAchievements(input(event, { snapshot: { ...extra, stock: [unit] } }), progress).progress
    }
    expect(progress.unlocked).not.toContain('oficina-etiqueta')
    expect(progress.unlocked).not.toContain('oficina-plaqueta')
    expect(checkAchievements(input({ type: 'fakeFound' }), progress).unlocked).toEqual(['oficina-etiqueta'])
    expect(checkAchievements(input({ type: 'stolenFound' }), progress).unlocked).toEqual(['oficina-plaqueta'])
  })

  it('não conta o mesmo fechamento duas vezes nem emenda sequências entre dias ou partidas', () => {
    const day = (d: number, stars = 3): AchInput => input({ type: 'dayEnd', day: d, stars, profitToday: 30, sales: 3 })
    const steps = [day(1), day(1), day(2, 2), day(3), day(5), input({ type: 'start' }), day(1), day(2)]
    let progress = createAchProgress()
    for (const event of steps) progress = checkAchievements(event, progress).progress
    expect(progress.unlocked).not.toContain('calendario-tres-dias')
    const next = checkAchievements(day(3), progress)
    expect(next.unlocked).toEqual(['calendario-tres-dias'])
    expect(checkAchievements(day(3), next.progress).progress).toBe(next.progress)
  })
})
