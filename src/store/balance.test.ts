// Balance harness: bots with different skill play whole runs through the real store.
// BALANCE=1 runs the baseline. BALANCE=procgen samples 20 runs per bot after integration.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { runModifiers } from '../procgen'
import { PREMISES, PREMISES_ORDER, UPGRADES, canBuyout, hasUpgrade, netWorth } from '../sim'
import { ITEMS, itemById } from './catalog'
import { useGameStore } from './gameStore'

const memory = new Map<string, string>()
;(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
}

const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env
const store = () => useGameStore.getState()
const base = (defId: string) => itemById(defId)?.basePrice ?? 50

interface Skill {
  name: string
  haggle: number // fraction of the ask offered first (1 = pays asking price)
  inspect: boolean
  refuseClues: boolean // skips sellers that show a clue
  sellStolen: boolean
  buyStolen: boolean
  upgrades: readonly string[]
  expandBuffer: number // weeks of rent kept after moving (0 = never moves)
}

const SKILLS: Skill[] = [
  { name: 'novato (aceita tudo)', haggle: 1, inspect: false, refuseClues: false, sellStolen: true, buyStolen: true, upgrades: [], expandBuffer: 0 },
  { name: 'cuidadoso (só poupa)', haggle: 0.7, inspect: true, refuseClues: true, sellStolen: false, buyStolen: false, upgrades: ['window', 'phone'], expandBuffer: 0 },
  { name: 'esperto (cresce)', haggle: 0.6, inspect: true, refuseClues: true, sellStolen: false, buyStolen: false, upgrades: ['phone', 'window', 'shelves', 'lens'], expandBuffer: 6 },
  { name: 'arriscado (compra roubado)', haggle: 0.6, inspect: true, refuseClues: false, sellStolen: true, buyStolen: true, upgrades: ['window', 'phone', 'alarm', 'safe'], expandBuffer: 5 },
]

function playDay(skill: Skill): void {
  if (store().modal) store().setModal(null)
  // 1) Buy from the queue.
  for (let guard = 0; guard < 12 && store().negotiation && store().sellers[0]; guard++) {
    const offer = store().sellers[0]
    const neg = store().negotiation
    if (!offer || !neg) break
    const g = store().game
    const worth = offer.def.basePrice
    const bad =
      (skill.refuseClues && offer.clue !== null) ||
      (!skill.buyStolen && offer.stolen && skill.haggle < 1) ||
      neg.ask > worth * 0.95 / (skill.haggle < 1 ? 1 : 0.6) // too pricey even after haggling
    // Smart bots keep a cash reserve for the next rent.
    const reserve = skill.haggle < 1 ? 80 : 0
    if (bad || g.money - neg.ask < reserve || g.stock.length >= g.capacity) {
      store().declineOffer()
      continue
    }
    if (skill.haggle < 1) {
      const before = store().sellers[0]
      store().counter(Math.max(1, Math.round(neg.ask * skill.haggle)))
      if (store().sellers[0] === before && store().negotiation) {
        const n2 = store().negotiation
        if (n2 && g.money >= n2.ask && n2.ask <= worth * 0.8) store().acceptOffer()
        else store().declineOffer()
      }
    } else {
      store().acceptOffer()
    }
  }
  // 2) Inspect and repair.
  if (skill.inspect) {
    for (const unit of store().game.stock) {
      if (!store().findings[unit.uid]) store().inspect(unit.uid)
    }
    for (const unit of store().game.stock) {
      if (store().findings[unit.uid] === 'defect' && unit.repairDaysLeft === 0 && !unit.repaired && store().game.money > 200) store().repair(unit.uid)
    }
  }
  // Fakes and stolen goods found by the inspection go to the scrapyard.
  if (skill.inspect) {
    for (const unit of [...store().game.stock]) {
      const f = store().findings[unit.uid]
      if (f === 'fake' || (f === 'stolen' && !skill.sellStolen)) store().scrap(unit.uid)
    }
  }
  // 3) Sell.
  for (const buyer of [...store().buyers]) {
    const unit = store().game.stock.find((u) => u.uid === buyer.stockUid)
    if (!unit) continue
    const finding = store().findings[unit.uid]
    if (finding === 'fake' || (!skill.sellStolen && finding === 'stolen')) continue
    const list = base(unit.defId) * (finding === 'defect' ? 0.65 : 1)
    store().askBuyer(buyer.id, Math.round(Math.max(list * 1.1, unit.paid * 1.3)))
    const bid = store().bids[buyer.id]
    if (bid !== undefined) {
      if (bid >= unit.paid * 1.08) store().acceptBid(buyer.id)
      else store().refuseBid(buyer.id)
    }
  }
  // 4) Growth: premises and upgrades, always keeping money for the rent.
  const g = store().game
  if (skill.expandBuffer > 0) {
    const next = PREMISES_ORDER[PREMISES_ORDER.indexOf(g.premises) + 1]
    if (next && g.money >= PREMISES[next].cost + PREMISES[next].rent * skill.expandBuffer && g.reputation >= PREMISES[next].minReputation) {
      store().moveTo(next)
    }
  }
  if (skill.upgrades.length > 0) {
    for (const up of UPGRADES.filter((u) => skill.upgrades.includes(u.id))) {
      const s = store().game
      if (!hasUpgrade(s, up.id) && s.money >= up.cost + 250) store().buyUpgrade(up.id)
    }
  }
  if (canBuyout(store().game)) store().buyout()
  if (store().screen === 'playing') store().nextDay()
}

