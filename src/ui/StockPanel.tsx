import { StreakMeter } from './Moments'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { STAND_ORDER, WINDOW_SPOTS, bonusFor, findCombos, isRush, phaseAt, repairCostFor, repairDays, repairDaysFor, scrapValue, shelfScore, standFits, standUnits, totalStandSlots } from '../sim'
import type { GameState, StandId, StockItem } from '../sim'
import { play } from '../audio'
import { useAmbient } from '../store/ambient'
import { itemById } from '../store/catalog'
import { repairCost, useGameStore } from '../store/gameStore'
import { formatMoney } from './format'
import { Icon } from './Icon'
import { ItemArt, RarityPips } from './ItemArt'
import { ItemCard } from './ItemCard'
import { PagerBar } from './Pager'
import { getUiScale } from './uiScale'

/**
 * The stock panel: the WINDOW (four pieces of furniture, the only place that sells) over the
 * STOCKROOM (big, equal boxes grouped by category, in pages: never a scrollbar).
 * Hover: the item's card. Click: pin it with its buttons. Drag: anywhere. Double-click:
 * expose / store at once (the fast move for a rush).
 */

const STAND_INFO: Readonly<Record<StandId, { readonly name: string; readonly furniture: string; readonly icon: string; readonly rule: string; readonly tip: string }>> = {
  door: { name: 'Porta', furniture: 'Cesto da porta', icon: '🚪', rule: 'até R$ 100 · +5%', tip: 'Cesto da porta: itens de até R$ 100 chamam 2,5× mais clientes e vendem 5% mais caro.' },
  spotlight: { name: 'Holofote', furniture: 'Pedestal com luz', icon: '💡', rule: 'raros · +15%', tip: 'Pedestal com luz: peça rara, épica ou lendária atrai 2× mais olhares e vende 15% mais caro.' },
  register: { name: 'Caixa', furniture: 'Balcão do caixa', icon: '🧾', rule: 'pequenos · +10%', tip: 'Balcão do caixa: jogo, telefone, foto ou brinquedo, o cliente leva junto e paga 10% a mais.' },
  front: { name: 'Prateleira', furniture: 'Prateleira da frente', icon: '🪵', rule: 'qualquer item', tip: 'Prateleira da frente: aceita qualquer item, sem bônus de lugar. Mesma categoria lado a lado faz combo.' },
}

/** One place for drags to start and land. */
type Drop = { readonly kind: 'stand'; readonly stand: StandId; readonly slot: number } | { readonly kind: 'deposit' }

interface Anchor {
  readonly uid: string
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

function anchorOf(uid: string, el: Element): Anchor {
  const z = getUiScale()
  const r = el.getBoundingClientRect()
  return { uid, left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z }
}

/** Where the pointer is over: a window slot or the stockroom. */
function dropAt(x: number, y: number): Drop | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-drop]')
  if (!el) return null
  const kind = el.getAttribute('data-drop')
  if (kind === 'deposit') return { kind: 'deposit' }
  const stand = el.getAttribute('data-stand') as StandId | null
  const slot = Number(el.getAttribute('data-slot'))
  return stand && Number.isInteger(slot) ? { kind: 'stand', stand, slot } : null
}

interface Drag {
  readonly uid: string
  readonly x: number
  readonly y: number
  readonly sx: number
  readonly sy: number
  readonly moved: boolean
  readonly over: Drop | null
}

/** Pointer drag shared by the window and the stockroom. */
function useDrag(onDrop: (uid: string, to: Drop) => void, onTap: (uid: string, el: Element) => void) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const ref = useRef<Drag | null>(null)
  const startEl = useRef<Element | null>(null)
  const set = (d: Drag | null) => {
    ref.current = d
    setDrag(d)
  }
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      const d = ref.current
      if (!d) return
      const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6
      if (moved && !d.moved) play('pickup')
      set({ ...d, x: e.clientX, y: e.clientY, moved, over: moved ? dropAt(e.clientX, e.clientY) : null })
    }
    const up = (e: PointerEvent) => {
      const d = ref.current
      set(null)
      if (!d) return
      if (!d.moved) {
        if (startEl.current) onTap(d.uid, startEl.current)
        return
      }
      const to = dropAt(e.clientX, e.clientY)
      if (to) onDrop(d.uid, to)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && set(null)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', esc)
    }
  }, [drag !== null, onDrop, onTap]) // eslint-disable-line react-hooks/exhaustive-deps
  const start = (uid: string, e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.preventDefault()
    startEl.current = e.currentTarget
    set({ uid, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, over: null })
  }
  return { drag, start }
}

