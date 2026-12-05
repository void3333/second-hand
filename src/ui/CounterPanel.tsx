import { clockText, useAmbient } from '../store/ambient'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { STINGER, play } from '../audio'
import type { Negotiation, SellerOffer } from '../sim'
import type { Mood } from '../sim'
import { INSULT_RATIO, MAX_ROUNDS, hasPerk, maxRoundsFor, moodFuzzFor, sellerMood } from '../sim'
import { useGameStore } from '../store/gameStore'
import { TalkButton } from './TalkButton'
import { SELLER_LABEL } from '../store/texts'
import { CATEGORY_LABEL, dealOf, formatMoney } from './format'
import { DealTicket } from './DealTicket'
import { ItemArt, RarityTag } from './ItemArt'
import { PriceDial } from './PriceDial'
import { ResidentFace } from './ResidentFace'
import type { Resident } from '../store/residents'
import { offerKey, sellerResident, signatureLine, typePortrait } from '../store/residents'

const SELLER_LINES = {
  insulted: 'Tá de brincadeira?!',
  cold: 'Muito baixo... assim não rola.',
  warm: 'Hmm... você está chegando perto.',
  hot: 'Parece que ele topa esse valor.',
} as const

/** Haggling controls: a slider with presets and the seller's face reacting to the offer. */
function Haggle({ seller, negotiation, resident, patience }: { readonly seller: SellerOffer; readonly negotiation: Negotiation; readonly resident: Resident | null; readonly patience: ReactNode }) {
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
    <ResidentFace key={shownMood ?? 'idle'} resident={resident} face={face} typePortrait={typePortrait(`seller-${seller.seller}`, resident, face)} className="haggle__face" size="small" />
  )
  // The resident speaks in their own voice at the extremes.
  const lines = resident ? { ...SELLER_LINES, insulted: resident.voice.angry, hot: `${resident.voice.happy} Fechamos?` } : SELLER_LINES
  const idle = resident ? signatureLine(resident, seller.def.id) : undefined

  return (
    <div className={`haggle haggle--${mood}`}>
      <PriceDial
        lead={faceEl}
        heading={
          <p className="counter__who">
            {resident && <b>{resident.name}</b>}
            {patience}
          </p>
        }
        label="Sua proposta em reais"
        value={price}
        min={floor}
        max={Math.max(floor + 1, negotiation.ask)}
        onChange={setPrice}
        dangerBelow={Math.ceil(negotiation.ask * INSULT_RATIO)}
        mood={mood}
        lines={lines}
        idle={idle}
        reveal={reveal}
        lastMood={lastMood}
        marks={tries.map((t) => ({ value: t.price, mood: t.mood }))}
        minLabel={`${formatMoney(floor)} (mínimo)`}
        maxLabel={`${formatMoney(negotiation.ask)} (pedido dele)`}
      />
      <DealTicket compact mode="buy" cost={price} worth={seller.def.basePrice} gets={seller.def.basePrice} />
      <button type="button" className="btn btn--primary haggle__go" onClick={() => counter(price)}>
        Fazer oferta · {formatMoney(price)}
      </button>
    </div>
  )
}

type CounterTab = 'deal' | 'seller'

/** The person at the counter: face, who they are, what they say, and what you notice. */
function SellerTab({ seller, resident }: { readonly seller: SellerOffer; readonly resident: Resident | null }) {
  const day = useGameStore((s) => s.game.day)
  return (
    <div className="counter__person">
      <div className="counter__personhead">
        <ResidentFace resident={resident} face="neutral" typePortrait={typePortrait(`seller-${seller.seller}`, resident, 'neutral')} />
        <div>
          <p className="counter__personname">{resident ? resident.name : SELLER_LABEL[seller.seller]}</p>
          {resident && <p className="counter__personjob">{resident.occupation}, {resident.age} · {resident.neighborhood}</p>}
          <span className={`counter__seller seller--${seller.seller}`}>{SELLER_LABEL[seller.seller]}</span>
        </div>
      </div>
      {resident && <p className="counter__quote">“{signatureLine(resident, seller.def.id)}”</p>}
      {resident && <p className="counter__bio">{resident.backstory}</p>}
      {seller.clue ? (
        <p className="clue clue--big">🔍 Você nota: {seller.clue}</p>
      ) : (
        <p className="counter__noclue">Nada de estranho à vista. Inspecione depois de comprar para ter certeza.</p>
      )}
      <div className="counter__talk">
        <TalkButton target={{ kind: 'seller' }} residentId={resident?.id} />
        <span className="small">Uma conversa por pessoa por dia (dia {day}).</span>
      </div>
    </div>
  )
}

