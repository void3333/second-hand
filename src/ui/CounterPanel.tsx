import { useEffect, useState } from 'react'
import { play } from '../audio/engine'
import type { Negotiation, SellerOffer } from '../sim'
import type { Mood } from '../sim'
import { INSULT_RATIO, MAX_ROUNDS, hasPerk, maxRoundsFor, moodFuzzFor, sellerMood } from '../sim'
import { useGameStore } from '../store/gameStore'
import { SELLER_LABEL } from '../store/texts'
import { CATEGORY_LABEL, assetUrl, dealOf, formatMoney } from './format'
import { DealTicket } from './DealTicket'
import { ItemArt, ItemMeta, RarityTag } from './ItemArt'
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
  const game = useGameStore.getState().game
  const mood = sellerMood(negotiation, price, moodFuzzFor(game))
  const reveal = hasPerk(game, 'haggle-read')
  const tries = (negotiation.tries ?? []) as readonly { price: number; mood: Mood }[]
  const lastMood = tries[tries.length - 1]?.mood
  // The face follows the live reading with the perk, otherwise the reaction to the last offer.
  const shownMood = reveal ? mood : lastMood
  const face = shownMood === 'hot' ? 'happy' : shownMood === 'warm' || shownMood === undefined ? 'neutral' : 'angry'
  const faceEl = (
    <Picture
      key={shownMood ?? 'idle'}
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
        reveal={reveal}
        lastMood={lastMood}
        marks={tries.map((t) => ({ value: t.price, mood: t.mood }))}
        minLabel={`${formatMoney(floor)} (mínimo)`}
        maxLabel={`${formatMoney(negotiation.ask)} (pedido dele)`}
      />
      <DealTicket mode="buy" cost={price} worth={seller.def.basePrice} gets={seller.def.basePrice} />
      <button type="button" className="btn btn--primary haggle__go" onClick={() => counter(price)}>
        Fazer oferta · {formatMoney(price)}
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

  const rarity = seller?.def.rarity
  const uid = seller?.def.id
  // Reveal sound grows with rarity (higher and brighter).
  useEffect(() => {
    if (rarity === 'rare') play('goal')
    else if (rarity === 'epic') play('goal', 4)
    else if (rarity === 'legendary') play('rankup')
  }, [uid, rarity])

  return (
    <section className={`window counter counter--${rarity ?? 'none'}`} aria-label="Balcão">
      <div className="titlebar">
        Balcão {waiting > 0 ? `· ${waiting} esperando na fila` : '· sem fila'}
      </div>
      {seller && negotiation ? (
        <div className="counter__body">
          <div className="counter__item">
            <ItemArt className="sprite--medium" def={seller.def} />
            <div className="counter__info">
              <p className={`counter__seller seller--${seller.seller}`}>{SELLER_LABEL[seller.seller]}</p>
              <p className="counter__name">{seller.def.name}</p>
              <p className="chips">
                <span className="chip">{CATEGORY_LABEL[seller.def.category]}</span>
                <RarityTag rarity={seller.def.rarity} />
              </p>
              <ItemMeta def={seller.def} />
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
            · <span title="Quantas ofertas ele ainda aguenta antes de ir embora">paciência {'●'.repeat(Math.max(0, maxRoundsFor(useGameStore.getState().game, MAX_ROUNDS) - 1 - negotiation.round))}{'○'.repeat(Math.min(maxRoundsFor(useGameStore.getState().game, MAX_ROUNDS) - 1, negotiation.round))}</span>
          </p>
          <Haggle key={`${seller.def.id}-${negotiation.ask}-${negotiation.round}`} seller={seller} negotiation={negotiation} />
          <div className="button-row">
            <button type="button" className="btn btn--good" onClick={accept}>
              Fechar no preço dele · {formatMoney(negotiation.ask)}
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
