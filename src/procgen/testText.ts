import { expect } from 'vitest'

export function expectCleanText(text: string): void {
  expect(text).not.toMatch(/[{}#]| {2}|\b(?:Sony|Nintendo|Philips|Panasonic|Gradiente|Samsung|Microsoft|Apple|Sega|Atari|Motorola|Nokia|PlayStation|Ferrari|Volkswagen)\b/iu)
}
