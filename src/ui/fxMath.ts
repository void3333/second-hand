import type { Tier } from '../store/settings'

/** Maximum live particles per quality tier (low draws floating text only). */
export const PARTICLE_CAP: Readonly<Record<Tier, number>> = { low: 0, medium: 60, high: 180 }

/** How many particles a burst of `base` really spawns on this tier. */
export function burstCount(base: number, tier: Tier): number {
  if (tier === 'low') return 0
  return tier === 'medium' ? Math.ceil(base / 2) : base
}

/** Money text for a sale/purchase: "+R$ 42" / "-R$ 7". */
export function signedMoney(value: number): string {
  const sign = value < 0 ? '-' : '+'
  return `${sign}R$ ${Math.abs(Math.round(value)).toLocaleString('pt-BR')}`
}
