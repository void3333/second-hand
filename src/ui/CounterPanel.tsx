import { useState } from 'react'
import type { Negotiation, SellerOffer } from '../sim'
import { INSULT_RATIO, MAX_ROUNDS, moodFuzzFor, sellerMood } from '../sim'
import { useGameStore } from '../store/gameStore'
import { SELLER_LABEL } from '../store/texts'
import { CATEGORY_LABEL, RARITY_LABEL, assetUrl, dealOf, formatMoney, itemImageUrl } from './format'
import { Picture } from './Picture'
import { PriceDial } from './PriceDial'

const SELLER_LINES = {
  insulted: 'Tá de brincadeira?!',
  cold: 'Muito baixo... assim não rola.',
  warm: 'Hmm... você está chegando perto.',
  hot: 'Parece que ele topa esse valor.',
} as const

/** Haggling controls: a slider with presets and the seller's face reacting to the offer. */
function Haggle({ seller, negotiation }: { readonly seller: SellerOffer; readonly negotiation: Negotiation }) {
  const counter = useGameStore((s) => s.counter)
  const floor = Math.max(1, Math.ceil(negotiation.ask * 0.4))
  const start = Math.max(floor, Math.round(negotiation.ask * 0.8))
  const [price, setPrice] = useState(start)
  const mood = sellerMood(negotiation, price, moodFuzzFor(useGameStore.getState().game))
  const face = mood === 'hot' ? 'happy' : mood === 'warm' ? 'neutral' : 'angry'
  const pct = (p: number) => Math.round(negotiation.ask * p)
  const faceEl = (
    <Picture
      key={mood}
      className="portrait portrait--small haggle__face"
      src={assetUrl('characters', `seller-${seller.seller}-a-${face}`)}
      alt={SELLER_LABEL[seller.seller]}
      category="vendedor"
    />
  )

  return (
    <div className={`haggle haggle--${mood}`}>
      <PriceDial
        lead={faceEl}
        label="Sua proposta em reais"
        value={price}
        min={floor}
        max={Math.max(floor + 1, negotiation.ask)}
        onChange={setPrice}
        dangerBelow={Math.ceil(negotiation.ask * INSULT_RATIO)}
        mood={mood}
        lines={SELLER_LINES}
        presets={[
          { label: '−10%', value: pct(0.9) },
          { label: '−20%', value: pct(0.8) },
          { label: '−30%', value: pct(0.7) },
          { label: '−40%', value: pct(0.6) },
        ]}
      />
      <button type="button" className="btn btn--primary haggle__go" onClick={() => counter(price)}>
        Negociar por {formatMoney(price)}
      </button>
    </div>
  )
}

export function CounterPanel() {
  const seller = useGameStore((s) => s.sellers[0])
  const waiting = useGameStore((s) => Math.max(0, s.sellers.length - 1))
  const negotiation = useGameStore((s) => s.negotiation)
  const accept = useGameStore((s) => s.acceptOffer)
  const decline = useGameStore((s) => s.declineOffer)

  return (
    <section className="window counter" aria-label="Balcão">
      <div className="titlebar">
        Balcão {waiting > 0 ? `· ${waiting} esperando na fila` : '· sem fila'}
      </div>
      {seller && negotiation ? (
        <div className="counter__body">
          <div className="counter__item">
            <Picture className="sprite--medium" src={itemImageUrl(seller.def.image)} alt={seller.def.name} category={seller.def.category} />
            <div className="counter__info">
              <p className={`counter__seller seller--${seller.seller}`}>{SELLER_LABEL[seller.seller]}</p>
              <p className="counter__name">{seller.def.name}</p>
              <p className="chips">
                <span className="chip">{CATEGORY_LABEL[seller.def.category]}</span>
                <span className={`chip rarity--${seller.def.rarity}`}>{RARITY_LABEL[seller.def.rarity]}</span>
              </p>
            </div>
          </div>
          {seller.clue && <p className="clue">Você nota: {seller.clue}</p>}
          <p className="counter__price">
            Pede {formatMoney(negotiation.ask)}{' '}
            <span className={`deal tone-bg--${dealOf(negotiation.ask, seller.def.basePrice).tone}`}>
              {dealOf(negotiation.ask, seller.def.basePrice).text}
            </span>
          </p>
          <p className="small">
            Tabela {formatMoney(seller.def.basePrice)} ·{' '}
            <span className={seller.def.basePrice - negotiation.ask > 0 ? 'tone--good' : 'tone--danger'}>
              margem {seller.def.basePrice - negotiation.ask >= 0 ? '+' : '−'}
              {formatMoney(Math.abs(seller.def.basePrice - negotiation.ask))}
            </span>{' '}
            · <span title="Rodadas de negociação que ele aguenta">paciência {'●'.repeat(Math.max(0, MAX_ROUNDS - 1 - negotiation.round))}{'○'.repeat(Math.min(MAX_ROUNDS - 1, negotiation.round))}</span>
          </p>
          <Haggle key={`${seller.def.id}-${negotiation.ask}-${negotiation.round}`} seller={seller} negotiation={negotiation} />
          <div className="button-row">
            <button type="button" className="btn btn--good" onClick={accept}>
              Aceitar {formatMoney(negotiation.ask)}
            </button>
            <button type="button" className="btn" onClick={decline}>
              Recusar
            </button>
          </div>
        </div>
      ) : (
        <p className="empty-note">Ninguém no balcão. Os próximos vendedores chegam amanhã de manhã.</p>
      )}
    </section>
  )
}
