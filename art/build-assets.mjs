// Gera art/assets.json: o catálogo de TODA a arte que não é item (cenários, camadas,
// personagens, UI, props, texturas, efeitos). Cada entrada é um "lote" = uma imagem
// gerada no chat; o lote pode ter vários assets (uma folha) que o fatiador separa.
//
// Uso: node art/build-assets.mjs   (sobrescreve art/assets.json)

import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildCast } from './build-cast.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Grupos (abas do painel). dir = pasta em public/assets/. */
export const GROUPS = {
  scenes: { label: 'Cenários', dir: 'scenes' },
  layers: { label: 'Camadas', dir: 'layers' },
  characters: { label: 'Personagens', dir: 'characters' },
  ui: { label: 'UI', dir: 'ui' },
  props: { label: 'Props', dir: 'props' },
  textures: { label: 'Texturas', dir: 'textures' },
  fx: { label: 'Efeitos', dir: 'fx' },
  cast: { label: 'Elenco (moradores)', dir: 'characters/cast' },
}

const batches = []
let counters = {}
function add(group, batch) {
  counters[group] = (counters[group] ?? 0) + 1
  const id = `${group}-${String(counters[group]).padStart(2, '0')}`
  batches.push({ id, group, ...batch })
}

/** Folha de objetos soltos em fundo magenta (UI, props, retratos). */
function sheet(group, title, items, { cols, rows = 1, max = 512 } = {}) {
  add(group, {
    mode: 'keyed',
    title,
    names: items.map((i) => i[0]),
    subjects: items.map((i) => i[1]),
    layout: { cols: cols ?? items.length, rows },
    max,
  })
}

/** Quadros de animação em grade igual. */
function frames(title, prefix, count, subject, { cols = count, rows = 1, max = 256, direction = '' } = {}) {
  add('fx', {
    mode: 'frames',
    title,
    names: Array.from({ length: count }, (_, i) => `${prefix}-${String(i + 1).padStart(2, '0')}`),
    subjects: [subject],
    layout: { cols, rows },
    max,
    direction,
  })
}

// ---------------------------------------------------------------- Cenários (16:9)
const SCENES = [
  ['garage-day', 'interior of a cramped suburban garage turned into a used electronics shop in daylight: roll-up door half open with sunlight, a plain wooden counter, shelves with old gadgets, a workbench with tools, cardboard boxes, a dusty concrete floor'],
  ['garage-night', 'the same cramped garage electronics shop at night: a single hanging bulb, blue moonlight through the window, long dark corners, shelves of gadgets'],
  ['shop-day', 'interior of a small street-corner used electronics shop in daylight: glass display counter, wall shelves full of old TVs and radios, a cash register area, a front window with the street outside, tiled floor'],
  ['shop-night', 'the same small electronics shop at night: fluorescent tubes buzzing, orange street light through the window, a blinking neon shape (no letters) above the door'],
  ['gallery-day', 'interior of a booth in a 1990s shopping gallery used electronics store: bright fluorescent ceiling, glass counters with gadgets, a polished tile floor, neighboring stores visible through the opening'],
  ['gallery-night', 'the same gallery booth after hours: half the lights off, closed metal shutters of neighbors, security glow, empty corridor'],
  ['street-day', 'a Brazilian city street in 1999 in daylight, seen from the shop door: small shops, power lines, parked old cars, a bus stop, cobbled sidewalk'],
  ['street-night', 'the same Brazilian city street at night: warm street lamps, closed shutters, a stray dog, wet pavement'],
  ['title-key-art', 'dramatic key art for the game title screen: a glowing shop window full of used electronics at dusk, a pile of old gadgets in the foreground, a wide empty area at the top for the title'],
  ['workbench-closeup', 'close view of a repair workbench: soldering iron, open CRT monitor, screwdrivers, a magnifier lamp, loose screws, a multimeter'],
  ['counter-closeup', 'close view of the shop counter from the owner side: a small cash drawer, a hand bell, a ledger, a price tag gun, an old calculator'],
  ['newsstand', 'a street newsstand of 1999 with magazines and newspapers whose pages are blank colored shapes (no readable text), a radio on the roof'],
  ['dump', 'a scrapyard at night: heaps of discarded TVs, radios and cables, a rusty fence, a floodlight, fog'],
  ['fair', 'a pre-dawn street fair: tarps and tables piled with second-hand electronics, hanging bulbs, vendors silhouettes without detail, cardboard boxes'],
  ['mansion', 'a mansion moving sale at the front yard: furniture and boxed electronics on the lawn, a big gate, early morning light'],
  ['tigrao-shop', 'the rival shop on the other block: loud, cluttered, bright, with colorful cardboard banners (no text) and a pile of gadgets spilling out'],
  ['end-buyout', 'celebratory ending scene: the gallery booth now owned, golden evening light, a rolled-up lease paper and keys on the counter, confetti on the floor'],
  ['end-prosper', 'New Year midnight ending: fireworks over the city seen through the shop window, a full-stocked shelf, a champagne bottle on the counter'],
  ['end-survivor', 'bittersweet ending: the shop in grey morning light with half-empty shelves and a closing sign (no text) hanging on the door, a single box packed'],
  ['end-evicted', 'eviction ending: the shop door chained with a new padlock, items piled on the sidewalk in the rain'],
  ['end-arrested', 'arrest ending: police car lights reflecting in the shop window at night, blue and red glow on the shelves, an open empty crate'],
  ['end-shutdown', 'forced closure ending: a heavy official seal strip across the shop shutter, a few dusty items behind the glass, abandoned look'],
]
for (const [id, subject] of SCENES) {
  add('scenes', { mode: 'opaque', title: id, names: [id], subjects: [subject], size: [1920, 1080], aspect: '16:9' })
}

