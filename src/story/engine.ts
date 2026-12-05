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
  /** Day each scheduled follow-up scene is due (see Choice.schedule). */
  readonly due?: Readonly<Record<string, number>>
}

export interface Effect {
  readonly money?: number
  readonly reputation?: number
  readonly heat?: number
  /** A free unit of this rarity lands on the shelf (a present, an inheritance, a "leftover"). */
  readonly gift?: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
}

/** What a choice does to the deal on the table with the guest (seller at the counter or customer). */
export interface Deal {
  /** Multiplies the seller's asking price (0.5 = half). */
  readonly ask?: number
  /** Multiplies the most the customer will pay. */
  readonly max?: number
  /** The guest walks away. */
  readonly leave?: boolean
}

export interface Line {
  /** Who talks. 'narrator' has no portrait; 'guest' is the resident you are dealing with. */
  readonly who: CharId | 'narrator' | 'guest'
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
  /** Changes the deal on the table (encounters at the counter or with a customer). */
  readonly deal?: Deal
  /** Plays a follow-up scene some days later (consequences). */
  readonly schedule?: { readonly scene: string; readonly inDays: number }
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
  /** Resident id playing 'guest' lines (encounters). */
  readonly guest?: string
  /** Text placeholders: {nome}, {item}, {preco}, {tabela}... */
  readonly vars?: Readonly<Record<string, string>>
  /** Whose deal the choices change. */
  readonly target?: { readonly kind: 'seller' } | { readonly kind: 'buyer'; readonly id: string }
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

/**
 * Fills a line for the screen: {nome}, {item}... from the dialog's vars, and {a|b|c}
 * alternatives picked by the seed var (same dialog, same pick; another day, another pick).
 */
export function renderText(text: string, vars: Readonly<Record<string, string>> = {}): string {
  let n = 0
  const seed = Number(vars.seed ?? 0)
  return text.replace(/{([^{}]+)}/g, (whole, body: string) => {
    if (body.includes('|')) {
      const opts = body.split('|')
      n += 1
      let h = Math.imul(seed + n * 977, 2654435761) >>> 0
      h = (h ^ (h >>> 13)) >>> 0
      return opts[h % opts.length] ?? opts[0] ?? ''
    }
    return vars[body] ?? whole
  })
}
