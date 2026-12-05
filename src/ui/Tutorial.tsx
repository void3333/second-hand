import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { play } from '../audio'
import { useGameStore } from '../store/gameStore'
import { TUTORIAL } from '../store/tutorial'
import { assetUrl } from './format'
import { Picture } from './Picture'

/** Target box and card spot, in layout (UI) pixels inside the scaled .viewport. */
interface Box {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}
type Side = 'right' | 'left' | 'below' | 'above' | 'free'

const CARD_W = 360
const GAP = 18
const PAD = 6

/** "**Aceitar**" → <b>Aceitar</b>: the words to click stand out. */
function rich(text: string): ReactNode {
  return text.split('**').map((part, i) => (i % 2 ? <b key={i} className="coach__key">{part}</b> : <Fragment key={i}>{part}</Fragment>))
}

function measure(selector: string | undefined): { box: Box | null; view: Box } {
  const vp = document.querySelector('.viewport')
  const vr = vp?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
  const z = vp && vp instanceof HTMLElement && vp.offsetWidth ? vr.width / vp.offsetWidth : 1
  const view = { x: 0, y: 0, w: vr.width / z, h: vr.height / z }
  if (!selector) return { box: null, view }
  const el = document.querySelector(selector)
  if (!el) return { box: null, view }
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return { box: null, view }
  return { box: { x: (r.left - vr.left) / z, y: (r.top - vr.top) / z, w: r.width / z, h: r.height / z }, view }
}

/** Puts the card next to the target, on the side with room, never on top of it. */
function place(box: Box | null, view: Box, cardH: number): { x: number; y: number; side: Side; arrow: number } {
  const clampX = (x: number) => Math.max(8, Math.min(view.w - CARD_W - 8, x))
  const clampY = (y: number) => Math.max(8, Math.min(view.h - cardH - 8, y))
  if (!box) return { x: clampX((view.w - CARD_W) / 2), y: clampY(view.h - cardH - 96), side: 'free', arrow: 0 }
  const cy = box.y + box.h / 2
  const cx = box.x + box.w / 2
  const topBar = box.y + box.h < view.h * 0.22
  if (topBar && box.y + box.h + GAP + cardH <= view.h - 8) {
    const x = clampX(cx - CARD_W / 2)
    return { x, y: box.y + box.h + GAP, side: 'below', arrow: Math.max(18, Math.min(CARD_W - 18, cx - x)) }
  }
  if (box.x + box.w + GAP + CARD_W <= view.w - 8) {
    const y = clampY(cy - cardH / 2)
    return { x: box.x + box.w + GAP, y, side: 'right', arrow: Math.max(18, Math.min(cardH - 18, cy - y)) }
  }
  if (box.x - GAP - CARD_W >= 8) {
    const y = clampY(cy - cardH / 2)
    return { x: box.x - GAP - CARD_W, y, side: 'left', arrow: Math.max(18, Math.min(cardH - 18, cy - y)) }
  }
  if (box.y + box.h + GAP + cardH <= view.h - 8) {
    const x = clampX(cx - CARD_W / 2)
    return { x, y: box.y + box.h + GAP, side: 'below', arrow: Math.max(18, Math.min(CARD_W - 18, cx - x)) }
  }
  if (box.y - GAP - cardH >= 8) {
    const x = clampX(cx - CARD_W / 2)
    return { x, y: box.y - GAP - cardH, side: 'above', arrow: Math.max(18, Math.min(CARD_W - 18, cx - x)) }
  }
  // Big target (a whole panel): sit in the corner farthest from its center, over its edge.
  const x = cx > view.w / 2 ? 12 : view.w - CARD_W - 12
  return { x, y: clampY(view.h - cardH - 96), side: 'free', arrow: 0 }
}

/** Where the little arrow sits: on the card's edge facing the target (26 px triangle). */
function arrowStyle(pos: { x: number; y: number; side: Side; arrow: number }, cardH: number): { left: number; top: number } {
  switch (pos.side) {
    case 'right': return { left: pos.x - 26, top: pos.y + pos.arrow - 13 }
    case 'left': return { left: pos.x + CARD_W, top: pos.y + pos.arrow - 13 }
    case 'below': return { left: pos.x + pos.arrow - 13, top: pos.y - 26 }
    default: return { left: pos.x + pos.arrow - 13, top: pos.y + cardH }
  }
}

/**
 * Tio Zé's guided first day. He points at the real element (a blinking frame around it and an
 * arrow from his card), tells you what to click and why, and never covers what he is pointing
 * at. Minimize him any time; reopen with the "Tutorial" button.
 */