// ---------------------------------------------------------------- Camadas (fundo magenta, 16:9)
const PLACES = {
  garage: 'a cramped garage shop with bare concrete and corrugated metal',
  shop: 'a small street-corner shop with painted brick and tiles',
  gallery: 'a shopping gallery booth with laminate panels and bright fluorescent tubes',
}
const LAYER_PARTS = [
  ['wall', 'only the back wall of {p}, filling the whole frame'],
  ['floor', 'only the floor of {p} seen from a fixed 3/4 camera, occupying the lower 40% of the frame, magenta above it'],
  ['counter', 'only the sales counter of {p}, occupying the lower middle of the frame, everything else magenta'],
  ['shelves', 'only the wall shelving units of {p} filled with old gadgets, on the left and right sides of the frame, the center magenta'],
]
for (const [place, desc] of Object.entries(PLACES)) {
  for (const [part, text] of LAYER_PARTS) {
    add('layers', {
      mode: 'layer',
      title: `${place}-${part}`,
      names: [`${place}-${part}`],
      subjects: [text.replace('{p}', desc)],
      size: [1920, 1080],
      aspect: '16:9',
    })
  }
}

// ---------------------------------------------------------------- Personagens (bustos, 3 ou 5 expressões)
const CUSTOMERS = [
  ['haggler-a', 'middle-aged woman with a shopping bag and a suspicious squint'],
  ['haggler-b', 'grumpy old man in a flat cap holding a pocket calculator'],
  ['collector-a', 'thin man with round glasses and a vest, carrying a thick catalog'],
  ['collector-b', 'elegant older woman with a pearl necklace and reading glasses'],
  ['hurried-a', 'young office worker with a loosened tie checking his wristwatch'],
  ['hurried-b', 'delivery courier with a helmet under his arm'],
  ['seller-honest-a', 'teenage boy with a backpack and a hopeful look'],
  ['seller-honest-b', 'retired man in a cardigan holding a small box of old gadgets'],
  ['seller-desperate-a', 'tired woman with a baby sling and dark circles under her eyes'],
  ['seller-desperate-b', 'unshaven man in a wrinkled shirt, visibly sweating and nervous'],
  ['seller-shady-a', 'man in a hooded jacket and dark sunglasses glancing sideways'],
  ['seller-shady-b', 'woman in a long coat holding a duffel bag with a sly smirk'],
]
const WHO = {
  haggler: 'Cliente pechinchador', collector: 'Cliente colecionador', hurried: 'Cliente apressado',
  'seller-honest': 'Vendedor honesto', 'seller-desperate': 'Vendedor apertado', 'seller-shady': 'Vendedor esquisito',
}
const whoLabel = (id) => {
  const m = /^(.*)-([ab])$/.exec(id)
  return m && WHO[m[1]] ? WHO[m[1]] + ' (' + m[2].toUpperCase() + ')' : id
}
for (const [id, desc] of CUSTOMERS) {
  sheet('characters', whoLabel(id), ['neutral', 'happy', 'angry'].map((e) => [`${id}-${e}`, `bust portrait of a ${desc}, ${e} expression`]), { max: 512 })
}
const FIVE = ['neutral', 'happy', 'angry', 'worried', 'surprised']
sheet('characters', 'Tio Zé (mentor)', FIVE.map((e) => [`tio-ze-${e}`, `bust portrait of Tio Zé, a warm heavyset older man with a gray mustache, a worn work apron and a pencil behind his ear, ${e} expression`]))
sheet('characters', 'Jogador (lojista)', FIVE.map((e) => [`player-${e}`, `bust portrait of the young shop owner, short messy hair, a plain t-shirt and a name-less apron, ${e} expression`]))
const NPCS = [
  ['fiscal-moura', 'stern city inspector in a cap and a gray shirt holding a clipboard'],
  ['rival-tigrao', 'flashy rival shop owner with a big mustache, a gold chain and a loud shirt'],
  ['dona-marta', 'kind collector regular, an older woman with a colorful scarf and a small purse'],
  ['ladrao', 'burglar wearing a balaclava and a dark jacket'],
  ['policial', 'police officer in a 1990s uniform with a cap'],
]
for (const [id, desc] of NPCS) {
  sheet('characters', `NPC: ${id}`, ['neutral', 'happy', 'angry'].map((e) => [`${id}-${e}`, `bust portrait of a ${desc}, ${e} expression`]))
}
for (const [id, desc] of [
  ['walk-a', 'an adult customer in casual clothes with a shoulder bag'],
  ['walk-b', 'an older customer with a cane and a hat'],
  ['walk-c', 'a young customer with a hoodie carrying a boxed gadget'],
]) {
  add('characters', {
    mode: 'frames',
    title: `Caminhada: ${id}`,
    names: Array.from({ length: 6 }, (_, i) => `${id}-${String(i + 1).padStart(2, '0')}`),
    subjects: [`${desc}, full body, side view, walking to the right`],
    layout: { cols: 6, rows: 1 },
    max: 512,
    cell: '512x768',
    direction: 'a six-frame walk cycle (contact, down, passing, up, contact, passing), same size and ground line in every cell',
  })
}

