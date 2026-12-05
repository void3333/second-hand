import { pendingLetters } from '../sim'
import {
  BUYOUT_COST,
  PREMISES,
  PREMISES_ORDER,
  SPOTS,
  UPGRADES,
  canBuyout,
} from '../sim'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose?: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className={wide ? "window modal modal--wide" : "window modal"}>
        <div className="titlebar">
          {title}
          {onClose && (
            <button type="button" className="titlebar__close" onClick={onClose} aria-label="Fechar">
              ×
            </button>
          )}
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  )
}

export function NewsModal() {
  const news = useGameStore((s) => s.news)
  const day = useGameStore((s) => s.game.day)
  const setModal = useGameStore((s) => s.setModal)
  const waiting = useGameStore((s) => pendingLetters(s.game))
  return (
    <Modal title={`Jornal da manhã · dia ${day}`}>
      <ul className="news">
        {news.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      <div className="button-row">
        {waiting > 0 ? (
          <button type="button" className="btn btn--primary" onClick={() => setModal('mail')}>
            📬 Ver o correio ({waiting})
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={() => setModal(null)}>
            Abrir a loja
          </button>
        )}
      </div>
    </Modal>
  )
}

export function ShopModal() {
  const game = useGameStore((s) => s.game)
  const buyUpgrade = useGameStore((s) => s.buyUpgrade)
  const moveTo = useGameStore((s) => s.moveTo)
  const buyout = useGameStore((s) => s.buyout)
  const setModal = useGameStore((s) => s.setModal)
  const currentIndex = PREMISES_ORDER.indexOf(game.premises)
  const next = PREMISES_ORDER[currentIndex + 1]
  const nextPlace = next ? PREMISES[next] : null

  return (
    <Modal wide title="Loja: lugar e melhorias" onClose={() => setModal(null)}>
      <h3>Lugar</h3>
      <p>
        Agora: <b>{PREMISES[game.premises].name}</b> (estoque {PREMISES[game.premises].capacity}, aluguel base {formatMoney(PREMISES[game.premises].rent)}/semana)
      </p>
      {nextPlace && next ? (
        <p>
          Próximo: <b>{nextPlace.name}</b> — {formatMoney(nextPlace.cost)}, reputação {nextPlace.minReputation}+, estoque {nextPlace.capacity}, aluguel {formatMoney(nextPlace.rent)}/semana, mais movimento.{' '}
          <button type="button" className="btn btn--small btn--primary" onClick={() => moveTo(next)}>
            Mudar
          </button>
        </p>
      ) : (
        <p>
          Você está no melhor ponto da cidade. Compre-o por <b>{formatMoney(BUYOUT_COST)}</b> e a loja é sua para sempre.{' '}
          <button type="button" className="btn btn--small btn--primary" disabled={!canBuyout(game)} onClick={buyout}>
            Comprar o ponto
          </button>
        </p>
      )}
      <h3>Melhorias</h3>
      <ul className="upgrades">
        {UPGRADES.map((u) => {
          const owned = game.upgrades.includes(u.id)
          const locked = PREMISES_ORDER.indexOf(game.premises) < PREMISES_ORDER.indexOf(u.premises)
          return (
            <li key={u.id} className={owned ? 'upgrade upgrade--owned' : 'upgrade'}>
              <div>
                <b>{u.name}</b> <span className="small">{u.description}</span>
                {locked && <span className="small"> (precisa de: {PREMISES[u.premises].name})</span>}
              </div>
              <button type="button" className="btn btn--small" disabled={owned || locked || game.money < u.cost} onClick={() => buyUpgrade(u.id)}>
                {owned ? 'Comprado' : formatMoney(u.cost)}
              </button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}

export function NightModal() {
  const nightDone = useGameStore((s) => s.nightDone)
  const stockFull = useGameStore((s) => s.game.stock.length >= s.game.capacity)
  const scavenge = useGameStore((s) => s.scavenge)
  const setModal = useGameStore((s) => s.setModal)
  return (
    <Modal title="Garimpo noturno" onClose={() => setModal(null)}>
      <p>Uma saída por noite. Você volta com um aparelho de graça, só sucata ou até machucado. O que você acha precisa ser inspecionado.</p>
      {stockFull && <p className="warn">O estoque está cheio.</p>}
      {nightDone && <p className="warn">Você já saiu esta noite.</p>}
      <ul className="upgrades">
        {SPOTS.map((spot) => (
          <li key={spot.id} className="upgrade">
            <div>
              <b>{spot.name}</b> <span className="small">{spot.description}</span>
            </div>
            <button
              type="button"
              className="btn btn--small"
              disabled={nightDone || stockFull}
              onClick={() => {
                scavenge(spot.id)
                setModal(null)
              }}
            >
              Ir
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
