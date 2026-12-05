/**
 * Ambience mix: how loud each background layer is for a place and a time of day.
 * Pure (no WebAudio), so the engine just follows these numbers and tests can read them.
 */

export type AmbientPlace = 'garage' | 'shop' | 'gallery'
export type DayPart = 'day' | 'evening' | 'night'

export interface AmbientMix {
  /** Traffic and the street outside (filtered noise + a car passing now and then). */
  readonly street: number
  /** A small fan or, in the gallery, the air conditioning. */
  readonly fan: number
  /** AM radio, very low: hiss plus a faint tune. */
  readonly radio: number
  /** People talking far away (busy places). */
  readonly crowd: number
  readonly birds: number
  readonly crickets: number
}

export const SILENT: AmbientMix = { street: 0, fan: 0, radio: 0, crowd: 0, birds: 0, crickets: 0 }

/** Base levels per place, before the time of day. 0..1. */
const PLACE: Readonly<Record<AmbientPlace, Omit<AmbientMix, 'birds' | 'crickets'>>> = {
  // Garage door open to a quiet street, the fan Tio Zé never turns off, his radio on the shelf.
  garage: { street: 0.5, fan: 0.55, radio: 0.4, crowd: 0 },
  // Rua 7: more cars and passers-by, a smaller radio.
  shop: { street: 0.8, fan: 0.25, radio: 0.3, crowd: 0.2 },
  // Inside the gallery: air conditioning, people, barely any street.
  gallery: { street: 0.12, fan: 0.4, radio: 0.2, crowd: 0.7 },
}

/** Time of day: the street calms down at night, crickets take over, the radio feels louder. */
const PART: Readonly<Record<DayPart, { street: number; radio: number; crowd: number; birds: number; crickets: number }>> = {
  day: { street: 1, radio: 1, crowd: 1, birds: 0.6, crickets: 0 },
  evening: { street: 1.1, radio: 1, crowd: 1.1, birds: 0.15, crickets: 0.25 },
  night: { street: 0.4, radio: 1.25, crowd: 0.4, birds: 0, crickets: 0.8 },
}

const clamp = (v: number) => Math.max(0, Math.min(1, v))

/**
 * Mix for the moment. `place` null = not in the shop (menus, intro): silence.
 * `busy` (0..1, the part of the day's tension) fills the street and the crowd in the rushes.
 */
export function ambientMix(place: AmbientPlace | null, part: DayPart, busy = 0): AmbientMix {
  if (!place) return SILENT
  const p = PLACE[place]
  const t = PART[part]
  // Birds and crickets are outside: they reach you as much as the street does.
  const outdoors = Math.min(1, p.street / 0.5)
  return {
    street: clamp(p.street * t.street * (1 + 0.5 * busy)),
    fan: clamp(p.fan),
    radio: clamp(p.radio * t.radio * (1 - 0.4 * busy)),
    crowd: clamp((p.crowd + 0.25 * busy) * t.crowd * (1 + 0.6 * busy)),
    birds: clamp(t.birds * outdoors),
    crickets: clamp(t.crickets * outdoors),
  }
}
