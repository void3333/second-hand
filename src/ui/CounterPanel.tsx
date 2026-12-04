import { useState } from 'react'
import { MAX_ROUNDS } from '../sim'
import { useGameStore } from '../store/gameStore'
import { SELLER_LABEL } from '../store/texts'
import { CATEGORY_LABEL, RARITY_LABEL, assetUrl, dealOf, formatMoney, itemImageUrl } from './format'
import { Picture } from './Picture'

export function CounterPanel() {
  const seller = useGameStore((s) => s.sellers[0])
  const waiting = useGameStore((s) => Math.max(0, s.sellers.length - 1))
  const negotiation = useGameStore((s) => s.negotiation)
  const accept = useGameStore((s) => s.acceptOffer)
  const decline = useGameStore((s) => s.declineOffer)
  const counter = useGameStore((s) => s.counter)
  const [text, setText] = useState('')
  const proposal = Number(text.replace(',', '.'))
  const canCounter = Number.isFinite(proposal) && proposal > 0

  return (
    <section className="window counter" aria-label="Balcão">
      <div className="titlebar">
        Balcão {waiting > 0 ? `· ${waiting} esperando na fila` : '· sem fila'}
      </div>
      {seller && negotiation ? (
        <div className="counter__body">
          <div className="counter__who">
            <Picture
              className="portrait"
              src={assetUrl('characters', `seller-${seller.seller}-a-neutral`)}
              alt={SELLER_LABEL[seller.seller]}
              category="vendedor"
            />
            <p className={`counter__seller seller--${seller.seller}`}>{SELLER_LABEL[seller.seller]}</p>
          </div>
          <Picture className="sprite--large" src={itemImageUrl(seller.def.image)} alt={seller.def.name} category={seller.def.category} />
          <p className="counter__name">{seller.def.name}</p>
          <p className="chips">
            <span className="chip">{CATEGORY_LABEL[seller.def.category]}</span>
            <span className={`chip rarity--${seller.def.rarity}`}>{RARITY_LABEL[seller.def.rarity]}</span>
            <span className="chip chip--dim">tabela {formatMoney(seller.def.basePrice)}</span>
          </p>
          {seller.clue && <p className="clue">Você nota: {seller.clue}</p>}
          <p className="counter__text">Pede por</p>
          <p className="counter__price">
            {formatMoney(negotiation.ask)}{' '}
            <span className={`deal tone-bg--${dealOf(negotiation.ask, seller.def.basePrice).tone}`}>
              {dealOf(negotiation.ask, seller.def.basePrice).text}
            </span>
          </p>
          <p className="small">
            Revenda estimada: {formatMoney(seller.def.basePrice)} ·{' '}
            <span className={seller.def.basePrice - negotiation.ask > 0 ? 'tone--good' : 'tone--danger'}>
              margem {seller.def.basePrice - negotiation.ask >= 0 ? '+' : '−'}
              {formatMoney(Math.abs(seller.def.basePrice - negotiation.ask))}
            </span>
          </p>
          <p className="patience" title="Rodadas de negociação que ele aguenta">
            Paciência: {'●'.repeat(Math.max(0, MAX_ROUNDS - 1 - negotiation.round))}
            {'○'.repeat(Math.min(MAX_ROUNDS - 1, negotiation.round))}
          </p>
          <div className="button-row">
            <button type="button" className="btn btn--good" onClick={accept}>
              Aceitar
            </button>
            <button type="button" className="btn" onClick={decline}>
              Recusar
            </button>
          </div>
          <form
            className="button-row"
            onSubmit={(e) => {
              e.preventDefault()
              if (!canCounter) return
              counter(proposal)
              setText('')
            }}
          >
            <input
              className="input"
              inputMode="decimal"
              aria-label="Sua contraproposta em reais"
              placeholder="Sua proposta"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="btn" disabled={!canCounter}>
              Negociar
            </button>
          </form>
        </div>
      ) : (
        <p className="empty-note">Ninguém no balcão. Os próximos vendedores chegam amanhã de manhã.</p>
      )}
    </section>
  )
}
