// Monta os prompts e os comandos de cada lote de imagens. Sem dependências.

export const REFERENCE_SHEET = 'raw/lote1.png'

/** Direção de arte (cópia fiel do GAME_DESIGN.md), em inglês para o gerador de imagens. */
export const ART_DIRECTION = [
  'Low-poly PS1-era 3D render: flat-shaded polygons, low-resolution pixelated textures, no smooth gradients, no photorealism.',
  'Fixed 3/4 isometric orthographic camera (azimuth 45 degrees, elevation 30 degrees), the same distance for every item.',
  'Soft light from the upper left corner, no cast shadows, no ambient occlusion, no reflections.',
  'Used and dusty look: scratches, yellowed plastic, worn angular chamfered edges.',
  'Textures look like 64x64 to 128x128, blurry, with slight affine warping.',
  'Restrained palette: beige, warm grey, graphite, teal accents (graphite #585550, charcoal #454340, shadow #302F2C, faded teal #698C82, dark teal #45675F, grey buttons #A29F94, dusty wear #A69C85).',
  'Background: flat pure magenta #FF00FF, uniform, with no floor, no shadow, no grid.',
  'No text, letters, numbers, logos or brands. 100% original designs, never resembling real products.',
  'No color bleed: no magenta, pink or purple tones on the items themselves.',
]

export const CATEGORY_PT = {
  audio: 'áudio', video: 'vídeo', games: 'games', phones: 'telefones',
  computing: 'informática', photo: 'foto', office: 'escritório', toys: 'brinquedos',
  tools: 'ferramentas', home: 'casa', music: 'música', car: 'carro',
}

export function batchNumberText(batch) {
  return String(batch).padStart(3, '0')
}

/** Agrupa os itens por lote (1 a 6 = arte antiga já pronta). Ordenado por slot. */
export function groupBatches(catalog) {
  const map = new Map()
  for (const item of catalog) {
    if (!map.has(item.batch)) map.set(item.batch, [])
    map.get(item.batch).push(item)
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([batch, items]) => ({ batch, items: items.sort((a, b) => a.slot - b.slot) }))
}