afterEach(() => vi.restoreAllMocks())

function startRun(seed: number): void {
  vi.spyOn(Date, 'now').mockReturnValue(seed)
  store().newGame()
  store().tutorialSkip()
}

function playRun(skill: Skill): string {
  let guard = 0
  while (store().screen === 'playing' && guard++ < 140) playDay(skill)
  return store().ending ?? 'none'
}

function won(ending: string): boolean {
  return ending === 'buyout' || ending === 'prosper'
}

function balanceFlag(wins: number, runs: number): string {
  return wins / runs > 0.9 ? 'acima de 90%' : wins / runs < 0.05 ? 'abaixo de 5%' : ''
}

function selectScenarios() {
  const candidates = Array.from({ length: 1000 }, (_, index) => {
    const seed = 1000 + index * 7919
    return { seed, modifiers: runModifiers(seed) }
  })
  const scenarios: typeof candidates = []
  const appearances = new Map<string, number>()
  // Select by modifier coverage before playing any run.
  const score = (scenario: (typeof candidates)[number]) => scenario.modifiers.reduce(
    (sum, { id }) => sum + 1 / 4 ** (appearances.get(id) ?? 0), 0,
  )
  for (let index = 0; index < 20; index++) {
    let best = 0
    for (let candidate = 1; candidate < candidates.length; candidate++) {
      if (score(candidates[candidate]) > score(candidates[best])) best = candidate
    }
    const [selected] = candidates.splice(best, 1)
    scenarios.push(selected)
    for (const { id } of selected.modifiers) appearances.set(id, (appearances.get(id) ?? 0) + 1)
  }
  return scenarios
}

function verifyActiveModifiers(expected: ReturnType<typeof runModifiers>): void {
  const game: ReturnType<typeof store>['game'] & {
    readonly runModifiers?: ReturnType<typeof runModifiers>
  } = store().game
  expect(
    game.runModifiers,
    'Integração pendente: o jogo precisa registrar em game.runModifiers os modificadores efetivamente aplicados à partida.',
  ).toEqual(expected)
}

describe('limites do relatório de balanceamento', () => {
  it('sinaliza apenas taxas acima de 90% ou abaixo de 5%', () => {
    expect(balanceFlag(19, 20)).toBe('acima de 90%')
    expect(balanceFlag(0, 20)).toBe('abaixo de 5%')
    expect(balanceFlag(18, 20)).toBe('')
    expect(balanceFlag(1, 20)).toBe('')
  })

  it('cobre os 30 modificadores em 20 sementes distintas', () => {
    const scenarios = selectScenarios()
    expect(new Set(scenarios.map(scenario => scenario.seed)).size).toBe(20)
    expect(new Set(scenarios.flatMap(scenario => scenario.modifiers.map(modifier => modifier.id))).size)
      .toBeGreaterThanOrEqual(30)
  })
})

