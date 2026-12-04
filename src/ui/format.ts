export function formatMoney(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
}

export function itemImageUrl(image: string): string {
  return `${import.meta.env.BASE_URL}assets/items/${image}`
}

/** Scenes, characters, UI etc. live under public/assets/<group>/<name>.png. */
export function assetUrl(group: string, name: string): string {
  return `${import.meta.env.BASE_URL}assets/${group}/${name}.png`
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
}

/** How good the asking price is against the catalog price (green = buy, red = too expensive). */
export function dealOf(ask: number, table: number): { tone: 'good' | 'caution' | 'danger'; text: string } {
  const r = ask / Math.max(1, table)
  if (r <= 0.6) return { tone: 'good', text: 'Barganha' }
  if (r <= 0.85) return { tone: 'caution', text: 'Preço justo' }
  return { tone: 'danger', text: 'Caro' }
}