/** Prompt completo para colar no chat de imagens. */
export function buildPrompt(items) {
  const n = items.length
  const width = n * 512
  const lines = [
    `Create ONE sprite sheet image, ${width}x512 px: a single horizontal row of ${n} ${n === 1 ? 'item' : 'items'} on a flat pure magenta #FF00FF background.`,
    `Each item is centered in its own 512x512 cell with at least 64 px of margin, never touching the sheet edge or another item.`,
    `Use the first approved sprite sheet (attached) as the style reference and match it exactly.`,
    '',
    `Items, from left to right:`,
    ...items.map((item, i) => `${i + 1}. ${capitalize(item.subject)}.`),
    '',
    'Art direction (apply to every item):',
    ...ART_DIRECTION.map((line) => `- ${line}`),
  ]
  return lines.join('\n')
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function commitMessage(batch, items) {
  const cats = [...new Set(items.map((i) => CATEGORY_PT[i.category] ?? i.category))]
  return `feat(assets): lote ${batch} (${cats.join(', ')})`
}

/**
 * Move a imagem baixada para raw/ com salvaguardas: só aceita imagem grande (> 300 KB, largura >= 1000 px)
 * baixada nos últimos 30 min, e recusa se o destino já existir (nunca sobrescreve uma folha anterior).
 */
const MOVE_LATEST = (target) => {
  const dest = target.replaceAll('/', '\\')
  return [
    `if (Test-Path ${dest}) { throw "${dest} já existe. Se quer refazer, apague-o antes: Remove-Item ${dest}" }`,
    'Add-Type -AssemblyName System.Drawing',
    '$f = Get-ChildItem "$env:USERPROFILE\\Downloads\\*" -Include *.png,*.webp,*.jpg -File | Where-Object { $_.Length -gt 300KB -and $_.LastWriteTime -gt (Get-Date).AddMinutes(-30) } | Sort-Object LastWriteTime -Descending | Select-Object -First 1',
    'if (-not $f) { throw "Nenhuma imagem grande (> 300 KB) baixada nos últimos 30 min em Downloads. Baixe a folha e tente de novo." }',
    'try { $i = [System.Drawing.Image]::FromFile($f.FullName); $w = $i.Width; $i.Dispose(); if ($w -lt 1000) { throw "$($f.Name) tem só $w px de largura: não parece uma folha de assets." } } catch [System.OutOfMemoryException] { }',
    'Write-Host "Movendo $($f.Name) ($([int]($f.Length/1KB)) KB)"',
    `Move-Item $f.FullName ${dest}`,
  ]
}

/** Sequência PowerShell: mover o PNG baixado e fatiar (sem commit). */
export function buildCommands(batch, items) {
  const name = `raw/lote${batch}.png`
  const ids = items.map((i) => i.legacyId ?? i.id).join(' ')
  const already = items.every((i) => i.art === 'done')
  return [
    ...(already ? [`# ATENÇÃO: lote já feito e aprovado. Para refazer, apague raw/lote${batch}.png antes (o comando recusa sobrescrever); o fatiamento troca os sprites.`, ''] : []),
    `# 1) mover a imagem baixada (recusa arquivo pequeno, antigo ou destino existente)`,
    ...MOVE_LATEST(name),
    ``,
    `# 2) fatiar (da esquerda para a direita)`,
    `npm run slice -- ${name} ${ids}`,
  ].join('\n')
}

/** Commit do lote: só no fim do expediente (o painel mostra separado). */
export function buildCommit(batch, items) {
  return [
    `git add public/assets/items src/data/items.json raw/lote${batch}.png art/progress.json`,
    `git commit -m "${commitMessage(batch, items)}"`,
  ].join('\n')
}

// ---------------------------------------------------------------------------
// Assets que não são itens (art/assets.json)
// ---------------------------------------------------------------------------

const COMMON_NO = 'No text, letters, numbers, logos or brands anywhere. 100% original designs, never resembling real products or real people.'
const STYLE_WORLD = [
  'PS1-era low-poly 3D render: flat-shaded polygons, low-resolution pixelated textures with slight affine warping, no smooth gradients, no photorealism.',
  'Used, dusty, slightly yellowed 1999 Brazil mood. Restrained palette: beige, warm grey, graphite, with teal accents.',
  'Soft light from the upper left, no ambient occlusion, no reflections.',
]
const STYLE_UI = [
  '1999 desktop-OS-meets-PS1 menu look: chunky bevels, flat colors, 2 to 3 px dark outlines, slightly worn edges, low-resolution pixel feel.',
  'Limited palette: teal #45675F and #698C82, warm greys #C9C3B0 and #8A8577, ink #302F2C, dusty beige #A69C85.',
]
const STYLE_CHAR = [
  'PS1-era low-poly 3D render, head and shoulders, flat shading, low-resolution pixelated textures, simple but expressive faces, 1999 Brazilian clothes.',
  'Same camera distance and soft upper-left light for every portrait. Match the style of the first approved item sheet.',
  'The portraits in one image show the SAME person; only the expression changes.',
]
const STYLE_FX = [
  'PS1-era low-resolution look, flat colors, chunky pixels, no smooth gradients.',
  'Every cell uses the same camera, scale and position so the frames can be played as an animation.',
]
const STYLE_TEXTURE = [
  'Looks like a 128x128 texture upscaled: blurry pixels, slight dirt, muted palette (beige, warm grey, graphite).',
]

function styleLines(group) {
  if (group === 'ui') return STYLE_UI
  if (group === 'characters' || group === 'cast') return STYLE_CHAR
  if (group === 'fx') return STYLE_FX
  if (group === 'textures') return STYLE_TEXTURE
  return STYLE_WORLD
}

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1)

/** Prompt de um lote de assets (uma imagem). */
export function buildAssetPrompt(batch) {
  const n = batch.names.length
  const { cols, rows } = batch.layout ?? { cols: n, rows: 1 }
  const lines = []
  const magenta = batch.mode === 'keyed' || batch.mode === 'frames' || batch.mode === 'layer'

  if (batch.mode === 'keyed') {
    lines.push(
      `Create ONE image on a flat pure magenta #FF00FF background: a ${cols}x${rows} grid of ${n} separate ${n === 1 ? 'object' : 'objects'}.`,
      'Each object is fully separate, centered in its own cell, with generous empty magenta gutters (at least 80 px) between objects and from the image edges. No object touches another.',
      'Objects in reading order (left to right, top to bottom):',
      ...batch.subjects.map((t, i) => `${i + 1}. ${cap(t)}.`),
    )
  } else if (batch.mode === 'frames') {
    lines.push(
      `Create ONE animation sheet on a flat pure magenta #FF00FF background: ${cols}x${rows} equal cells, ${n} consecutive animation frames of the same subject.`,
      `Subject: ${cap(batch.subjects[0])}.`,
      ...(batch.direction ? [`Animation: ${batch.direction}.`] : []),
      'Frames in order, left to right then top to bottom. Nothing crosses a cell border; keep identical camera, scale and ground position in every cell.',
    )
  } else if (batch.mode === 'layer') {
    lines.push(
      'Create ONE 16:9 image (1920x1080 composition) on a flat pure magenta #FF00FF background.',
      `It contains ONLY: ${batch.subjects[0]}. Everything else must be pure flat magenta.`,
      'Use the same fixed 3/4 camera for every layer of the same place so the layers stack correctly.',
    )
  } else if (batch.mode === 'opaque' && batch.tile) {
    lines.push(
      `Create ONE seamless tileable texture, square (${batch.size[0]}x${batch.size[1]}): ${batch.subjects[0]}.`,
      'Flat top-down view, no perspective, no vignette, no objects. The left/right and top/bottom edges must match so it tiles without a visible seam.',
    )
  } else {
    lines.push(
      `Create ONE 16:9 image (${batch.size[0]}x${batch.size[1]} composition): ${batch.subjects[0]}.`,
      'Fill the whole frame, no magenta, no characters (they are added separately).',
    )
  }

  lines.push('', 'Style (apply to everything):', ...styleLines(batch.group).map((l) => `- ${l}`), `- ${COMMON_NO}`)
  if (magenta) lines.push('- No magenta, pink or purple tones on the subjects themselves.')
  if (batch.group !== 'textures') lines.push('- Use the first approved sprite sheet (attached) as the style reference.')
  return lines.join('\n')
}