/** The buttons of a pinned card. */
function UnitActions({ item, onDone }: { readonly item: StockItem; readonly onDone: () => void }) {
  const def = itemById(item.defId)
  const inspect = useGameStore((s) => s.inspect)
  const repair = useGameStore((s) => s.repair)
  const scrap = useGameStore((s) => s.scrap)
  const exposeStock = useGameStore((s) => s.exposeStock)
  const storeStock = useGameStore((s) => s.storeStock)
  const game = useGameStore((s) => s.game)
  const finding = useGameStore((s) => s.findings[item.uid])
  const days = useGameStore((s) => repairDaysFor(s.game, repairDays(s.game)))
  const cost = useGameStore((s) => (def ? repairCostFor(s.game, repairCost(def)) : 0))
  if (!def) return null
  const inRepair = item.repairDaysLeft > 0
  const free = STAND_ORDER.filter((st) => standUnits(game, st).some((u) => !u))
  return (
    <>
      {item.stand === undefined && !inRepair && (
        free.length > 0 ? (
          free.map((st) => (
            <button key={st} type="button" className={`btn btn--small${standFits(st, def) && st !== 'front' ? ' btn--primary' : ''}`} onClick={() => exposeStock(item.uid, st) && onDone()}>
              {STAND_INFO[st].icon} {STAND_INFO[st].name}
            </button>
          ))
        ) : (
          <span className="small">Vitrine cheia: arraste para trocar.</span>
        )
      )}
      {item.stand !== undefined && (
        <button type="button" className="btn btn--small" onClick={() => storeStock(item.uid) && onDone()}>
          Guardar no depósito
        </button>
      )}
      {!finding && !item.repaired && (
        <button type="button" className="btn btn--small" onClick={() => inspect(item.uid)}>
          Inspecionar
        </button>
      )}
      {finding === 'defect' && !inRepair && !item.repaired && (
        <button type="button" className="btn btn--small" onClick={() => repair(item.uid)}>
          Reparar ({formatMoney(cost)}, {days} d)
        </button>
      )}
      {(finding === 'fake' || finding === 'stolen') && !inRepair && (
        <button type="button" className="btn btn--small btn--danger" onClick={() => scrap(item.uid)}>
          Ferro-velho (+{formatMoney(scrapValue(def))})
        </button>
      )}
    </>
  )
}

/** Where the unit is now: which piece, whether it fits, combo, repair. */
function UnitBadges({ item, bonus }: { readonly item: StockItem; readonly bonus: number }) {
  const def = itemById(item.defId)
  if (!def) return null
  const st = item.stand
  return (
    <div className="badges">
      {st ? (
        standFits(st, def) || st === 'front' ? (
          <span className="badge badge--spot">{STAND_INFO[st].icon} na vitrine · {STAND_INFO[st].name}{st !== 'front' ? ` +${Math.round(WINDOW_SPOTS[st].price * 100)}%` : ''}</span>
        ) : (
          <span className="badge badge--spotoff">{STAND_INFO[st].icon} {STAND_INFO[st].name}: não combina</span>
        )
      ) : (
        <span className="badge badge--spotoff">📦 no depósito: não vende</span>
      )}
      {bonus > 0 && <span className="badge badge--combo">combo +{Math.round(bonus * 100)}%</span>}
      {item.repairDaysLeft > 0 && <span className="badge badge--repair"><Icon name="badge-repair" />em reparo · {item.repairDaysLeft} d</span>}
    </div>
  )
}