export function CounterPanel() {
  const minute = useAmbient((s) => Math.floor(s.minutes))
  const first = useGameStore((s) => s.sellers[0])
  const seller = first && (first.arriveAt ?? 0) <= minute ? first : undefined
  const waiting = useGameStore((s) => Math.max(0, s.sellers.filter((o) => (o.arriveAt ?? 0) <= minute).length - 1))
  const nextAt = useGameStore((s) => s.sellers.find((o) => (o.arriveAt ?? 0) > minute)?.arriveAt)
  const negotiation = useGameStore((s) => s.negotiation)
  const accept = useGameStore((s) => s.acceptOffer)
  const decline = useGameStore((s) => s.declineOffer)

  const day = useGameStore((s) => s.game.day)
  const resident = seller ? sellerResident(seller.seller, offerKey(day, seller)) : null
  const rarity = seller?.def.rarity
  const uid = seller?.def.id
  const key = seller ? `${day}:${offerKey(day, seller)}` : ''
  const [tab, setTab] = useState<CounterTab>('deal')
  // The bell rings on the "Vendedor" tab for every new person until you look (louder with a clue).
  const [seenKey, setSeenKey] = useState('')
  const bell = key !== '' && seenKey !== key && tab !== 'seller'
  // Each new item at the counter announces its rarity with its own stinger.
  useEffect(() => {
    if (rarity) play(STINGER[rarity])
  }, [uid, rarity])

  function openTab(t: CounterTab) {
    setTab(t)
    if (t === 'seller') setSeenKey(key)
  }

  return (
    <section className={`window counter counter--${rarity ?? 'none'}`} aria-label="Balcão">
      <div className="titlebar">
        Balcão {waiting > 0 ? `· ${waiting} esperando na fila` : '· sem fila'}
      </div>
      {seller && negotiation ? (
        <>
          <div className="counter__tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'deal'} className={`counter__tab${tab === 'deal' ? ' counter__tab--on' : ''}`} onClick={() => openTab('deal')}>
              Negócio
            </button>
            <button type="button" role="tab" aria-selected={tab === 'seller'} className={`counter__tab${tab === 'seller' ? ' counter__tab--on' : ''}${bell ? ' counter__tab--bell' : ''}`} onClick={() => openTab('seller')} data-tip={bell ? (seller.clue ? 'Tem uma pista sobre este vendedor!' : 'Vendedor novo: veja quem é') : undefined}>
              Vendedor {bell && <span className="bell" aria-label="novidade">🔔{seller.clue ? '!' : ''}</span>}
            </button>
          </div>
          {tab === 'seller' ? (
            <div className="counter__body">
              <SellerTab seller={seller} resident={resident} />
            </div>
          ) : (
            <div className="counter__body">
              <div className="counter__item">
                <ItemArt className="sprite--medium" def={seller.def} />
                <div className="counter__info">
                  <p className="counter__name">{seller.def.name}</p>
                  <p className="counter__tags">
                    <RarityTag rarity={seller.def.rarity} />
                    <span className="counter__cat">{CATEGORY_LABEL[seller.def.category]}</span>
                  </p>
                  <p className="counter__price">
                    Pede <b>{formatMoney(negotiation.ask)}</b>
                    <span className={`deal tone-bg--${dealOf(negotiation.ask, seller.def.basePrice).tone}`}>{dealOf(negotiation.ask, seller.def.basePrice).text}</span>
                    <span className="counter__table">tabela {formatMoney(seller.def.basePrice)}</span>
                  </p>
                </div>
              </div>
              {seller.clue && (
                <button type="button" className="clue clue--hint" onClick={() => openTab('seller')}>🔍 Tem algo estranho… veja na aba Vendedor</button>
              )}
              <Haggle key={`${seller.def.id}-${negotiation.ask}-${negotiation.round}`} seller={seller} negotiation={negotiation} resident={resident} patience={
                <span className={`counter__patience${maxRoundsFor(useGameStore.getState().game, MAX_ROUNDS) - 1 - negotiation.round <= 1 ? ' counter__patience--low' : ''}`} data-tip="Quantas ofertas ele ainda aguenta antes de ir embora">
                    {'●'.repeat(Math.max(0, maxRoundsFor(useGameStore.getState().game, MAX_ROUNDS) - 1 - negotiation.round))}
                    {'○'.repeat(Math.min(maxRoundsFor(useGameStore.getState().game, MAX_ROUNDS) - 1, negotiation.round))}
                  </span>
              } />
              <div className="button-row counter__close">
                <button type="button" className="btn btn--good" onClick={accept}>
                  Aceitar {formatMoney(negotiation.ask)}
                </button>
                <button type="button" className="btn" onClick={decline}>
                  Recusar
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <p className="empty-note">{nextAt !== undefined ? `Ninguém no balcão agora. O próximo vendedor deve chegar lá pelas ${clockText(nextAt)}.` : 'Ninguém no balcão. Os próximos vendedores chegam amanhã de manhã.'}</p>
      )}
    </section>
  )
}
