import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '../store/gameStore'
import { GameScreen } from './GameScreen'
import { NewsModal, NightModal, ShopModal } from './Modals'

;(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
}

/** zustand renders the INITIAL state on the server; mirror the live state into it for the test. */
function sync(): void {
  Object.assign(useGameStore.getInitialState(), useGameStore.getState())
}

const html = () => {
  sync()
  return renderToString(<GameScreen />).replaceAll('<!-- -->', '')
}

const htmlOf = (node: React.ReactElement) => {
  sync()
  return renderToString(node).replaceAll('<!-- -->', '')
}

beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(1000) // fixed seed: no flaky runs
  useGameStore.getState().newGame()
})

describe('screens render without crashing', () => {
  it('title screen', () => {
    useGameStore.setState({ screen: 'title' })
    const out = html()
    expect(out).toContain('Second Hand')
    expect(out).toContain('Novo jogo')
  })

  it('playing screen shows the counter, stock, side panel and the tutorial', () => {
    const out = html()
    expect(out).toContain('Balcão')
    expect(out).toContain('Estoque (0/6)')
    expect(out).toContain('Clientes (0)')
    expect(out).toContain('Tio Zé')
    expect(out).toContain('Próximo dia')
  })

  it('shows stock cards, buyers and findings after some play', () => {
    const s = useGameStore.getState()
    s.acceptOffer()
    s.acceptOffer()
    s.inspect(useGameStore.getState().game.stock[0]?.uid ?? '')
    s.nextDay()
    s.setModal(null)
    const out = html()
    expect(out).toContain('Estoque (2/6)')
    expect(out).toMatch(/Inspecionar|sem sinais|suspeito/)
  })

  it('modals render', () => {
    useGameStore.getState().nextDay()
    expect(htmlOf(<NewsModal />)).toContain('Jornal da manhã')
    expect(htmlOf(<ShopModal />)).toContain('Melhorias')
    expect(htmlOf(<NightModal />)).toContain('Ferro-velho')
  })

  it('ending screen renders for every ending', () => {
    for (const ending of ['buyout', 'prosper', 'survivor', 'evicted', 'arrested', 'shutdown'] as const) {
      useGameStore.setState({ screen: 'ended', ending })
      expect(html()).toContain('Jogar de novo')
    }
  })

  it('goals tab data is reachable', () => {
    expect(html()).toContain('Metas')
  })
})