// ---------------------------------------------------------------- UI
const BTN_STYLES = [
  ['primary', 'main action button in teal'],
  ['secondary', 'secondary action button in warm grey'],
  ['danger', 'warning button in muted dull red'],
]
for (const [style, desc] of BTN_STYLES) {
  sheet('ui', `Botão ${style}`, ['normal', 'hover', 'pressed', 'disabled'].map((s) => [`btn-${style}-${s}`, `${desc}, ${s} state, wide rounded-rectangle shape with a chunky bevel and a blank plain face`]), { cols: 2, rows: 2, max: 768 })
}
sheet('ui', 'Janelas', [
  ['panel-window', 'window frame with a dark title bar strip and a plain light grey empty body, beveled edges'],
  ['panel-plain', 'plain beveled rectangular panel, empty'],
  ['panel-inset', 'sunken inset panel with an inner shadow, empty'],
], { max: 768 })
sheet('ui', 'Abas e etiquetas', [
  ['tab-active', 'selected tab shape, empty'],
  ['tab-idle', 'unselected tab shape, empty'],
  ['price-tag-a', 'blank paper price tag with a string hole'],
  ['price-tag-b', 'blank adhesive price sticker, round'],
  ['price-tag-c', 'blank cardboard hang tag'],
], { max: 384 })
sheet('ui', 'Selos', [
  ['badge-defect', 'round badge with a cracked gear symbol'],
  ['badge-fake', 'round badge with a two-faced mask symbol'],
  ['badge-stolen', 'round badge with a broken padlock symbol'],
  ['badge-repair', 'round badge with a wrench symbol'],
  ['badge-new', 'round badge with a star burst symbol'],
], { max: 256 })
sheet('ui', 'Balões de fala', [
  ['balloon-left', 'speech bubble with the tail pointing to the lower left, empty inside'],
  ['balloon-right', 'speech bubble with the tail pointing to the lower right, empty inside'],
  ['balloon-note', 'rectangular notepad paper note with torn top edge, empty'],
], { max: 640 })
sheet('ui', 'Medidores', [
  ['meter-frame', 'long empty horizontal progress bar frame with a bevel'],
  ['meter-fill-teal', 'long horizontal bar fill texture in teal'],
  ['meter-fill-amber', 'long horizontal bar fill texture in amber'],
  ['meter-fill-red', 'long horizontal bar fill texture in dull red'],
], { cols: 1, rows: 4, max: 768 })
const ICONS = [
  ['icon-money', 'stack of banknotes and coins'], ['icon-calendar', 'wall calendar page'],
  ['icon-reputation', 'star medal'], ['icon-heat', 'police siren light'],
  ['icon-rent', 'house key on a ring'], ['icon-inspect', 'magnifying glass'],
  ['icon-repair', 'crossed wrench and screwdriver'], ['icon-night', 'crescent moon'],
  ['icon-shop', 'shop awning'], ['icon-goals', 'clipboard with checkmarks'],
  ['icon-orders', 'cardboard parcel with a tag'], ['icon-news', 'folded newspaper'],
  ['icon-sound', 'speaker with waves'], ['icon-settings', 'gear'],
  ['icon-save', 'floppy disk'], ['icon-help', 'question mark sign'],
]
for (let i = 0; i < ICONS.length; i += 4) {
  sheet('ui', `Ícones ${i / 4 + 1}`, ICONS.slice(i, i + 4).map(([n, d]) => [n, `chunky game icon of ${d}, no text`]), { cols: 2, rows: 2, max: 256 })
}
sheet('ui', 'Cursores e carimbos', [
  ['cursor-arrow', 'chunky pixel-style arrow mouse cursor'],
  ['cursor-hand', 'chunky pointing hand mouse cursor'],
  ['cursor-wait', 'chunky hourglass cursor'],
  ['cursor-magnify', 'chunky magnifier cursor'],
  ['stamp-ok', 'round rubber stamp mark with a check symbol'],
  ['stamp-no', 'round rubber stamp mark with a cross symbol'],
  ['stamp-star', 'round rubber stamp mark with a star'],
  ['stamp-warn', 'triangular rubber stamp mark with an exclamation symbol'],
], { cols: 4, rows: 2, max: 256 })

