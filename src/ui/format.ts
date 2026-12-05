export function formatMoney(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
}

/** Groups that have a light copy in public/assets/web (made by scripts/optimize-web.mjs). */
const WEB_EXT: Readonly<Record<string, string>> = { scenes: 'jpg', characters: 'png', 'characters/cast': 'png', items: 'png', fx: 'png' }

export function itemImageUrl(image: string): string {
  return `${import.meta.env.BASE_URL}assets/web/items/${image}`
}

/** Scenes, characters, UI etc. live under public/assets/<group>/<name>.png. */
export function assetUrl(group: string, name: string): string {
  const ext = WEB_EXT[group]
  return ext ? `${import.meta.env.BASE_URL}assets/web/${group}/${name}.${ext}` : `${import.meta.env.BASE_URL}assets/${group}/${name}.png`
}

/** The softly blurred copy of a scene (for backgrounds behind the interface). */
export function softScene(src: string): string {
  return src.replace('/assets/web/scenes/', '/assets/web/scenes-soft/')
}

/** The full-size original of a light copy (dev only: the build removes originals). */
export function originalOf(src: string): string {
  return src.replace('/assets/web/', '/assets/').replace(/.jpg$/, '.png')
}

export const CATEGORY_LABEL: Record<string, string> = {
  audio: 'Áudio',
  video: 'Vídeo',
  games: 'Games',
  phones: 'Telefones',
  computing: 'Informática',
  photo: 'Foto',
  office: 'Escritório',
  toys: 'Brinquedos',
  tools: 'Ferramentas',
  home: 'Casa',
  music: 'Música',
  car: 'Carro',
}

export const RARITY_LABEL: Record<string, string> = {
  common: 'comum',
  uncommon: 'incomum',
  rare: 'raro',
  epic: 'épico',
  legendary: 'lendário',
}

/** How good the asking price is against the catalog price (green = buy, red = too expensive). */
export function dealOf(ask: number, table: number): { tone: 'good' | 'caution' | 'danger'; text: string } {
  const r = ask / Math.max(1, table)
  if (r <= 0.6) return { tone: 'good', text: 'Barganha' }
  if (r <= 0.85) return { tone: 'caution', text: 'Preço justo' }
  return { tone: 'danger', text: 'Caro' }
}
