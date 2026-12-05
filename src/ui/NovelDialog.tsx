import { useEffect } from 'react'
import { play, voicePitch } from '../audio'
import { rankIndex, weatherOf } from '../sim'
import { useGameStore } from '../store/gameStore'
import { CHARACTERS, portraitFile } from '../story/characters'
import { currentOf, lineText, renderText } from '../story/engine'
import { ENCOUNTER_SCENES, FOLLOWUP_SCENES } from '../story/encounters'
import { CAST, residentPortrait, typePortrait } from '../store/residents'
import type { StoryCtx } from '../story/engine'
import { CHATS } from '../story/lives'
import { SCENES } from '../story/scenes'
import { assetUrl } from './format'
import { Picture } from './Picture'
import { SceneBackdrop } from './SceneBackdrop'
import { SpeechBalloon } from './SpeechBalloon'
import { useTypewriter } from './useTypewriter'


/**
 * Visual-novel layer: the speaker's portrait, a balloon with the line, and choices.
 * Click / Enter / Space advances, number keys pick a choice, Esc skips the scene.
 */
export function NovelDialog() {
  const dialog = useGameStore((s) => s.dialog)
  const game = useGameStore((s) => s.game)
  const flagsList = useGameStore((s) => s.story.flags)
  const advance = useGameStore((s) => s.advanceDialog)
  const choose = useGameStore((s) => s.chooseDialog)
  const skip = useGameStore((s) => s.skipDialog)

  const scene = dialog
    ? (SCENES.find((s) => s.id === dialog.sceneId) ??
      CHATS.find((s) => s.id === dialog.sceneId) ??
      ENCOUNTER_SCENES.find((s) => s.id === dialog.sceneId) ??
      FOLLOWUP_SCENES.find((s) => s.id === dialog.sceneId))
    : undefined
  const vars = dialog?.vars
  const guest = dialog?.guest ? CAST.find((r) => r.id === dialog.guest) : undefined
  const affinity = useGameStore((s) => s.story.affinity)
  const ctx: StoryCtx = { game, flags: new Set(flagsList), weather: weatherOf(game.day), rank: rankIndex(game), affinity }
  const cur = scene && dialog ? currentOf(scene, dialog) : null
  const line = cur?.kind === 'line' ? cur.line : null
  const text = line ? renderText(lineText(line, ctx), vars) : ''
  const { shown, done, skip: finishTyping } = useTypewriter(text)
  // Each speaker murmurs at their own pitch when a line starts (the narrator stays silent).
  const speaker = line?.who ?? 'narrator'
  useEffect(() => {
    if (!text || speaker === 'narrator') return
    play('voice', voicePitch(speaker))
  }, [text, speaker])
  const choices = cur?.kind === 'choice' ? cur.choices : null

  useEffect(() => {
    if (!dialog) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') skip()
      else if (choices && /^[1-9]$/.test(e.key)) choose(Number(e.key) - 1)
      else if (!choices && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        if (done) advance()
        else finishTyping()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!scene || !dialog || !cur) return null
  const who = line?.who ?? 'narrator'
  const info =
    who === 'narrator'
      ? null
      : who === 'guest'
        ? { name: guest?.name ?? vars?.nome ?? 'Morador', color: '#45675f' }
        : CHARACTERS[who]
  const face = line?.face ?? 'neutral'
  const left = who === 'player'
  const kind = line?.kind ?? 'say'

  return (
    <div className="novel" role="dialog" aria-label={scene.title} onClick={() => !choices && (done ? advance() : finishTyping())}>
      {scene.bg && <SceneBackdrop soft src={assetUrl('scenes', scene.bg)} fixed />}
      <div className="novel__shade" />
      <ChapterCard key={scene.id} chapter={renderText(scene.chapter, vars)} title={renderText(scene.title, vars)} />
      <button type="button" className="btn btn--small novel__skip" onClick={(e) => { e.stopPropagation(); skip() }}>
        Pular cena (Esc)
      </button>

      {info && who !== 'narrator' && (
        <div key={`${who}-${face}-${dialog.index}-${dialog.bi}`} className={`novel__portrait novel__portrait--${left ? 'left' : 'right'} face--${face}`}>
          <span className="novel__fx" aria-hidden="true" />
          {who === 'guest' ? (
            <Picture
              className="novel__img"
              src={guest ? assetUrl('characters/cast', residentPortrait(guest, guestFace(face))) : assetUrl('characters', typePortrait(vars?.type ?? 'haggler', null, guestFace(face)))}
              fallback={assetUrl('characters', typePortrait(vars?.type ?? 'haggler', guest ?? null, guestFace(face)))}
              alt={info.name}
              category={info.name}
            />
          ) : (
            <Picture className="novel__img" src={assetUrl('characters', portraitFile(who, face))} alt={info.name} category={info.name} />
          )}
        </div>
      )}

      <div className={`novel__stage novel__stage--${left ? 'left' : who === 'narrator' ? 'center' : 'right'}`}>
        {info && (
          <span className="novel__name" style={{ background: info.color }}>
            {info.name}
          </span>
        )}
        {line && (
          <SpeechBalloon kind={who === 'narrator' ? 'whisper' : kind} tail={who === 'narrator' ? 'none' : left ? 'left' : 'right'} className={who === 'narrator' ? 'balloon--narrator' : ''}>
            <p className="novel__text">
              {shown}
              {!done && <span className="intro__caret" aria-hidden="true">▌</span>}
            </p>
            {done && <span className="novel__next" aria-hidden="true">▼</span>}
          </SpeechBalloon>
        )}
        {choices && (
          <div className="novel__choices" onClick={(e) => e.stopPropagation()}>
            {choices.map((c, i) => (
              <button key={i} type="button" className="btn novel__choice" onClick={() => choose(i)}>
                <b>{i + 1}</b> {renderText(c.text, vars)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** Residents have three faces: surprise reads as happy, worry as neutral. */
function guestFace(face: string): 'neutral' | 'happy' | 'angry' {
  return face === 'happy' || face === 'surprised' ? 'happy' : face === 'angry' ? 'angry' : 'neutral'
}

/**
 * Chapter card: a VHS tape label stuck on the screen ("CAP. 1", the month on a strip, the title
 * in big letters). Readable on any backdrop: it is an opaque label, not loose text.
 */
function ChapterCard({ chapter, title }: { readonly chapter: string; readonly title: string }) {
  const m = /^Capítulo\s+(\d+)\s*·\s*(.+)$/.exec(chapter)
  return (
    <div className="novel__chapter" aria-label={`${chapter}: ${title}`}>
      <span className="novel__chapnum" aria-hidden="true">
        {m ? (
          <>
            <small>cap.</small>
            {m[1]}
          </>
        ) : (
          '✎'
        )}
      </span>
      <span className="novel__chaptext">
        <small>{m ? m[2] : chapter}</small>
        <b>{title}</b>
      </span>
    </div>
  )
}
