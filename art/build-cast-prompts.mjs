// Gera art/cast-prompts.md: prompt-mestre + os moradores em blocos de 25 para colar no chat de imagens.
// Uso: node art/build-cast-prompts.mjs
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { cast } = JSON.parse(await readFile(path.join(ROOT, 'art', 'cast.json'), 'utf8'))
const BLOCK = 25
const lines = [
  '# Elenco: prompts para o chat de imagens',
  '',
  'Gerado por `node art/build-cast-prompts.mjs` a partir de `art/cast.json`. Cada linha = 1 imagem = 1 lote `cast-NN` do painel.',
  '',
  '## Prompt-mestre (cole uma vez, anexando `raw/lote1.png`)',
  '',
  '```text',
  'You are the character artist of "Second Hand", a 1999 Brazilian used-electronics shop game with a PS1 look.',
  'I attached the approved style reference sheet. For EVERY character I send you, create ONE image and nothing else:',
  '- A flat pure magenta #FF00FF background with a 1-row grid: 3 bust portraits (neutral, happy, angry), or 5 when the line says 5 (neutral, happy, angry, worried, surprised).',
  '- The portraits show the SAME person; only the expression changes. Same camera distance, same size, head and shoulders, centered in each cell.',
  '- At least 80 px of empty magenta between portraits and from the edges. Nothing touches.',
  '- PS1-era low-poly 3D render: flat-shaded polygons, low-resolution pixelated textures, simple but expressive faces, 1999 Brazilian clothes, soft light from the upper left.',
  '- Restrained palette: beige, warm grey, graphite, with the clothing colors I give. No magenta, pink or purple on the person.',
  '- No text, letters, numbers, logos or brands anywhere. Original people, never resembling real or famous people.',
  'Work through my list in order, one image per reply. After each image write only the id (e.g. "cast-07 pronto") and continue with the next id when I say "próximo". If I say "segue", generate the next one without waiting.',
  '```',
  '',
  '## Como seguir',
  '1. Cole o prompt-mestre com `raw/lote1.png` anexado.',
  '2. Cole um bloco abaixo. Diga "segue" e deixe o GPT ir até não aguentar mais. Quando travar, abra um chat novo, repita o passo 1 e cole o bloco a partir do id onde parou.',
  '3. Baixe cada imagem como `cast-NN.png` (o id da linha). O Codex fatia e o painel http://localhost:5175 mostra o resultado.',
  '',
]
for (let i = 0; i < cast.length; i += BLOCK) {
  const part = cast.slice(i, i + BLOCK)
  lines.push(`## Bloco ${i / BLOCK + 1} (cast-${String(i + 1).padStart(2, '0')} a cast-${String(i + part.length).padStart(2, '0')})`, '', '```text')
  part.forEach((c, j) => {
    const n = i + j + 1
    lines.push(`cast-${String(n).padStart(2, '0')} · ${c.name} · ${c.expressions.length} portraits · ${c.portrait}.`)
  })
  lines.push('```', '')
}
await writeFile(path.join(ROOT, 'art', 'cast-prompts.md'), lines.join('\n'), 'utf8')
console.log(`cast-prompts.md: ${cast.length} moradores em ${Math.ceil(cast.length / BLOCK)} blocos`)
