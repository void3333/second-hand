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