/** The floating card: measured, so it always fits on screen (beside the item, never cut off). */
function FloatingCard({ anchor, unit, pinned, combos, onDone }: { readonly anchor: Anchor; readonly unit: StockItem; readonly pinned: boolean; readonly combos: ReturnType<typeof findCombos>; readonly onDone: () => void }) {
  const def = itemById(unit.defId)
  const findings = useGameStore((s) => s.findings)
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<CSSProperties>({ left: -9999, top: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const z = getUiScale()
    const vw = window.innerWidth / z
    const vh = window.innerHeight / z
    const w = el.offsetWidth
    const h = el.offsetHeight
    const gap = 12
    // Beside the whole stock panel (over the side column), so the card never hides the shelf.
    const panel = document.querySelector('.stock')?.getBoundingClientRect()
    const pl = panel ? panel.left / z : anchor.left
    const pr = panel ? panel.right / z : anchor.right
    let left = pr + gap
    if (left + w > vw - 8) left = pl - gap - w
    if (left < 8) left = Math.max(8, Math.min(vw - w - 8, anchor.right + gap))
    const top = Math.max(8, Math.min(vh - h - 8, anchor.top + (anchor.bottom - anchor.top) / 2 - h / 2))
    setPos({ left, top })
  }, [anchor, unit.uid, pinned])
  const viewport = document.querySelector('.viewport') ?? document.body
  if (!def) return null
  return createPortal(
    <div ref={ref} className={`icard-wrap${pinned ? ' icard-wrap--pinned' : ''}`} style={pos}>
      <ItemCard
        def={def}
        unit={unit}
        finding={findings[unit.uid]}
        className={pinned ? 'icard--pinned' : ''}
        extra={<UnitBadges item={unit} bonus={bonusFor(combos, unit.uid)} />}
        actions={pinned ? <UnitActions item={unit} onDone={onDone} /> : undefined}
      />
    </div>,
    viewport,
  )
}

/** What a tension event is doing to the window right now (target piece, suspicious ones). */
interface Danger {
  readonly kind: string
  readonly uid?: string
  readonly suspects: ReadonlySet<string>
  readonly onHit: () => void
}

