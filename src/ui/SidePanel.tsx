import { BuyerLine } from './ShopTalk'
import { PatienceBar, WaitStrip } from './Patience'
import { useEffect, useMemo, useRef, useState } from 'react'
import { play } from '../audio/engine'
import { TalkButton } from './TalkButton'
import { clockText, useAmbient } from '../store/ambient'
import type { Buyer, Order } from '../sim'
import { GOALS, bonusFor, spotBonus, buyerMood, findCombos, hasPerk, moodFuzzFor } from '../sim'
import { itemById } from '../store/catalog'
import { useGameStore } from '../store/gameStore'
import { BUYER_LABEL } from '../store/texts'
import { formatMoney } from './format'
import { DealTicket } from './DealTicket'
import { ItemArt } from './ItemArt'
import { PagerBar } from './Pager'
import { usePage } from './usePage'
import { PeoplePanel } from './PeoplePanel'
import { PriceDial } from './PriceDial'
import { SkillsPanel } from './SkillsPanel'
import { ResidentFace } from './ResidentFace'
import { buyerResident, typePortrait } from '../store/residents'

const BUYER_LINES = {
  insulted: 'Absurdo! Assim eu vou embora.',
  cold: 'Tá caro demais pra mim.',
  warm: 'Hmm... talvez, se fizer um descontinho.',
  hot: 'Gostei! Parece que ele leva.',
} as const

function BuyerRow({ buyer }: { readonly buyer: Buyer }) {
  const unit = useGameStore((s) => s.game.stock.find((x) => x.uid === buyer.stockUid))
  const bid = useGameStore((s) => s.bids[buyer.id])
  const askBuyer = useGameStore((s) => s.askBuyer)
  const acceptBid = useGameStore((s) => s.acceptBid)
  const refuseBid = useGameStore((s) => s.refuseBid)
  const def = unit && itemById(unit.defId)
  // Suggested ask is the catalog price: the player does not know the buyer's max.
  const stock = useGameStore((s) => s.game.stock)
  const combos = useMemo(() => findCombos(stock, (id) => itemById(id)), [stock])
  const [price, setPrice] = useState<number>(def?.basePrice ?? 1)
  const resident = buyerResident(buyer.type, buyer.id)
  if (!def || !unit) return null
  const mood = buyerMood(buyer, price, bonusFor(combos, unit.uid) + spotBonus(useGameStore.getState().game, unit.uid, (id) => itemById(id)), moodFuzzFor(useGameStore.getState().game))
  const face = mood === 'hot' ? 'happy' : mood === 'warm' ? 'neutral' : 'angry'
  const table = def.basePrice
  const pct = (x: number) => Math.round(table * x)

  return (
    <form
      className="buyer"
      onSubmit={(e) => {
        e.preventDefault()
        askBuyer(buyer.id, price)
      }}
    >
      <div className="buyer__head">
        <ResidentFace resident={resident} face={face} typePortrait={typePortrait(buyer.type, resident, face)} size="small" />
        <div className="buyer__who">
          <p className="buyer__text" title={resident?.backstory}>
            {resident ? <b>{resident.name}</b> : null} <span className="buyer__type">{BUYER_LABEL[buyer.type]}</span>
          </p>
          <p className="buyer__want">
            Quer <b>{def.name}</b> <TalkButton target={{ kind: 'buyer', id: buyer.id }} residentId={resident?.id} />
          </p>
        </div>
        <ItemArt className="sprite--tiny" def={def} />
      </div>
      <BuyerLine buyer={buyer} />
      <PatienceBar buyer={buyer} />
      <div className="buyer__main">
        {bid !== undefined && (
          <p className="buyer__bid">
            Ele oferece <b>{formatMoney(bid)}</b>{' '}
            <span className={bid - unit.paid >= 0 ? 'tone--good' : 'tone--danger'}>
              ({bid - unit.paid >= 0 ? 'lucro +' : 'prejuízo −'}
              {formatMoney(Math.abs(bid - unit.paid))})
            </span>{' '}
            <button type="button" className="btn btn--small btn--good" onClick={() => acceptBid(buyer.id)}>
              Aceitar
            </button>{' '}
            <button type="button" className="btn btn--small" onClick={() => refuseBid(buyer.id)}>
              Recusar
            </button>
          </p>
        )}
        <PriceDial
          label="Seu preço em reais"
          value={price}
          min={Math.max(1, pct(0.5))}
          max={Math.max(2, pct(1.7))}
          onChange={setPrice}
          mood={mood}
          lines={BUYER_LINES}
          reveal={hasPerk(useGameStore.getState().game, 'haggle-read')}
          minLabel={formatMoney(Math.max(1, pct(0.5)))}
          maxLabel={formatMoney(Math.max(2, pct(1.7)))}
          presets={[
            { label: 'Barato', value: pct(0.9) },
            { label: 'Tabela', value: pct(1) },
            { label: 'Esperto', value: pct(1.2) },
            { label: 'Ousado', value: pct(1.45) },
          ]}
        />
        <div className="button-row">
          <button type="submit" className="btn btn--good">
            {bid !== undefined ? 'Pedir mais' : `Vender por ${formatMoney(price)}`}
          </button>
        </div>
        <DealTicket compact mode="sell" cost={unit.paid} worth={def.basePrice} gets={price} />
      </div>
    </form>
  )
}

