import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { play } from '../audio'
import { useGameStore } from '../store/gameStore'
import { TUTORIAL } from '../store/tutorial'
import { assetUrl } from './format'
import { Picture } from './Picture'

/** A box in layout (UI) pixels inside the scaled .viewport. */
interface Box {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}
type Corner = 'tl' | 'tr' | 'bl' | 'br'

/** Tio Zé + his speech balloon, as one block in a corner of the screen. */
const SCENE_W = 640
/** Small screens (layout narrower than this) get a compact Tio Zé. */
const COMPACT_BELOW = 1500
const SCENE_W_SMALL = 500
const EDGE = 14
const PAD = 8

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

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return w > 0 && h > 0 ? w * h : 0
}

/** The corner where Tio Zé covers the least of what he is pointing at (bottom first: it reads like a dialogue box). */
function cornerFor(box: Box | null, view: Box, sceneH: number): { corner: Corner; at: Box } {
  const w = Math.min(view.w < COMPACT_BELOW ? SCENE_W_SMALL : SCENE_W, view.w - EDGE * 2)
  const spots: Record<Corner, Box> = {
    bl: { x: EDGE, y: view.h - sceneH - EDGE, w, h: sceneH },
    br: { x: view.w - w - EDGE, y: view.h - sceneH - EDGE, w, h: sceneH },
    tl: { x: EDGE, y: EDGE, w, h: sceneH },
    tr: { x: view.w - w - EDGE, y: EDGE, w, h: sceneH },
  }
  if (!box) return { corner: 'bl', at: { ...spots.bl, x: (view.w - w) / 2 } }
  const target = { x: box.x - PAD, y: box.y - PAD, w: box.w + PAD * 2, h: box.h + PAD * 2 }
  let best: Corner = 'bl'
  let bestCost = Infinity
  for (const c of ['bl', 'br', 'tl', 'tr'] as const) {
    // Tiny tie-break so the bottom wins when everything is equal.
    const cost = overlap(spots[c], target) + (c[0] === 't' ? 1 : 0)
    if (cost < bestCost) {
      bestCost = cost
      best = c
    }
  }
  return { corner: best, at: spots[best] }
}

/** Where the bouncing arrow over the target goes: above it, or below when it sits at the top. */
function pointerFor(box: Box): { left: number; top: number; down: boolean } {
  const down = box.y > 60
  const left = box.x + box.w / 2 - 16
  return down ? { left, top: box.y - PAD - 38, down } : { left, top: box.y + box.h + PAD + 6, down }
}

/**
 * Tio Zé's guided first day, as a layer OVER the game (nothing in the layout moves): the
 * screen dims except the element he talks about, a little arrow bounces over it, and he
 * stands in the corner that covers it the least, talking in a balloon. You can still click
 * the lit element (the dim is only paint). Minimize him any time; "Tutorial" brings him back.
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
  const [sceneH, setSceneH] = useState(260)
  const sceneRef = useRef<HTMLDivElement>(null)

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

  // The balloon's real height decides which corner fits (text length changes per step).
  useLayoutEffect(() => {
    const el = sceneRef.current
    if (!el) return
    const read = () => setSceneH((h) => (Math.abs(el.offsetHeight - h) > 2 ? el.offsetHeight : h))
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

  const last = stepIndex === TUTORIAL.length - 1
  // With a dialog open over the shop, Tio Zé steps back behind it and points at nothing.
  const box = modal ? null : (geo?.box ?? null)
  const spot = geo ? cornerFor(box, geo.view, sceneH) : null
  const pointer = box ? pointerFor(box) : null
  // Explaining: a deeper dim. Doing (a step with a goal): lighter, so the game stays readable.
  const doing = Boolean(step.done)

  return (
    <div className={`coachlayer${modal ? ' coachlayer--behind' : ''}${doing ? ' coachlayer--doing' : ''}`}>
      {box ? (
        <div className="coach-hole" aria-hidden="true" style={{ left: box.x - PAD, top: box.y - PAD, width: box.w + PAD * 2, height: box.h + PAD * 2 }} />
      ) : (
        <div className="coach-dim" aria-hidden="true" />
      )}
      {pointer && <div className={`coach-pointer${pointer.down ? '' : ' coach-pointer--up'}`} aria-hidden="true" style={{ left: pointer.left, top: pointer.top }} />}
      <div
        ref={sceneRef}
        key={step.id}
        className={`coach coach--${spot?.corner ?? 'bl'}${geo && geo.view.w < COMPACT_BELOW ? ' coach--compact' : ''}`}
        role="dialog"
        aria-label={`Tutorial: ${step.title}`}
        style={spot ? { left: spot.at.x, top: spot.at.y, width: spot.at.w } : { visibility: 'hidden', width: SCENE_W }}
      >
        <Picture className="coach__tio" src={assetUrl('characters', `tio-ze-${step.face}`)} alt="Tio Zé" category="Tio Zé" />
        <div className="coach__balloon">
          <div className="coach__head">
            <div className="coach__title">
              <span className="coach__who">Tio Zé · passo {stepIndex + 1} de {TUTORIAL.length}</span>
              <b>{step.title}</b>
            </div>
            <button type="button" className="coach__min" onClick={() => setSmall(true)} aria-label="Minimizar" data-tip="Esconder o Tio Zé no cantinho">_</button>
          </div>
          <p className="coach__text">{rich(step.text)}</p>
          {step.why && (
            <p className="coach__why">
              <span className="coach__whylabel">Por quê?</span> {step.why}
            </p>
          )}
          {doing && <p className="coach__todo">Faça isso na parte acesa da tela e eu continuo sozinho.</p>}
          <div className="coach__foot">
            {!last && (
              <button type="button" className="coach__skip" onClick={skip}>
                Pular o tutorial
              </button>
            )}
            <span className="coach__spacer" />
            {stepIndex > 0 && (
              <button type="button" className="btn btn--small" onClick={back}>
                Voltar
              </button>
            )}
            <button type="button" className={`btn btn--small${doing ? '' : ' btn--primary'}`} onClick={last ? skip : next}>
              {last ? 'Bora!' : doing ? 'Já entendi' : 'Próximo'}
            </button>
          </div>
        </div>
      </div>
    </div>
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