// ---------------------------------------------------------------- Props (miscelânea)
const PROPS = [
  ['hand-bell', 'brass counter hand bell'], ['cash-drawer', 'generic open cash drawer with plain notes'],
  ['price-gun', 'handheld price tag gun'], ['box-stack', 'stack of three cardboard shipping boxes'],
  ['wood-crate', 'wooden crate half full of cables'], ['magnifier', 'handheld magnifying glass'],
  ['multimeter', 'handheld multimeter with probes'], ['solder-iron', 'soldering iron on a stand'],
  ['toolbox', 'open metal toolbox with tools'], ['screwdriver-set', 'row of screwdrivers on a rack'],
  ['desk-lamp', 'articulated desk lamp'], ['wall-clock', 'round wall clock with a plain face'],
  ['wall-calendar', 'wall calendar with colored blank squares'], ['calculator', 'big desktop calculator'],
  ['news-stack', 'stack of folded newspapers with blank color blocks'], ['ledger', 'thick accounting ledger book'],
  ['padlock', 'heavy padlock'], ['small-safe', 'small steel floor safe'],
  ['alarm-box', 'wall alarm control box with a red lamp'], ['fire-ext', 'red fire extinguisher'],
  ['tv-shelf', 'old CRT television sitting on a shelf board'], ['radio-pile', 'pile of old radios'],
  ['cable-bundle', 'tangled bundle of cables and plugs'], ['coin-stack', 'stack of coins'],
  ['bill-bundle', 'bundle of banknotes with a paper band, plain notes'], ['receipt-spike', 'receipt spike with paper slips'],
  ['plant-pot', 'dusty potted plant'], ['trash-bin', 'metal trash bin with scrap'],
  ['neon-sign', 'wall neon sign tube shape without letters'], ['door-bell', 'door with a hanging bell on a spring'],
]
for (let i = 0; i < PROPS.length; i += 5) {
  sheet('props', `Props ${i / 5 + 1}`, PROPS.slice(i, i + 5))
}

