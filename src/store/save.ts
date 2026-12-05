import type { Buyer, Finding, GameState, Negotiation, SellerOffer } from '../sim'

const KEY = 'second-hand-save'
export const SAVE_VERSION = 1

/** Everything needed to resume a run. */
export interface SaveData {
  readonly game: GameState
  readonly sellers: readonly SellerOffer[]
  readonly negotiation: Negotiation | null
  readonly buyers: readonly Buyer[]
  readonly bids: Readonly<Record<string, number>>
  readonly findings: Readonly<Record<string, Finding>>
  readonly log: readonly { readonly id: number; readonly text: string }[]
  readonly news: readonly string[]
  readonly modal: null
  readonly nightDone: boolean
  readonly ending: null
  readonly tutorialStep: number
  readonly tutorialOn: boolean
  /** Story progress (optional: old saves do not have it). */
  readonly story?: { readonly seen: readonly string[]; readonly flags: readonly string[]; readonly affinity?: Readonly<Record<string, number>> }
}

interface Envelope {
  readonly version: number
  readonly data: SaveData
}

function isSaveData(value: unknown): value is SaveData {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  const g = v.game as Record<string, unknown> | undefined
  return (
    typeof g === 'object' &&
    g !== null &&
    typeof g.day === 'number' &&
    typeof g.money === 'number' &&
    Array.isArray(g.stock) &&
    Array.isArray(v.sellers) &&
    Array.isArray(v.buyers) &&
    typeof v.tutorialStep === 'number'
  )
}

export function writeSave(data: SaveData): void {
  try {
    const envelope: Envelope = { version: SAVE_VERSION, data }
    localStorage.setItem(KEY, JSON.stringify(envelope))
  } catch {
    // Storage full or blocked: the game still works, it just will not resume.
  }
}

/** A corrupt or old-version save is ignored (null) instead of breaking the game. */
export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const envelope = JSON.parse(raw) as Partial<Envelope>
    if (envelope.version !== SAVE_VERSION || !isSaveData(envelope.data)) return null
    return envelope.data
  } catch {
    return null
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

// ---- sessão: em que tela o jogador está (sobrevive a F5, fechar a aba, etc.) ----

const SESSION_KEY = 'second-hand-session'

export type ResumeScreen = 'title' | 'intro' | 'playing' | 'ended'

/** Where the player was. The game itself lives in SaveData; this is the "which screen" part. */
export interface SessionData {
  readonly screen: ResumeScreen
  readonly modal: 'shop' | 'night' | 'news' | 'summary' | 'mail' | null
  readonly summary: unknown
  readonly dayMark: unknown
  /** Scene being played (so F5 does not skip a conversation). */
  readonly dialog: unknown
  readonly introIndex: number
  readonly ending: string | null
  /** Final state of a finished run (so the ending screen can be shown again). */
  readonly endGame: GameState | null
  /** In-game clock (minutes), so the hour is not reset by a reload. */
  readonly minutes: number | null
}

export function writeSession(data: SessionData): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ version: SAVE_VERSION, data }))
  } catch {
    // ignore: the game still works, it just will not remember the screen
  }
}

const SCREENS: readonly string[] = ['title', 'intro', 'playing', 'ended']
const MODALS: readonly string[] = ['shop', 'night', 'news', 'summary', 'mail']

export function loadSession(): SessionData | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const env = JSON.parse(raw) as { version?: number; data?: Partial<SessionData> }
    const d = env.data
    if (env.version !== SAVE_VERSION || !d || typeof d.screen !== 'string' || !SCREENS.includes(d.screen)) return null
    return {
      screen: d.screen as ResumeScreen,
      modal: typeof d.modal === 'string' && MODALS.includes(d.modal) ? d.modal : null,
      summary: d.summary ?? null,
      dayMark: d.dayMark ?? null,
      dialog: d.dialog ?? null,
      introIndex: typeof d.introIndex === 'number' && d.introIndex >= 0 ? Math.floor(d.introIndex) : 0,
      ending: typeof d.ending === 'string' ? d.ending : null,
      endGame: d.endGame && typeof d.endGame === 'object' ? (d.endGame as GameState) : null,
      minutes: typeof d.minutes === 'number' ? d.minutes : null,
    }
  } catch {
    return null
  }
}

/**
 * Which screen to open on load. A screen that needs data (playing needs a save,
 * ended needs the final state) falls back to the title when that data is missing.
 */
export function resolveResume(session: SessionData | null, save: SaveData | null, introLength: number): SessionData & { screen: ResumeScreen } {
  const title: SessionData = { screen: 'title', modal: null, summary: null, dayMark: null, dialog: null, introIndex: 0, ending: null, endGame: null, minutes: null }
  if (!session) return title
  if (session.screen === 'playing') {
    if (!save) return title
    const modal = session.modal === 'summary' && !session.summary ? null : session.modal
    return { ...session, modal }
  }
  if (session.screen === 'intro') return { ...session, modal: null, introIndex: Math.min(session.introIndex, Math.max(0, introLength - 1)) }
  if (session.screen === 'ended') return session.ending && session.endGame ? { ...session, modal: null } : title
  return title
}