/** Customers already in the shop (they walk in through the day, see scheduleArrivals). */
function useArrivedBuyers(): readonly Buyer[] {
  const all = useGameStore((s) => s.buyers)
  const minute = useAmbient((s) => Math.floor(s.minutes))
  return useMemo(() => all.filter((b) => (b.arriveAt ?? 0) <= minute), [all, minute])
}

function Customers() {
  const buyers = useArrivedBuyers()
  const all = useGameStore((s) => s.buyers)
  const count = buyers.length
  const seen = useRef(count)
  // The shop bell rings when someone walks in.
  useEffect(() => {
    if (count > seen.current) play('bell')
    seen.current = count
  }, [count])
  if (buyers.length === 0) {
    const next = all.find((b) => (b.arriveAt ?? 0) > useAmbient.getState().minutes)
    return (
      <p className="empty-note">
        {next
          ? `Ninguém na loja agora. O próximo cliente deve aparecer lá pelas ${clockText(next.arriveAt ?? 0)}.`
          : all.length === 0
            ? 'Nenhum cliente hoje. Eles aparecem quando há estoque na prateleira.'
            : 'Por hoje, mais ninguém. Feche o dia quando quiser.'}
      </p>
    )
  }
  return <CustomersPaged buyers={buyers} />
}

function CustomersPaged({ buyers }: { readonly buyers: readonly Buyer[] }) {
  const { page, pages, setPage, slice } = usePage(buyers.length, 1)
  return (
    <>
      <WaitStrip buyers={buyers} current={page} onPick={setPage} />
      <PagerBar page={page} pages={pages} onPage={setPage} label="Cliente" />
      {slice(buyers).map((b) => (
        <BuyerRow key={b.id} buyer={b} />
      ))}
    </>
  )
}

function OrderRow({ order }: { readonly order: Order }) {
  const day = useGameStore((s) => s.game.day)
  const stock = useGameStore((s) => s.game.stock)
  const deliver = useGameStore((s) => s.deliver)
  const def = itemById(order.defId)
  if (!def) return null
  const matches = stock.filter((u) => u.defId === order.defId && u.repairDaysLeft === 0)

  return (
    <div className="order">
      <ItemArt className="sprite--tiny" def={def} />
      <div className="order__main">
        <p>
          <b>{def.name}</b> por <b>{formatMoney(order.price)}</b>
        </p>
        <p className="small">
          Até o dia {order.deadline} ({Math.max(0, order.deadline - day)} dia(s) restantes)
        </p>
        {matches.length === 0 ? (
          <p className="small">Você ainda não tem esse modelo.</p>
        ) : (
          matches.map((u) => (
            <button key={u.uid} type="button" className="btn btn--small" onClick={() => deliver(order.id, u.uid)}>
              Entregar este (pago {u.paid === 0 ? 'achado' : formatMoney(u.paid)})
            </button>
          ))
        )}
      </div>
    </div>
  )
}

