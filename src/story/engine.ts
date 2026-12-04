import type { GameState } from '../sim'
import type { Weather } from '../sim'

/**
 * Visual-novel engine: pure functions over plain data, so scenes are easy to write and test.
 * A scene is a list of steps; a step is a line of dialogue or a choice with its own reply lines.
 */
export type CharId = 'tio-ze' | 'dona-marta' | 'fiscal-moura' | 'rival-tigrao' | 'player'
export type Face = 'neutral' | 'happy' | 'angry' | 'worried' | 'surprised'

export interface StoryCtx {
  readonly game: GameState
  readonly flags: ReadonlySet<string>
  readonly weather: Weather
  /** Career rank index (see sim/rank.ts). */
  readonly rank: number
  /** How much each person likes you (0-100). */
  readonly affinity: Readonly<Record<string, number>>
}

export interface Effect {
  readonly money?: number
  readonly reputation?: number
  readonly heat?: number
}

export interface Line {
  /** Who talks. 'narrator' has no portrait. */
  readonly who: CharId | 'narrator'
  readonly face?: Face
  readonly text: string | ((c: StoryCtx) => string)
  /** How the balloon looks: normal speech, a shout (spiky), a thought (cloud) or a whisper. */
  readonly kind?: 'say' | 'shout' | 'think' | 'whisper'
  /** Skipped when false (lets one scene adapt to the player's earlier choices). */
  readonly when?: (c: StoryCtx) => boolean
}

export interface Choice {
  readonly text: string
  readonly flag?: string
  readonly effect?: Effect
  readonly reply: readonly Line[]
}

export type Step = Line | { readonly choice: readonly Choice[] }

export interface Scene {
  readonly id: string
  readonly chapter: string
  readonly title: string
  /** Full-screen scene art instead of the dimmed game (for the big moments). */
  readonly bg?: string
  readonly when: (c: StoryCtx) => boolean
  readonly steps: readonly Step[]
  /** Flags set when the scene ends, and an effect applied at the end. */
  readonly flags?: readonly string[]
  readonly effect?: Effect
  /** Affinity gained when the scene ends. */
  readonly affinity?: { readonly who: CharId; readonly amount: number }
}

/** Where the player is inside a scene (serializable, so a reload resumes it). */
export interface Dialog {
  readonly sceneId: string
  readonly index: number
  /** Index of the chosen option while its reply plays, else null. */
  readonly branch: number | null
  readonly bi: number
}

export type Current =
  | { readonly kind: 'line'; readonly line: Line }
  | { readonly kind: 'choice'; readonly choices: readonly Choice[] }

export function isChoice(step: Step): step is { readonly choice: readonly Choice[] } {
  return 'choice' in step
}

export function lineText(line: Line, ctx: StoryCtx): string {
  return typeof line.text === 'function' ? line.text(ctx) : line.text
}

export function startDialog(scene: Scene, ctx: StoryCtx): Dialog | null {
  return normalize(scene, { sceneId: scene.id, index: 0, branch: null, bi: 0 }, ctx)
}

function rawCurrent(scene: Scene, d: Dialog): Current | null {
  if (d.branch !== null) {
    const step = scene.steps[d.index]
    if (!step || !isChoice(step)) return null
    const line = step.choice[d.branch]?.reply[d.bi]
    return line ? { kind: 'line', line } : null
  }
  const step = scene.steps[d.index]
  if (!step) return null
  return isChoice(step) ? { kind: 'choice', choices: step.choice } : { kind: 'line', line: step }
}

/** Moves forward over lines whose condition is false and over finished replies. Null = scene over. */
function normalize(scene: Scene, start: Dialog, ctx: StoryCtx): Dialog | null {
  let d = start
  for (let guard = 0; guard < 400; guard++) {
    const cur = rawCurrent(scene, d)
    if (!cur) {
      if (d.branch !== null) {
        d = { ...d, index: d.index + 1, branch: null, bi: 0 }
        continue
      }
      return null
    }
    if (cur.kind === 'line' && cur.line.when && !cur.line.when(ctx)) {
      d = d.branch !== null ? { ...d, bi: d.bi + 1 } : { ...d, index: d.index + 1 }
      continue
    }
    return d
  }
  return null
}

export function currentOf(scene: Scene, d: Dialog): Current | null {
  return rawCurrent(scene, d)
}

/** After a line is read: the next position, or null when the scene is over. */
export function advance(scene: Scene, d: Dialog, ctx: StoryCtx): Dialog | null {
  const next = d.branch !== null ? { ...d, bi: d.bi + 1 } : { ...d, index: d.index + 1 }
  return normalize(scene, next, ctx)
}

/** Picks option `i` of the current choice. */
export function choose(scene: Scene, d: Dialog, i: number, ctx: StoryCtx): { dialog: Dialog | null; choice: Choice } | null {
  const step = scene.steps[d.index]
  if (!step || !isChoice(step)) return null
  const choice = step.choice[i]
  if (!choice) return null
  return { choice, dialog: normalize(scene, { ...d, branch: i, bi: 0 }, ctx) }
}

/** First scene (in list order) that has not been seen and whose condition holds. */
export function pickScene(scenes: readonly Scene[], ctx: StoryCtx, seen: ReadonlySet<string>): Scene | undefined {
  return scenes.find((s) => !seen.has(s.id) && s.when(ctx))
}