export function assetOutDir(groups, batch) {
  return `public/assets/${groups[batch.group]?.dir ?? batch.group}`
}

/** Comandos PowerShell de um lote de assets: mover e fatiar (sem commit). */
export function buildAssetCommands(groups, batch) {
  const raw = `raw/${batch.id}.png`
  const out = assetOutDir(groups, batch)
  const names = batch.names.join(' ')
  let slice
  if (batch.mode === 'keyed') {
    slice = `npm run slice:assets -- keyed ${raw} ${names} --out ${out} --max ${batch.max ?? 512}`
  } else if (batch.mode === 'frames') {
    slice = `npm run slice:assets -- frames ${raw} ${names} --cols ${batch.layout.cols} --rows ${batch.layout.rows} --max ${batch.max ?? 256} --out ${out}`
  } else if (batch.mode === 'layer') {
    slice = `npm run slice:assets -- layer ${raw} ${names} --size ${batch.size[0]}x${batch.size[1]} --out ${out}`
  } else {
    slice = `npm run slice:assets -- opaque ${raw} ${names} --size ${batch.size[0]}x${batch.size[1]}${batch.tile ? ' --tile' : ''} --out ${out}`
  }
  const hint =
    batch.mode === 'keyed'
      ? '# se o fatiador reclamar de objetos encostados, acrescente: --grid ' + `${batch.layout.cols}x${batch.layout.rows}`
      : null
  return [
    '# 1) mover a imagem baixada (recusa arquivo pequeno, antigo ou destino existente)',
    ...MOVE_LATEST(raw),
    '',
    '# 2) fatiar',
    slice,
    ...(hint ? [hint] : []),
  ].join('\n')
}

export function buildAssetCommit(groups, batch) {
  return [
    `git add ${assetOutDir(groups, batch)} ${`raw/${batch.id}.png`} art/progress.json`,
    `git commit -m "feat(assets): ${batch.title}"`,
  ].join('\n')
}

/** Estado completo enviado para a interface. */
export function buildState(catalog, progress, assets = { groups: {}, tiers: {}, batches: [] }, castList = []) {
  const cast = Object.fromEntries(castList.map((c) => [c.id, c]))
  const done = progress.done ?? {}
  const doneAssets = progress.assets ?? {}
  const batches = groupBatches(catalog).map(({ batch, items }) => ({
    batch,
    done: Boolean(done[batch]) || items.every((i) => i.art === 'done'),
    date: done[batch] ?? null,
    raw: `raw/lote${batch}.png`,
    items: items.map(({ id, legacyId, name, category, rarity, basePrice, subject, image }) => ({
      id: legacyId ?? id, name, category, rarity, basePrice, subject, thumbs: [`/img/items/${image}`],
    })),
    prompt: buildPrompt(items),
    commands: buildCommands(batch, items),
    commit: buildCommit(batch, items),
  }))
  const assetBatches = assets.batches.map((b) => ({
    id: b.id,
    group: b.group,
    title: b.title,
    mode: b.mode,
    tier: b.tier ?? 3,
    rank: b.rank ?? 1000,
    done: Boolean(doneAssets[b.id]),
    date: doneAssets[b.id] ?? null,
    raw: `raw/${b.id}.png`,
    cast: b.cast ? cast[b.cast] ?? null : null,
    items: b.names.map((name, i) => ({
      id: name,
      name,
      subject: b.subjects[i] ?? b.subjects[0],
      thumbs: [`/img/${assets.groups[b.group]?.dir ?? b.group}/${name}.png`],
    })),
    prompt: buildAssetPrompt(b),
    commands: buildAssetCommands(assets.groups, b),
    commit: buildAssetCommit(assets.groups, b),
  }))
  return {
    total: catalog.length,
    referenceSheet: REFERENCE_SHEET,
    batches,
    groups: assets.groups,
    tiers: assets.tiers ?? {},
    tested: progress.tested ?? {},
    assetBatches,
  }
}