function Orders() {
  const orders = useGameStore((s) => s.game.orders)
  if (orders.length === 0) return <p className="empty-note">Sem encomendas. Clientes deixam pedidos de vez em quando.</p>
  return <OrdersPaged orders={orders} />
}

function OrdersPaged({ orders }: { readonly orders: readonly Order[] }) {
  const { page, pages, setPage, slice } = usePage(orders.length, 3)
  return (
    <>
      <p className="small">Entregue o modelo certo, em bom estado, antes do prazo. Falso ou com defeito: o cliente recusa e a reputação cai.</p>
      {slice(orders).map((o) => (
        <OrderRow key={o.id} order={o} />
      ))}
      <PagerBar page={page} pages={pages} onPage={setPage} label="Página" />
    </>
  )
}

function Goals() {
  const done = useGameStore((s) => s.game.goalsDone)
  const mods = useGameStore((s) => s.game.runMods) ?? []
  const { page, pages, setPage, slice } = usePage(GOALS.length, mods.length > 0 ? 4 : 5)
  return (
    <>
    {mods.length > 0 && (
      <div className="runmods" aria-label="Regras deste ano">
        <b>🎲 Este ano no bairro</b>
        {mods.map((m) => (
          <span key={m.id} className="runmods__mod" data-tip={m.description}>{m.name}</span>
        ))}
      </div>
    )}
    <p className="small">Metas cumpridas: {done.length} de {GOALS.length}</p>
    <ul className="goals">
      {slice(GOALS).map((g) => {
        const ok = done.includes(g.id)
        return (
          <li key={g.id} className={ok ? 'goal goal--done' : 'goal'}>
            <b>{ok ? '✓ ' : ''}{g.name}</b>
            <span className="small">
              {g.description}
              {g.rewardMoney > 0 ? ` +${formatMoney(g.rewardMoney)}` : ''}
              {g.rewardReputation > 0 ? ` +${g.rewardReputation} rep.` : ''}
            </span>
          </li>
        )
      })}
    </ul>
    <PagerBar page={page} pages={pages} onPage={setPage} label="Página" />
    </>
  )
}

type Tab = 'customers' | 'orders' | 'goals' | 'skills' | 'people'

export function SidePanel() {
  const [tab, setTab] = useState<Tab>('customers')
  const buyers = useArrivedBuyers().length
  const orders = useGameStore((s) => s.game.orders.length)

  return (
    <section className="window side" aria-label="Clientes, encomendas e metas">
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'customers'} className={tab === 'customers' ? 'tab tab--on' : 'tab'} onClick={() => setTab('customers')}>
          Clientes{buyers > 0 && <span className="tab__count">{buyers}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? 'tab tab--on' : 'tab'} onClick={() => setTab('orders')}>
          Pedidos{orders > 0 && <span className="tab__count">{orders}</span>}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'goals'} className={tab === 'goals' ? 'tab tab--on' : 'tab'} onClick={() => setTab('goals')}>
          Metas
        </button>
        <button type="button" role="tab" aria-selected={tab === 'skills'} className={tab === 'skills' ? 'tab tab--on' : 'tab'} onClick={() => setTab('skills')}>
          Perícias
        </button>
        <button type="button" role="tab" aria-selected={tab === 'people'} className={tab === 'people' ? 'tab tab--on' : 'tab'} onClick={() => setTab('people')}>
          Pessoas
        </button>
      </div>
      <div className="side__body">
        {tab === 'customers' && <Customers />}
        {tab === 'orders' && <Orders />}
        {tab === 'goals' && <Goals />}
        {tab === 'skills' && <SkillsPanel />}
        {tab === 'people' && <PeoplePanel />}
      </div>
    </section>
  )
}
