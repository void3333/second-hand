import { AchievementsButton } from './Achievements'
import { ENDINGS, LAST_DAY, dateOf } from '../sim'
import { itemById } from '../store/catalog'
import { useGameStore } from '../store/gameStore'
import { assetUrl, formatMoney } from './format'
import { BUILD, PRODUCT_ID, VERSION } from './buildInfo'
import { useSettings } from '../store/settings'
import { Picture } from './Picture'
import { SceneBackdrop } from './SceneBackdrop'
import { InstallButton } from './AppModeOptions'

export function TitleScreen() {
  const hasSave = useGameStore((s) => s.hasSave)
  const beginIntro = useGameStore((s) => s.beginIntro)
  const continueGame = useGameStore((s) => s.continueGame)
  return (
    <main className="title">
      <SceneBackdrop soft src={assetUrl('scenes', 'title-key-art')} />
      <div className="title__shade" />
      <div className="title__content">
        <p className="title__kicker">Garagem do Tio Zé · 1999</p>
        <h1 className="title__logo" aria-label="Second Hand">
          <span>SECOND</span>
          <span>HAND</span>
        </h1>
        <p className="title__tag">Compre barato. Confira bem. Venda caro. Pague o aluguel.</p>
        <nav className="title__menu" aria-label="Menu">
          {hasSave && (
            <button type="button" className="btn btn--primary btn--big" onClick={continueGame}>
              Continuar
            </button>
          )}
          <button
            type="button"
            className={hasSave ? 'btn btn--big' : 'btn btn--primary btn--big'}
            onClick={() => {
              if (!hasSave || window.confirm('Começar um jogo novo apaga o progresso salvo. Continuar?')) beginIntro()
            }}
          >
            Novo jogo
          </button>
          <button type="button" className="btn" onClick={() => useSettings.getState().setOpen(true)}>
            Opções
          </button>
          <InstallButton className="btn" />
          <AchievementsButton className="btn" />
        </nav>
        <p className="title__dates">1º de setembro a 31 de dezembro de 1999</p>
      </div>
      <p className="title__legal">
        {PRODUCT_ID} · versão {VERSION} (build {BUILD}) · Pré-lançamento: conteúdo, valores e arte podem mudar.
        Obra de ficção; marcas, produtos e pessoas são inventados.
      </p>
    </main>
  )
}

export function EndingScreen() {
  const endingId = useGameStore((s) => s.ending)
  const game = useGameStore((s) => s.game)
  const newGame = useGameStore((s) => s.newGame)
  const toTitle = useGameStore((s) => s.toTitle)
  if (!endingId) return null
  const ending = ENDINGS[endingId]
  const stockValue = game.stock.reduce((sum, u) => sum + (itemById(u.defId)?.basePrice ?? 0), 0)

  return (
    <main className="ending" style={{ backgroundImage: `url(${assetUrl('scenes', `end-${endingId}`)})` }}>
      <div className={`ending__box window${ending.win ? ' ending__box--win' : ''}`}>
        <div className="titlebar">{ending.win ? 'Final' : 'Fim de jogo'}</div>
        <div className="ending__body">
          <h1>{ending.title}</h1>
          <p>{ending.text}</p>
          <ul className="ending__stats">
            <li>Data: {dateOf(Math.min(game.day, LAST_DAY))} (dia {Math.min(game.day, LAST_DAY)})</li>
            <li>Dinheiro: {formatMoney(game.money)} · estoque a preço de tabela: {formatMoney(stockValue)}</li>
            <li>
              Vendas: {game.stats.sold} · lucro: {formatMoney(game.stats.profit)} · reputação: {game.reputation}
            </li>
            <li>
              Roubados vendidos: {game.stats.stolenSold} · falsos vendidos: {game.stats.fakesSold} · metas: {game.goalsDone.length}
            </li>
          </ul>
          <div className="button-row">
            <button type="button" className="btn btn--primary btn--big" onClick={newGame}>
              Jogar de novo
            </button>
            <button type="button" className="btn btn--big" onClick={toTitle}>
              Menu
            </button>
          </div>
          <Picture className="hidden-art" src={assetUrl('scenes', `end-${endingId}`)} alt="" />
        </div>
      </div>
    </main>
  )
}
