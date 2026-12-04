import { PREMISES } from '../sim'
import { useGameStore } from '../store/gameStore'
import { assetUrl } from './format'
import { CounterPanel } from './CounterPanel'
import { Hud } from './Hud'
import { NewsModal, NightModal, ShopModal } from './Modals'
import { SidePanel } from './SidePanel'
import { StockPanel } from './StockPanel'
import { BuildStamp } from './BuildStamp'
import { Intro } from './Intro'
import { EndingScreen, TitleScreen } from './Screens'
import { Tutorial } from './Tutorial'
import './game.css'

function LogPanel() {
  const log = useGameStore((s) => s.log)
  return (
    <section className="window log" aria-label="Mensagens" aria-live="polite">
      <div className="titlebar">Mensagens</div>
      <ul className="log__list">
        {log.slice(0, 5).map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ul>
    </section>
  )
}

function Playing() {
  const premises = useGameStore((s) => s.game.premises)
  const nightDone = useGameStore((s) => s.nightDone)
  const modal = useGameStore((s) => s.modal)
  const setModal = useGameStore((s) => s.setModal)
  const nextDay = useGameStore((s) => s.nextDay)
  const toTitle = useGameStore((s) => s.toTitle)
  const scene = assetUrl('scenes', `${premises}-day`)

  return (
    <main className="game" style={{ backgroundImage: `url(${scene})` }} data-place={PREMISES[premises].id}>
      <Hud />
      <div className="stage">
        <CounterPanel />
        <StockPanel />
        <SidePanel />
      </div>
      <div className="bottom">
        <LogPanel />
        <Tutorial />
        <div className="actions">
          <button type="button" className="btn" onClick={() => setModal('shop')}>
            Loja
          </button>
          <button type="button" className="btn" onClick={() => setModal('night')} disabled={nightDone}>
            {nightDone ? 'Garimpo feito' : 'Garimpar à noite'}
          </button>
          <button type="button" className="btn btn--primary btn--big" onClick={nextDay}>
            Próximo dia
          </button>
          <button type="button" className="btn btn--small" onClick={toTitle}>
            Menu
          </button>
        </div>
      </div>
      {modal === 'news' && <NewsModal />}
      {modal === 'shop' && <ShopModal />}
      {modal === 'night' && <NightModal />}
    </main>
  )
}

export function GameScreen() {
  const screen = useGameStore((s) => s.screen)
  return (
    <>
      {screen === 'title' ? <TitleScreen /> : screen === 'intro' ? <Intro /> : screen === 'ended' ? <EndingScreen /> : <Playing />}
      <BuildStamp />
    </>
  )
}