// ---------------------------------------------------------------- Texturas (opacas, ladrilháveis)
const TEXTURES = [
  ['wood-floor', 'worn wooden floorboards'], ['wood-counter', 'scratched varnished wood counter top'],
  ['concrete', 'stained concrete'], ['brick', 'old painted brick wall'],
  ['wallpaper', 'faded 1980s patterned wallpaper (abstract shapes, no text)'], ['metal-sheet', 'dented corrugated metal'],
  ['pegboard', 'perforated tool pegboard'], ['cardboard', 'creased brown cardboard'],
  ['paper', 'yellowed lined notebook paper (no writing)'], ['linoleum', 'cracked checkered linoleum'],
  ['rubber-mat', 'black rubber mat with grooves'], ['grime-overlay', 'dust and grime smudges on a mid-grey base, to use as an overlay'],
]
for (const [id, desc] of TEXTURES) {
  add('textures', { mode: 'opaque', title: id, names: [id], subjects: [desc], size: [1024, 1024], aspect: '1:1', tile: true })
}

// ---------------------------------------------------------------- Efeitos e animações (quadros)
frames('Moeda girando', 'coin-spin', 6, 'a gold coin spinning on its vertical axis', { max: 128 })
frames('Fumaça', 'smoke-puff', 6, 'a puff of grey smoke growing and fading', { max: 256 })
frames('Faíscas de curto', 'sparks', 6, 'small electrical sparks flashing from a cable end', { max: 256 })
frames('Estática de TV', 'tv-static', 4, 'a CRT television screen showing noisy static, four different noise patterns', { max: 256 })
frames('Neon piscando', 'neon-flicker', 3, 'a wall neon tube shape (no letters) on, half lit, and off', { max: 256 })
frames('Porta abrindo', 'door-open', 4, 'a shop door with a bell opening progressively: closed, ajar, half open, wide open', { max: 384 })
frames('Poeira brilhando', 'dust-motes', 6, 'floating dust motes catching light, soft sparkles', { max: 256 })
frames('Contando dinheiro', 'money-count', 6, 'hands counting a bundle of plain banknotes, close view', { max: 384 })
frames('Lupa inspecionando', 'magnify-scan', 6, 'a magnifying glass sweeping over a gadget, close view', { max: 384 })
frames('Solda esquentando', 'solder', 6, 'a soldering iron tip touching a circuit board with a small glow and wisp of smoke', { max: 384 })

// ---------------------------------------------------------------- Elenco (art/cast.json)
// Cada morador do bairro = 1 lote com 3 expressões (5 nos lendários). Marco 9, na ordem do elenco.
const CAST_START = batches.length
for (const c of buildCast()) {
  sheet('cast', `${c.name} · ${c.roleLabel} · ${c.rarity}`, c.expressions.map((e) => [`${c.id}-${e}`, `bust portrait of ${c.portrait}, ${e} expression`]), { max: 512 })
  batches.at(-1).cast = c.id
}

