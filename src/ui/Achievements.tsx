import { useEffect, useMemo, useState } from 'react'
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES } from '../achievements'
import type { AchCategory, AchTier, Achievement } from '../achievements'
import { play } from '../audio'
import type { Sfx } from '../audio'
import { ACH_BY_ID, useAchievements } from '../store/achievements'

const TOTAL = ACHIEVEMENTS.length

const TIER: Readonly<Record<AchTier, { readonly label: string; readonly ribbon: string; readonly sfx: Sfx; readonly ms: number }>> = {
  pequena: { label: 'Bronze', ribbon: 'Conquista!', sfx: 'achSmall', ms: 3600 },
  media: { label: 'Prata', ribbon: 'Conquista rara!', sfx: 'achMid', ms: 4600 },
  grande: { label: 'Ouro', ribbon: 'GRANDE CONQUISTA!', sfx: 'achBig', ms: 6000 },
  secreta: { label: 'Segredo', ribbon: 'Segredo desbloqueado', sfx: 'achSecret', ms: 6000 },
}

const iconUrl = (a: Achievement) => `${import.meta.env.BASE_URL}${a.icon}`

/** The medal: the icon in a ring of the tier's metal (silhouette while locked). */
function Medal({ a, locked = false, size = 64 }: { readonly a: Achievement; readonly locked?: boolean; readonly size?: number }) {
  const secret = locked && a.hidden
  return (
    <span className={`medal medal--${a.tier}${locked ? ' medal--locked' : ''}`} style={{ width: size, height: size }}>
      {secret ? <b className="medal__q">?</b> : <img src={iconUrl(a)} alt="" draggable={false} />}
    </span>
  )
}

/**
 * The unlock toast: slides in from the corner, the medal pops with rays behind it, the ribbon
 * says how big it is, and the collection bar fills by one. Click it to open the mural.
 */
export function AchievementToast() {
  const id = useAchievements((s) => s.toasts[0])
  const count = useAchievements((s) => Object.keys(s.unlocked).length)
  const shift = useAchievements((s) => s.shiftToast)
  const open = useAchievements((s) => s.openMural)
  const a = id ? ACH_BY_ID.get(id) : undefined

  useEffect(() => {
    if (!a) return
    const tier = TIER[a.tier]
    const sound = window.setTimeout(() => play(tier.sfx), 220)
    const done = window.setTimeout(shift, tier.ms)
    return () => {
      clearTimeout(sound)
      clearTimeout(done)
    }
  }, [a, shift])

  if (!a) return null
  const tier = TIER[a.tier]
  const pct = (count / TOTAL) * 100
  return (
    <button
      key={a.id}
      type="button"
      className={`achtoast achtoast--${a.tier}`}
      style={{ ['--ms' as string]: `${tier.ms}ms` }}
      onClick={() => {
        shift()
        open(true)
      }}
      data-nosfx
      aria-live="polite"
    >
      <span className="achtoast__rays" aria-hidden="true" />
      <span className="achtoast__medal">
        <Medal a={a} size={72} />
      </span>
      <span className="achtoast__body">
        <span className="achtoast__ribbon">{tier.ribbon}</span>
        <b className="achtoast__name">{a.name}</b>
        <span className="achtoast__vignette">{a.vignette}</span>
        <span className="achtoast__count">
          <span className="achtoast__bar"><i style={{ width: `${pct}%` }} /></span>
          {count}/{TOTAL}
        </span>
      </span>
      <span className="achtoast__shine" aria-hidden="true" />
    </button>
  )
}

/** Button for the bottom bar / title: total and a bubble with the unseen ones. */
export function AchievementsButton({ className = 'btn btn--small' }: { readonly className?: string }) {
  const unlocked = useAchievements((s) => s.unlocked)
  const seen = useAchievements((s) => s.seen)
  const open = useAchievements((s) => s.openMural)
  const count = Object.keys(unlocked).length
  const fresh = count - seen.filter((id) => unlocked[id]).length
  return (
    <button type="button" className={`${className} achbtn`} onClick={() => open(true)} data-tip="Mural de conquistas">
      🏆 {count}/{TOTAL}
      {fresh > 0 && <span className="achbtn__new">{fresh}</span>}
    </button>
  )
}

type Filter = 'all' | AchCategory

/** Medals per page of the mural (6 × 4). */
const MURAL_PAGE = 24

function when(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR')
}

/**
 * The mural: a cork board with every medal pinned. Locked ones are silhouettes (secret ones
 * only "?"), new ones wear a ribbon until you have looked. Click a medal for its story.
 */
