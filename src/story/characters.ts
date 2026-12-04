import type { CharId, Face } from './engine'

export interface CharInfo {
  readonly name: string
  /** Portrait faces that exist in public/assets/characters (others fall back to neutral). */
  readonly faces: readonly Face[]
  /** Accent color of the name tag. */
  readonly color: string
}

export const CHARACTERS: Readonly<Record<CharId, CharInfo>> = {
  'tio-ze': { name: 'Tio Zé', faces: ['neutral', 'happy', 'angry', 'worried', 'surprised'], color: '#d98f4a' },
  'dona-marta': { name: 'Dona Marta', faces: ['neutral', 'happy', 'angry'], color: '#b98ad0' },
  'fiscal-moura': { name: 'Fiscal Moura', faces: ['neutral', 'happy', 'angry'], color: '#6fa0c8' },
  'rival-tigrao': { name: 'Tigrão', faces: ['neutral', 'happy', 'angry'], color: '#e0a83c' },
  player: { name: 'Você', faces: ['neutral', 'happy', 'angry', 'worried', 'surprised'], color: '#7fd0b8' },
}

/** Portrait file (without extension) for a character and face, falling back to neutral. */
export function portraitFile(who: CharId, face: Face = 'neutral'): string {
  const info = CHARACTERS[who]
  const usable = info.faces.includes(face) ? face : 'neutral'
  return `${who === 'rival-tigrao' ? 'rival-tigrao' : who}-${usable}`
}