// ---------------------------------------------------------------- roadmap
// A fila segue o fluxo do jogo, em marcos. Ao fechar um marco o painel sugere testar o jogo.
// O campo "tier" de cada lote é o número do marco; o marco 8 (itens) é definido no painel.
export const TIERS = {
  1: {
    label: 'Primeiro contato',
    why: 'Tela de título, fundo da garagem e o Tio Zé no tutorial.',
    test: 'Abra o jogo: a tela de título já aparece com arte, o balcão ganha o fundo da garagem e o Tio Zé aparece no tutorial.',
  },
  2: {
    label: 'Balcão vivo',
    why: 'Os 3 tipos de vendedor e os 3 tipos de cliente.',
    test: 'Comece um Novo jogo e jogue o dia 1: vendedores aparecem no balcão e os clientes no painel lateral (de manhã, depois do primeiro dia).',
  },
  3: {
    label: 'Fim de jogo',
    why: 'As 6 telas de final.',
    test: 'Para ver um final rápido: jogue sem comprar nada até a segunda falta de aluguel (despejo). Os outros finais saem jogando bem ou mal.',
  },
  4: {
    label: 'Crescer',
    why: 'Fundos da lojinha e da galeria.',
    test: 'Junte R$ 3.500, abra a Loja e mude para a Lojinha: o fundo do jogo troca. Depois a Galeria.',
  },
  5: {
    label: 'Interface',
    why: 'Botões, janelas, ícones e medidores. O jogo ainda não usa esses arquivos: depois deste marco, peça para ligar a interface à arte.',
    test: 'Peça "ligue a interface à arte nova" e abra o jogo para ver botões, janelas e ícones desenhados.',
  },
  6: {
    label: 'Mundo',
    why: 'Cenários noturnos, ferro-velho, feira, mansão, personagens extras e efeitos principais.',
    test: 'Peça para ligar a noite e o garimpo (ferro-velho, feira) ao jogo, e abra para ver.',
  },
  7: {
    label: 'Extras',
    why: 'Camadas de cenário, props, texturas, efeitos e variações. Pode esperar.',
    test: 'Peça para usar as camadas, props e texturas nas cenas.',
  },
  9: {
    label: 'Elenco do bairro',
    why: 'Centenas de moradores (art/cast.json) com retrato em 3 expressões. Os lendários têm 5.',
    test: 'Peça para ligar o elenco ao jogo: vendedores e clientes passam a ter rosto, nome e história próprios.',
  },
  8: {
    label: 'Itens',
    why: 'Os itens do catálogo. Cada lote novo entra no jogo na hora (categorias novas se abrem sozinhas).',
    test: 'Abra o jogo: os itens novos já podem aparecer nas ofertas.',
  },
}
const MILESTONES = {
  1: ['title-key-art', 'garage-day', 'tio-ze-neutral'],
  2: [
    'seller-honest-a-neutral', 'haggler-a-neutral', 'seller-shady-a-neutral',
    'collector-a-neutral', 'seller-desperate-a-neutral', 'hurried-a-neutral',
  ],
  3: ['end-evicted', 'end-survivor', 'end-prosper', 'end-buyout', 'end-arrested', 'end-shutdown'],
  4: ['shop-day', 'gallery-day'],
  5: [
    'btn-primary-normal', 'btn-secondary-normal', 'btn-danger-normal', 'panel-window',
    'icon-money', 'icon-rent', 'icon-shop', 'badge-defect', 'meter-frame', 'balloon-left',
    'tab-active', 'icon-sound', 'cursor-arrow',
  ],
  6: [
    'player-neutral', 'fiscal-moura-neutral', 'rival-tigrao-neutral', 'dona-marta-neutral',
    'garage-night', 'shop-night', 'gallery-night', 'street-day', 'dump', 'fair', 'mansion',
    'coin-spin-01', 'door-open-01',
  ],
}
for (const b of batches) {
  const i = batches.indexOf(b)
  b.tier = i >= CAST_START ? 9 : 7
  b.rank = i >= CAST_START ? 20000 + i : 1000 + i
}
for (const [tier, names] of Object.entries(MILESTONES)) {
  names.forEach((name, i) => {
    const batch = batches.find((x) => x.names.includes(name))
    if (!batch) throw new Error('Marco aponta para um asset que não existe: ' + name)
    if (batch.rank >= 1000) {
      batch.tier = Number(tier)
      batch.rank = Number(tier) * 100 + i
    }
  })
}

// ---------------------------------------------------------------- saída
batches.forEach((b, i) => {
  b.order = i + 1
})

export async function buildAssets() {
  return batches
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  await writeFile(path.join(ROOT, 'art', 'assets.json'), `${JSON.stringify({ groups: GROUPS, tiers: TIERS, batches }, null, 2)}\n`, 'utf8')
  const total = batches.reduce((s, b) => s + b.names.length, 0)
  console.log(`assets.json: ${batches.length} lotes, ${total} assets`)
  const byTier = {}
  for (const b of batches) byTier[b.tier] = (byTier[b.tier] ?? 0) + 1
  console.log('lotes por tier:', byTier)
}