export function AchievementsMural() {
  const open = useAchievements((s) => s.muralOpen)
  const setOpen = useAchievements((s) => s.openMural)
  const unlocked = useAchievements((s) => s.unlocked)
  const freshList = useAchievements((s) => s.fresh)
  const meta = useAchievements((s) => s.meta)
  const [filter, setFilterRaw] = useState<Filter>('all')
  const [page, setPage] = useState(0)
  const setFilter = (f: Filter) => {
    setFilterRaw(f)
    setPage(0)
  }
  const [pick, setPick] = useState<string | null>(null)
  const fresh = useMemo(() => new Set(freshList), [freshList])

  useEffect(() => {
    if (!open) return
    play('page')
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  const list = useMemo(() => ACHIEVEMENTS.filter((a) => filter === 'all' || a.category === filter), [filter])
  if (!open) return null
  // Pages, never a scrollbar: 24 medals at a time.
  const pages = Math.max(1, Math.ceil(list.length / MURAL_PAGE))
  const pg = Math.min(page, pages - 1)
  const shownList = list.slice(pg * MURAL_PAGE, pg * MURAL_PAGE + MURAL_PAGE)

  const got = (a: Achievement) => Boolean(unlocked[a.id])
  const count = ACHIEVEMENTS.filter(got).length
  const tiers = (['pequena', 'media', 'grande', 'secreta'] as const).map((t) => ({
    t,
    got: ACHIEVEMENTS.filter((a) => a.tier === t && got(a)).length,
    all: ACHIEVEMENTS.filter((a) => a.tier === t).length,
  }))
  const cats = Object.keys(ACHIEVEMENT_CATEGORIES) as AchCategory[]
  const chosen = pick ? ACH_BY_ID.get(pick) : undefined
  const chosenInfo = chosen ? unlocked[chosen.id] : undefined

  return (
    <div className="mural" role="dialog" aria-modal="true" aria-label="Mural de conquistas">
      <section className="mural__board">
        <header className="mural__head">
          <h2>Mural de Conquistas</h2>
          <div className="mural__total">
            <span className="mural__bar"><i style={{ width: `${(count / TOTAL) * 100}%` }} /></span>
            <b>{count}/{TOTAL}</b> <span>{Math.round((count / TOTAL) * 100)}%</span>
          </div>
          <div className="mural__tiers">
            {tiers.map((x) => (
              <span key={x.t} className={`mural__tier mural__tier--${x.t}`}>{TIER[x.t].label} {x.got}/{x.all}</span>
            ))}
          </div>
          <p className="mural__meta">{meta.runs} partida(s) · {meta.wins} vitória(s) · {meta.totalSold} vendas no total</p>
          <button type="button" className="btn btn--small mural__close" onClick={() => setOpen(false)}>Fechar (Esc)</button>
        </header>
        <nav className="mural__tabs" aria-label="Categorias">
          <button type="button" className={`mural__tab${filter === 'all' ? ' mural__tab--on' : ''}`} onClick={() => setFilter('all')}>Todas</button>
          {cats.map((c) => {
            const inCat = ACHIEVEMENTS.filter((a) => a.category === c)
            const done = inCat.filter(got).length
            return (
              <button key={c} type="button" className={`mural__tab${filter === c ? ' mural__tab--on' : ''}${done === inCat.length ? ' mural__tab--full' : ''}`} onClick={() => setFilter(c)}>
                {ACHIEVEMENT_CATEGORIES[c]} <small>{done}/{inCat.length}</small>
              </button>
            )
          })}
        </nav>
        <div className="mural__pager">
          <button type="button" className="btn btn--small" disabled={pg === 0} onClick={() => setPage(pg - 1)} aria-label="Página anterior">◀</button>
          <span>página {pg + 1} de {pages}</span>
          <button type="button" className="btn btn--small" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)} aria-label="Próxima página">▶</button>
        </div>
        <div className="mural__grid">
          {shownList.map((a, i) => {
            const has = got(a)
            return (
              <button
                key={a.id}
                type="button"
                className={`mural__pin${has ? ' mural__pin--got' : ''}${fresh.has(a.id) ? ' mural__pin--new' : ''}${pick === a.id ? ' mural__pin--on' : ''}`}
                style={{ ['--tilt' as string]: `${((i * 37) % 9) - 4}deg` }}
                onClick={() => {
                  setPick(a.id)
                  play('tick')
                }}
                data-nosfx
              >
                <i className="mural__tack" aria-hidden="true" />
                <Medal a={a} locked={!has} size={58} />
                <span className="mural__name">{!has && a.hidden ? '???' : a.name}</span>
                {fresh.has(a.id) && <span className="mural__newtag">NOVO</span>}
              </button>
            )
          })}
        </div>
        {chosen && (
          <aside className={`mural__detail mural__detail--${chosen.tier}`}>
            <Medal a={chosen} locked={!chosenInfo} size={96} />
            <div>
              <span className="mural__detailtier">{TIER[chosen.tier].label} · {ACHIEVEMENT_CATEGORIES[chosen.category]}</span>
              <h3>{!chosenInfo && chosen.hidden ? 'Conquista secreta' : chosen.name}</h3>
              <p>{!chosenInfo && chosen.hidden ? 'Continue jogando. Algumas coisas só se descobrem por acaso.' : chosen.description}</p>
              {chosenInfo ? (
                <>
                  <p className="mural__vignette">“{chosen.vignette}”</p>
                  <p className="mural__when">Desbloqueada na partida {chosenInfo.run}, dia {chosenInfo.day} · {when(chosenInfo.at)}</p>
                </>
              ) : (
                <p className="mural__when">Ainda não desbloqueada.</p>
              )}
            </div>
          </aside>
        )}
      </section>
    </div>
  )
}