describe.skipIf(!env.BALANCE || env.BALANCE === 'procgen')('balance', () => {
  it('reports endings and money by skill', () => {
    const RUNS = Number(env.RUNS ?? 40)
    const lines: string[] = []
    for (const skill of SKILLS) {
      const endings: Record<string, number> = {}
      let money = 0
      let days = 0
      let wins = 0
      let worth = 0
      let shop = 0
      let gallery = 0
      let profit = 0
      let sold = 0
      for (let run = 0; run < RUNS; run++) {
        startRun(1000 + run * 7919)
        const e = playRun(skill)
        endings[e] = (endings[e] ?? 0) + 1
        if (won(e)) wins++
        money += store().game.money
        profit += store().game.stats.profit
        sold += store().game.stats.sold
        worth += netWorth(store().game, (id) => itemById(id))
        if (store().game.premises !== 'garage') shop++
        if (store().game.premises === 'gallery') gallery++
        days += store().game.day
      }
      lines.push(
        `${skill.name.padEnd(28)} vitória ${String(Math.round((wins / RUNS) * 100)).padStart(3)}% | dia médio ${(days / RUNS).toFixed(0).padStart(3)} | patrimônio R$ ${Math.round(worth / RUNS)} | lucro R$ ${Math.round(profit / RUNS)} em ${Math.round(sold / RUNS)} vendas | lojinha ${Math.round((shop / RUNS) * 100)}% galeria ${Math.round((gallery / RUNS) * 100)}% | ${JSON.stringify(endings)}`,
      )
    }
    // eslint-disable-next-line no-console
    console.log(`\nITENS COM ARTE NO POOL: ${ITEMS.length}\n${lines.join('\n')}`)
  }, 600_000)
})

describe.skipIf(env.BALANCE !== 'procgen')('balanceamento dos modificadores', () => {
  it('relata vitórias em 20 sementes por perfil e sinaliza taxas extremas', () => {
    const scenarios = selectScenarios()
    const lines: string[] = []
    for (const skill of SKILLS) {
      const results = new Map<string, { runs: number; wins: number }>()
      let wins = 0
      for (const { seed, modifiers } of scenarios) {
        startRun(seed)
        verifyActiveModifiers(modifiers)
        const victory = Number(won(playRun(skill)))
        wins += victory
        for (const { id } of modifiers) {
          const row = results.get(id) ?? { runs: 0, wins: 0 }
          row.runs++
          row.wins += victory
          results.set(id, row)
        }
      }
      lines.push(`${skill.name}: ${wins}/${scenarios.length} vitórias`)
      for (const [id, row] of [...results].sort(([a], [b]) => a.localeCompare(b))) {
        const flag = balanceFlag(row.wins, row.runs)
        const percent = (100 * row.wins / row.runs).toFixed(1)
        lines.push(`  ${id}: ${row.wins}/${row.runs} (${percent}%)${flag ? ` · ${flag}` : ''}`)
      }
    }
    // Os efeitos aparecem juntos; as taxas são alertas para investigação, não efeitos isolados.
    // eslint-disable-next-line no-console
    console.log(`\nMODIFICADORES PRESENTES NAS PARTIDAS POR PERFIL\n${lines.join('\n')}`)
  }, 600_000)
})

describe.skipIf(!env.TRACE)('trace', () => {
  it('prints a run day by day', () => {
    const skill = SKILLS[Number(env.TRACE)] ?? SKILLS[1]
    vi.spyOn(Date, 'now').mockReturnValue(1000)
    store().newGame()
    store().tutorialSkip()
    let guard = 0
    while (store().screen === 'playing' && guard++ < 140) {
      const g0 = store().game
      playDay(skill)
      const g = store().game
      // eslint-disable-next-line no-console
      const mix: Record<string, number> = {}
      for (const u of g.stock) { const f = store().findings[u.uid] ?? 'sem inspeção'; const k = f + (u.hasDefect ? '/defeito' : '') + (u.isFake ? '/falso' : '') + (u.stolen ? '/roubado' : '') + (u.repairDaysLeft > 0 ? '/conserto' : ''); mix[k] = (mix[k] ?? 0) + 1 }
      console.log(`T ${JSON.stringify(mix)} dia ${g0.day}: caixa ${g0.money} -> ${g.money} | estoque ${g.stock.length}/${g.capacity} | compras ${g.stats.bought} vendas ${g.stats.sold} | ${g.premises} rep ${g.reputation} heat ${g.heat}`)
    }
    // eslint-disable-next-line no-console
    console.log('T fim:', store().ending)
  })
})