export function Tutorial() {
  const on = useGameStore((s) => s.tutorialOn)
  const stepIndex = useGameStore((s) => s.tutorialStep)
  const next = useGameStore((s) => s.tutorialNext)
  const back = useGameStore((s) => s.tutorialBack)
  const skip = useGameStore((s) => s.tutorialSkip)
  const modal = useGameStore((s) => s.modal)
  const step = TUTORIAL[stepIndex]
  const [small, setSmall] = useState(false)
  const [geo, setGeo] = useState<{ box: Box | null; view: Box } | null>(null)
  const [cardH, setCardH] = useState(220)
  const cardRef = useRef<HTMLDivElement>(null)

  // Follow the target: panels move and resize while you play.
  useEffect(() => {
    if (!on || !step || small) return
    let last = ''
    const tick = () => {
      const m = measure(step.target)
      const key = JSON.stringify(m)
      if (key !== last) {
        last = key
        setGeo(m)
      }
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => clearInterval(id)
  }, [on, step, small])

  // The card's real height decides where it fits (text length changes per step).
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const read = () => setCardH((h) => (Math.abs(el.offsetHeight - h) > 2 ? el.offsetHeight : h))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [on, step, small])

  useEffect(() => {
    if (on && step) play('page')
  }, [on, step])

  if (!on || !step) return null

  if (small) {
    return (
      <button type="button" className="coach-chip" onClick={() => setSmall(false)} aria-label="Mostrar a dica do Tio Zé">
        <Picture className="coach-chip__face" src={assetUrl('characters', `tio-ze-${step.face}`)} alt="" category="Tio Zé" />
        <span>Tio Zé · {step.title}</span>
      </button>
    )
  }

  const pos = geo ? place(geo.box, geo.view, cardH) : null
  const last = stepIndex === TUTORIAL.length - 1
  const box = geo?.box
  // With a dialog open over the shop, only the card stays (nothing to point at under it).
  const pointing = Boolean(box) && !modal

  return (
    <>
      {pointing && box && (
        <div className="coach-ring" aria-hidden="true" style={{ left: box.x - PAD, top: box.y - PAD, width: box.w + PAD * 2, height: box.h + PAD * 2 }} />
      )}
      {pointing && pos && pos.side !== 'free' && (
        <div className={`coach-arrow coach-arrow--${pos.side}`} aria-hidden="true" style={arrowStyle(pos, cardH)} />
      )}
      <div
        ref={cardRef}
        className={`coach window coach--${pointing && pos ? pos.side : 'free'}${modal ? ' coach--behind' : ''}`}
        role="dialog"
        aria-label={`Tutorial: ${step.title}`}
        style={pos ? { left: pos.x, top: pos.y, width: CARD_W } : { visibility: 'hidden', width: CARD_W }}
      >
        <div className="coach__head">
          <Picture className="coach__face" src={assetUrl('characters', `tio-ze-${step.face}`)} alt="Tio Zé" category="Tio Zé" />
          <div className="coach__title">
            <span className="coach__who">Tio Zé ensina</span>
            <b>{step.title}</b>
          </div>
          <button type="button" className="coach__min" onClick={() => setSmall(true)} aria-label="Minimizar" data-tip="Minimizar (a dica fica no cantinho)">_</button>
        </div>
        <p className="coach__text">{rich(step.text)}</p>
        {step.why && (
          <p className="coach__why">
            <span className="coach__whylabel">Por quê?</span> {step.why}
          </p>
        )}
        {step.done && <p className="coach__todo">Faça isso no jogo e eu continuo sozinho.</p>}
        <div className="coach__foot">
          <span className="coach__dots" aria-label={`Passo ${stepIndex + 1} de ${TUTORIAL.length}`}>
            {TUTORIAL.map((t, i) => (
              <i key={t.id} className={i < stepIndex ? 'coach__dot coach__dot--done' : i === stepIndex ? 'coach__dot coach__dot--on' : 'coach__dot'} />
            ))}
          </span>
          {stepIndex > 0 && (
            <button type="button" className="btn btn--small" onClick={back}>
              Voltar
            </button>
          )}
          <button type="button" className={`btn btn--small${step.done ? '' : ' btn--primary'}`} onClick={last ? skip : next}>
            {last ? 'Bora!' : step.done ? 'Já entendi' : 'Próximo'}
          </button>
        </div>
        {!last && (
          <button type="button" className="coach__skip" onClick={skip}>
            Pular o tutorial
          </button>
        )}
      </div>
    </>
  )
}

/** Reopens the tutorial (in the bottom bar, when it is closed). */
export function TutorialButton() {
  const on = useGameStore((s) => s.tutorialOn)
  const restart = useGameStore((s) => s.tutorialRestart)
  if (on) return null
  return (
    <button type="button" className="btn btn--small" onClick={restart} data-tip="Rever o tutorial do Tio Zé">
      Tutorial
    </button>
  )
}