function Stand({ game, stand, rush, drag, combos, onStart, onHover, onDouble, danger }: {
  readonly game: GameState
  readonly stand: StandId
  readonly rush: boolean
  readonly drag: Drag | null
  readonly combos: ReturnType<typeof findCombos>
  readonly onStart: (uid: string, e: React.PointerEvent) => void
  readonly onHover: (a: Anchor | null) => void
  readonly onDouble: (uid: string) => void
  readonly danger: Danger | null
}) {
  const units = standUnits(game, stand)
  const info = STAND_INFO[stand]
  const held = drag?.moved ? game.stock.find((u) => u.uid === drag.uid) : undefined
  const heldDef = held ? itemById(held.defId) : undefined
  const fitsHeld = heldDef ? standFits(stand, heldDef) : false
  const combo = combos.find((c) => units.some((u) => u && c.uids.includes(u.uid)))
  return (
    <div className={`stand stand--${stand}${held ? (fitsHeld ? ' stand--fits' : ' stand--nofit') : ''}`}>
      <div className="stand__furniture">
        {stand === 'spotlight' && <i className="stand__light" aria-hidden="true" />}
        <div className="stand__slots" style={{ ['--n' as string]: units.length }}>
          {units.map((u, i) => {
            const def = u ? itemById(u.defId) : undefined
            const over = drag?.over?.kind === 'stand' && drag.over.stand === stand && drag.over.slot === i
            const lifted = drag?.moved && u?.uid === drag.uid
            return (
              <div key={i} className={`stand__slot${u ? '' : ' stand__slot--empty'}${!u && rush ? ' stand__slot--urgent' : ''}${over ? ' stand__slot--over' : ''}`} data-drop="stand" data-stand={stand} data-slot={i}>
                {u && def ? (
                  <div
                    className={`unit rframe rar--${def.rarity}${lifted ? ' unit--lifted' : ''}${standFits(stand, def) || stand === 'front' ? '' : ' unit--nofit'}${danger?.uid === u.uid ? ` unit--danger unit--danger-${danger.kind}` : ''}${danger?.suspects.has(u.uid) ? ' unit--suspect' : ''}`}
                    onPointerDown={(e) => {
                      onHover(null)
                      // During a theft, clicking the marked piece scares the thief instead of dragging.
                      if (danger?.kind === 'ladrao' && danger.uid === u.uid) {
                        e.preventDefault()
                        danger.onHit()
                        return
                      }
                      onStart(u.uid, e)
                    }}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && !drag && onHover(anchorOf(u.uid, e.currentTarget))}
                    onPointerLeave={() => onHover(null)}
                    onDoubleClick={() => onDouble(u.uid)}
                  >
                    <ItemArt def={def} framed={false} />
                    <RarityPips rarity={def.rarity} />
                    {combo?.uids.includes(u.uid) && <span className="unit__combo">+{Math.round(combo.bonus * 100)}%</span>}
                    {danger?.uid === u.uid && <span className="unit__danger" aria-label="em perigo">{danger.kind === 'ladrao' ? '🦹' : '💧'}</span>}
                    {danger?.suspects.has(u.uid) && <span className="unit__suspect">suspeito</span>}
                  </div>
                ) : (
                  <span className="stand__empty">{rush ? 'vazio!' : '+'}</span>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <div className="stand__plaque" data-tip={info.tip}>
        <b>{info.icon} {info.name}</b>
        <span>{info.rule}</span>
      </div>
    </div>
  )
}

/** Fits as many equal boxes as the stockroom area holds (pages beyond that). */
function useFit(tile: number) {
  const [box, setBox] = useState({ w: 0, h: 0 })
  const obs = useRef<ResizeObserver | null>(null)
  const ref = (el: HTMLDivElement | null) => {
    obs.current?.disconnect()
    if (!el || typeof ResizeObserver === 'undefined') return
    obs.current = new ResizeObserver(([e]) => {
      if (!e) return
      const { width, height } = e.contentRect
      setBox((o) => (Math.abs(o.w - width) < 1 && Math.abs(o.h - height) < 1 ? o : { w: width, h: height }))
    })
    obs.current.observe(el)
  }
  useEffect(() => () => obs.current?.disconnect(), [])
  const cols = Math.max(1, Math.floor((box.w + 6) / (tile + 6)))
  const rows = Math.max(1, Math.floor((box.h + 6) / (tile + 6)))
  return { ref, perPage: box.w ? cols * rows : 12 }
}

export function StockPanel() {
  const game = useGameStore((s) => s.game)
  const exposeStock = useGameStore((s) => s.exposeStock)
  const storeStock = useGameStore((s) => s.storeStock)
  const arrange = useGameStore((s) => s.arrange)
  const rush = useAmbient((s) => isRush(phaseAt(s.minutes)))
  const tension = useGameStore((s) => s.tension)
  const findings = useGameStore((s) => s.findings)
  const tensionClick = useGameStore((s) => s.tensionClick)
  const [pinned, setPinned] = useState<Anchor | null>(null)
  const [hover, setHover] = useState<Anchor | null>(null)
  const [page, setPage] = useState(0)
  const combos = useMemo(() => findCombos(game.stock, (id) => itemById(id)), [game.stock])
  const total = totalStandSlots(game)
  const shown = game.stock.filter((u) => u.stand !== undefined).length
  const score = shelfScore(game, (id) => itemById(id), total)
  const back = useMemo(() => {
    const rank: Readonly<Record<string, number>> = { legendary: 0, epic: 1, rare: 2, uncommon: 3, common: 4 }
    return game.stock
      .filter((u) => u.stand === undefined)
      .slice()
      .sort((a, b) => {
        const da = itemById(a.defId)
        const db = itemById(b.defId)
        return (da?.category ?? '').localeCompare(db?.category ?? '') || (rank[da?.rarity ?? 'common'] ?? 4) - (rank[db?.rarity ?? 'common'] ?? 4)
      })
  }, [game.stock])
  const fit = useFit(62)
  const pages = Math.max(1, Math.ceil(back.length / fit.perPage))
  const pg = Math.min(page, pages - 1)
  const pageItems = back.slice(pg * fit.perPage, pg * fit.perPage + fit.perPage)

  const expose = (uid: string, to: { stand: StandId; slot?: number }) => {
    const ok = exposeStock(uid, to.stand, to.slot)
    if (ok) play('snap')
  }
  const onDrop = (uid: string, to: Drop) => {
    if (to.kind === 'deposit') {
      const u = game.stock.find((x) => x.uid === uid)
      if (u?.stand !== undefined && storeStock(uid)) play('snap', -3)
      return
    }
    expose(uid, to)
  }
  const onTap = (uid: string, el: Element) => setPinned((old) => (old?.uid === uid ? null : anchorOf(uid, el)))
  const { drag, start } = useDrag(onDrop, onTap)

  // Double-click: from the back straight to the best free piece; from the window back to the stockroom.
  const onDouble = (uid: string) => {
    const u = game.stock.find((x) => x.uid === uid)
    const def = u && itemById(u.defId)
    if (!u || !def) return
    setPinned(null)
    if (u.stand !== undefined) {
      if (storeStock(uid)) play('snap', -3)
      return
    }
    for (const st of ['spotlight', 'register', 'door', 'front'] as const) {
      if (st !== 'front' && !standFits(st, def)) continue
      const free = standUnits(game, st).findIndex((x) => !x)
      if (free >= 0) return expose(uid, { stand: st, slot: free })
    }
    play('error')
  }

  // Esc or a click outside unpins the card.
  useEffect(() => {
    if (!pinned) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPinned(null)
    const onDown = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null
      if (!t?.closest('.icard-wrap--pinned, .unit')) setPinned(null)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown, true)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown, true)
    }
  }, [pinned])

  const live = tension && !tension.result ? tension : null
  const danger: Danger | null = live
    ? {
        kind: live.t.event.kind,
        uid: live.t.targetUid,
        // At the inspection, what you already know is stolen or fake glows red.
        suspects: new Set(live.t.event.kind === 'fiscal' ? game.stock.filter((u) => u.stand !== undefined && (findings[u.uid] === 'stolen' || findings[u.uid] === 'fake')).map((u) => u.uid) : []),
        onHit: () => {
          play('walked', 6)
          tensionClick()
        },
      }
    : null
  const card = drag?.moved ? null : (pinned ?? hover)
  const cardUnit = card ? game.stock.find((u) => u.uid === card.uid) : undefined
  const held = drag?.moved ? game.stock.find((u) => u.uid === drag.uid) : undefined
  const heldDef = held ? itemById(held.defId) : undefined
  const z = getUiScale()

  return (
    <section className={`window stock${drag?.moved ? ' stock--dragging' : ''}`} aria-label="Estoque">
      <div className="titlebar">
        Estoque ({game.stock.length}/{game.capacity})
      </div>
      <div className="stockbar">
        <span className={`stockbar__count${shown < total && rush ? ' stockbar__count--urgent' : ''}`} data-tip="Só o que está na vitrine é vendido">
          Vitrine <b>{shown}/{total}</b>
        </span>
        <span data-tip="Vitrine cheia e itens da mesma categoria no mesmo móvel">Nota da vitrine <b>{score.score}</b></span>
        <StreakMeter />
        <span className="stockbar__hint">duplo clique: expor/guardar · arraste · clique: ficha</span>
        <button type="button" className={`btn btn--small${shown < total && back.length > 0 ? ' btn--primary' : ''}`} onClick={arrange} disabled={shown >= total || back.length === 0}>
          Encher vitrine
        </button>
      </div>
      <div className="stock__body">
        <div className="vitrine">
          <div className="vitrine__row">
            {(['door', 'spotlight', 'register'] as const).map((st) => (
              <Stand key={st} game={game} stand={st} rush={rush} drag={drag} combos={combos} onStart={start} onHover={setHover} onDouble={onDouble} danger={danger} />
            ))}
          </div>
          <Stand game={game} stand="front" rush={rush} drag={drag} combos={combos} onStart={start} onHover={setHover} onDouble={onDouble} danger={danger} />
        </div>
        <div className={`deposit${drag?.moved && held?.stand !== undefined ? ' deposit--target' : ''}`} data-drop="deposit">
          <div className="deposit__head">
            <b>📦 Depósito</b> <span>{back.length} {back.length === 1 ? 'item' : 'itens'} · não vende</span>
            <PagerBar page={pg} pages={pages} onPage={setPage} label="Página" />
          </div>
          <div className="deposit__grid" ref={fit.ref}>
            {pageItems.length === 0 && <p className="deposit__empty">Tudo exposto. Compre no balcão ou garimpe para encher o depósito.</p>}
            {pageItems.map((u) => {
              const def = itemById(u.defId)
              if (!def) return null
              const lifted = drag?.moved && drag.uid === u.uid
              return (
                <div
                  key={u.uid}
                  className={`unit unit--box rframe rar--${def.rarity}${lifted ? ' unit--lifted' : ''}${u.repairDaysLeft > 0 ? ' unit--repair' : ''}`}
                  onPointerDown={(e) => {
                    setHover(null)
                    start(u.uid, e)
                  }}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && !drag && setHover(anchorOf(u.uid, e.currentTarget))}
                  onPointerLeave={() => setHover(null)}
                  onDoubleClick={() => onDouble(u.uid)}
                >
                  <ItemArt def={def} framed={false} />
                  <RarityPips rarity={def.rarity} />
                  {u.repairDaysLeft > 0 && <span className="unit__repair">🔧{u.repairDaysLeft}d</span>}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      {card && cardUnit && <FloatingCard anchor={card} unit={cardUnit} pinned={Boolean(pinned) && pinned?.uid === card.uid} combos={combos} onDone={() => setPinned(null)} />}
      {drag?.moved && heldDef &&
        createPortal(
          <div className={`unit unit--ghost rframe rar--${heldDef.rarity}`} style={{ left: drag.x / z - 38, top: drag.y / z - 38 }}>
            <ItemArt def={heldDef} framed={false} />
          </div>,
          document.querySelector('.viewport') ?? document.body,
        )}
    </section>
  )
}


