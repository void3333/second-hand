import { LAST_DAY, PREMISES, runEffect, weatherOf } from '../sim'
import { NIGHT_MINUTE, useAmbient } from '../store/ambient'
import { DayLight, Rain, RoomLight } from './Ambient'
import { useClock } from './useClock'
import { useGameStore } from '../store/gameStore'
import { assetUrl } from './format'
import { CounterPanel } from './CounterPanel'
import { DaySummaryModal } from './DaySummaryModal'
import { Hud } from './Hud'
import { ShopWindow } from './ShopWindow'
import { NewsModal, ShopModal } from './Modals'
import { NightScreen } from './Night'
import { SidePanel } from './SidePanel'
import { StockPanel } from './StockPanel'
import { BuildStamp } from './BuildStamp'
import { useCallback, useEffect, useState } from 'react'
import { BootScreens } from './Boot'
import { SaleBurst } from './SaleBurst'
import { BuyFly } from './BuyFly'
import { LiveNumbers } from './LiveNumbers'
import { DayTransition } from './DayTransition'
import { shouldBoot } from './bootGate'
import { watchFps } from '../store/perf'
import { useSettings } from '../store/settings'
import { DayBanner } from './DayBanner'
import { PhaseBanner } from './PhaseBanner'
import { PausedTag } from './TimeControls'
import { OddityCard } from './OddityCard'
import { TensionBanner } from './TensionBanner'
import { ShopTalk } from './ShopTalk'
import { MomentFx } from './Moments'
import { MailButton, MailModal } from './Mailbox'
import { AchievementToast, AchievementsButton, AchievementsMural } from './Achievements'
import '../store/achievements'
import { FxLayer } from './FxLayer'
import { RankToast } from './RankToast'
import { SaveIndicator } from './SaveIndicator'
import { SkillToast } from './SkillToast'
import { Intro } from './Intro'
import { SceneBackdrop } from './SceneBackdrop'
import { NovelDialog } from './NovelDialog'
import { OptionsModal } from './OptionsModal'
import { EndingScreen, TitleScreen } from './Screens'
import { Tutorial, TutorialButton } from './Tutorial'
import { useUiScale } from './uiScale'
import './game.css'
import './cards.css'
import './phases.css'
import './rush.css'
import './oddity.css'
import './achievements.css'
import './stock.css'
import './mail.css'
import './night.css'
import './tension.css'
import './moments.css'
import './tutorial.css'

function LogPanel() {
  const log = useGameStore((s) => s.log)
  return (
    <section className="window log" aria-label="Mensagens" aria-live="polite">
      <div className="titlebar">Mensagens</div>
      <ul className="log__list">
        {log.slice(0, 3).map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ul>
    </section>
  )
}

function Playing() {
  const premises = useGameStore((s) => s.game.premises)
  const nightDone = useGameStore((s) => s.nightDone)
  const nightStory = useGameStore((s) => s.nightStory)
  const modal = useGameStore((s) => s.modal)
  const setModal = useGameStore((s) => s.setModal)
  const nextDay = useGameStore((s) => s.nextDay)
  const toTitle = useGameStore((s) => s.toTitle)
  const saveNow = useGameStore((s) => s.saveNow)
  const day = useGameStore((s) => s.game.day)
  const isNight = useAmbient((s) => s.minutes >= NIGHT_MINUTE)
  const scene = assetUrl('scenes', `${premises}-${isNight ? 'night' : 'day'}`)
  const rainPts = useGameStore((s) => runEffect(s.game, 'rainChancePts'))
  const raining = weatherOf(day, rainPts) === 'rain'
  useClock()

  return (
    <main className="game" data-place={PREMISES[premises].id}>
      <SceneBackdrop fixed soft src={scene} day={Math.min(1, (day - 1) / (LAST_DAY - 1))}>
        <DayLight />
        {raining && <div className="daylight daylight--rain" />}
      </SceneBackdrop>
      {raining && <Rain />}
      <RoomLight rain={raining} />
      <Hud />
      <ShopWindow />
      <div className="stage">
        <CounterPanel />
        <StockPanel />
        <SidePanel />
      </div>
      <div className="bottom">
        <LogPanel />
        <div className="actions">
          <button type="button" className="btn" onClick={() => setModal('shop')}>
            Loja
          </button>
          <button type="button" className={`btn${nightDone && nightStory ? '' : ' night-btn'}`} onClick={() => setModal('night')}>
            {nightDone && nightStory ? '🌙 Noite vivida' : '🌙 Madrugada'}
          </button>
          <button type="button" className="btn btn--primary btn--big" onClick={nextDay}>
            Próximo dia
          </button>
          <div className="actions__row">
            <button type="button" className="btn btn--small" onClick={saveNow}>
              Salvar
            </button>
            <button type="button" className="btn btn--small" onClick={toTitle}>
              Menu
            </button>
            <button type="button" className="btn btn--small" onClick={() => useSettings.getState().setOpen(true)}>
              Opções
            </button>
            <AchievementsButton />
            <MailButton />
            <TutorialButton />
          </div>
        </div>
      </div>
      {modal === 'summary' && <DaySummaryModal />}
      {modal === 'news' && <NewsModal />}
      {modal === 'shop' && <ShopModal />}
      {modal === 'night' && <NightScreen />}
      <Tutorial />
    </main>
  )
}

export function GameScreen() {
  const screen = useGameStore((s) => s.screen)
  const downgrade = useSettings((s) => s.downgrade)
  useEffect(() => watchFps(downgrade), [downgrade])
  const view = useUiScale()
  const [boot, setBoot] = useState(shouldBoot)
  const endBoot = useCallback(() => setBoot(false), [])
  return (
    <>
      <div className="viewport" style={{ width: view.w, height: view.h, transform: view.z === 1 ? undefined : `scale(${view.z})`, ['--ui-z' as string]: view.z }}>
      {boot ? <BootScreens onDone={endBoot} /> : screen === 'title' ? <TitleScreen /> : screen === 'intro' ? <Intro /> : screen === 'ended' ? <EndingScreen /> : <Playing />}
      {screen === 'title' && !boot && <BuildStamp />}
      <OptionsModal />
      <SaveIndicator />
      <DayBanner />
      <PhaseBanner />
      <PausedTag />
      <OddityCard />
      <TensionBanner />
      <ShopTalk />
      <MomentFx />
      <AchievementsMural />
      <MailModal />
      <AchievementToast />
      <NovelDialog />
      <RankToast />
      <SkillToast />
      <SaleBurst />
      <BuyFly />
      <LiveNumbers />
      <DayTransition />
      </div>
      <FxLayer />
    </>
  )
}
