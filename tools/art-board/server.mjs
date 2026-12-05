// Painel local para gerar as imagens do catálogo, lote a lote.
//   npm run art     ->  http://localhost:5174
// Sem dependências: só o Node. Grava o progresso em art/progress.json.

import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildState } from '../../art/lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..', '..')
const CATALOG = path.join(ROOT, 'art', 'catalog.json')
const ASSETS = path.join(ROOT, 'art', 'assets.json')
const PROGRESS = path.join(ROOT, 'art', 'progress.json')
const CAST = path.join(ROOT, 'art', 'cast.json')
const PUBLIC_ASSETS = path.join(ROOT, 'public', 'assets')
const ACHIEVEMENT_SHEETS = 'tools/art-board/achievement-sheets'
const ACHIEVEMENT_BATCHES = path.join(HERE, 'achievement-batches.json')
const PORT = Number(process.env.PORT) || 5174

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return fallback
  }
}

async function saveProgress(progress) {
  const tmp = `${PROGRESS}.tmp`
  await writeFile(tmp, `${JSON.stringify(progress, null, 2)}\n`, 'utf8')
  await rename(tmp, PROGRESS)
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' })
  res.end(body)
}

async function collect(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return chunks
}

async function readBody(req) {
  return Buffer.concat(await collect(req)).toString('utf8')
}

async function boardState(catalog, progress, assets, cast) {
  const achievements = await readJson(ACHIEVEMENT_BATCHES, [])
  const full = buildState(catalog, progress, {
    ...assets,
    groups: { ...assets.groups, achievements: { label: 'Conquistas', dir: 'achievements' } },
    batches: [...assets.batches, ...achievements],
  }, cast)
  const batches = new Map(achievements.map(batch => [batch.id, batch]))
  for (const entry of full.assetBatches) {
    const batch = batches.get(entry.id)
    if (!batch) continue
    const raw = `${ACHIEVEMENT_SHEETS}/${batch.id}.png`
    entry.commands = entry.commands.replaceAll(entry.raw, raw).replace(/(--max \d+)/, '$1 --grid 5x2')
    entry.commit = `git add ${raw} public/assets/achievements/\ngit commit -m "feat(assets): ${batch.title}"`
    entry.raw = raw
    entry.prompt = batch.prompt
    entry.done = existsSync(path.join(ROOT, raw)) &&
      batch.names.every(name => existsSync(path.join(PUBLIC_ASSETS, 'achievements', `${name}.png`)))
  }
  return full
}

/** Estado completo. Lote marcado como feito mas sem os arquivos em public/assets volta a pendente (e o painel avisa). */
async function fullState() {
  const catalog = await readJson(CATALOG, [])
  const progress = await readJson(PROGRESS, { done: {} })
  const assets = await readJson(ASSETS, { groups: {}, batches: [] })
  const cast = (await readJson(CAST, { cast: [] })).cast
  const full = await boardState(catalog, progress, assets, cast)
  const missing = (b) => b.items.filter((i) => !existsSync(path.join(PUBLIC_ASSETS, i.thumbs[0].replace('/img/', ''))))
  for (const b of [...full.batches, ...full.assetBatches]) {
    b.hasRaw = existsSync(path.join(ROOT, b.raw))
    if (!b.done) continue
    const gone = missing(b)
    if (gone.length) { b.done = false; b.missing = gone.map((i) => i.id) }
  }
  return full
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`)

    // Para você: painel de observação (status, prévia das folhas e dos recortes).
    if (req.method === 'GET' && url.pathname === '/') {
      return send(res, 200, await readFile(path.join(HERE, 'watch.html')), 'text/html; charset=utf-8')
    }
    // Para o agente que gera: bancada com prompt, comandos e envio da folha.
    if (req.method === 'GET' && url.pathname === '/agente') {
      return send(res, 200, await readFile(path.join(HERE, 'index.html')), 'text/html; charset=utf-8')
    }

    if (req.method === 'GET' && url.pathname === '/api/state') {
      return send(res, 200, JSON.stringify(await fullState()))
    }

    // Para o agente (Codex) no terminal: próximo lote pendente, com prompt e comandos.
    //   curl http://localhost:5174/api/next?group=cast   (group opcional: items, cast, characters...)
    if (req.method === 'GET' && url.pathname === '/api/next') {
      const full = await fullState()
      const group = url.searchParams.get('group')
      const items = full.batches.map((b) => ({ ...b, id: String(b.batch), title: `Lote ${b.batch} (itens)`, group: 'items', tier: 8, rank: 10000 + b.batch }))
      const all = [...full.assetBatches, ...items].filter((b) => !group || b.group === group).sort((a, b) => a.tier - b.tier || a.rank - b.rank)
      const pending = all.filter((b) => !b.done)
      const next = pending[0]
      if (!next) return send(res, 200, JSON.stringify({ done: true, left: 0 }))
      const kind = next.group === 'items' ? 'items' : 'assets'
      return send(res, 200, JSON.stringify({
        left: pending.length, kind, id: next.id, title: next.title, raw: next.raw,
        names: next.items.map((i) => i.id), prompt: next.prompt, commands: next.commands, commit: next.commit,
        upload: `POST /api/upload?kind=${kind}&id=${next.id} (corpo = bytes da imagem)`,
      }, null, 2))
    }

    if (req.method === 'POST' && url.pathname === '/api/done') {
      const { kind, id, done } = JSON.parse(await readBody(req))
      const validId = kind === 'assets' ? typeof id === 'string' && /^[a-z0-9-]+$/.test(id) : Number.isInteger(id)
      if (!['items', 'assets'].includes(kind) || !validId || typeof done !== 'boolean') {
        return send(res, 400, '{"error":"bad request"}')
      }
      const progress = await readJson(PROGRESS, { done: {} })
      const key = kind === 'assets' ? 'assets' : 'done'
      progress[key] = progress[key] ?? {}
      if (done) progress[key][id] = new Date().toISOString().slice(0, 10)
      else delete progress[key][id]
      await saveProgress(progress)
      return send(res, 200, '{"ok":true}')
    }

    // Marco testado no jogo: POST /api/tested { id: 1..8, done }
    if (req.method === 'POST' && url.pathname === '/api/tested') {
      const { id, done } = JSON.parse(await readBody(req))
      if (!Number.isInteger(id) || id < 1 || id > 9 || typeof done !== 'boolean') return send(res, 400, '{"error":"bad request"}')
      const progress = await readJson(PROGRESS, { done: {} })
      progress.tested = progress.tested ?? {}
      if (done) progress.tested[id] = new Date().toISOString().slice(0, 10)
      else delete progress.tested[id]
      await saveProgress(progress)
      return send(res, 200, '{"ok":true}')
    }

    // Envio da folha pelo painel: salva em raw/ com o nome certo, fatia e marca como feito.
    if (req.method === 'POST' && url.pathname === '/api/upload') {
      const kind = url.searchParams.get('kind')
      const id = url.searchParams.get('id') ?? ''
      const replace = url.searchParams.get('replace') === '1'
      const catalog = await readJson(CATALOG, [])
      const progress = await readJson(PROGRESS, { done: {} })
      const assets = await readJson(ASSETS, { groups: {}, batches: [] })
      const state = await boardState(catalog, progress, assets)
      const entry =
        kind === 'items'
          ? state.batches.find((b) => String(b.batch) === id)
          : kind === 'assets'
            ? state.assetBatches.find((b) => b.id === id)
            : undefined
      if (!entry) return send(res, 404, '{"error":"lote não encontrado"}')

      const sliceLine = entry.commands.split('\n').find((l) => l.startsWith('npm run '))
      const tokens = sliceLine?.slice('npm run '.length).split(' ').filter(Boolean) ?? []
      const script = tokens[0] === 'slice' ? 'slice-sheet.mjs' : tokens[0] === 'slice:assets' ? 'slice-assets.mjs' : null
      const args = tokens.slice(tokens.indexOf('--') + 1)
      const rel = args.find((a) => a === entry.raw)
      if (!script || !rel || !args.every((a) => /^[A-Za-z0-9_./=:-]+$/.test(a))) {
        return send(res, 500, '{"error":"não consegui montar o comando de fatiar"}')
      }

      const body = Buffer.concat(await collect(req))
      const isImage =
        (body[0] === 0x89 && body[1] === 0x50) || (body[0] === 0xff && body[1] === 0xd8) || body.subarray(8, 12).toString() === 'WEBP'
      if (body.length < 50_000 || !isImage) {
        return send(res, 400, JSON.stringify({ error: 'Isso não parece uma folha de imagem (PNG, JPG ou WebP, com mais de 50 KB).' }))
      }

      const target = path.join(ROOT, rel)
      await mkdir(path.dirname(target), { recursive: true })
      if (existsSync(target)) {
        if (!replace) return send(res, 409, JSON.stringify({ error: `${rel} já existe`, exists: true }))
        const archive = path.join(path.dirname(target), '_old')
        await mkdir(archive, { recursive: true })
        await rename(target, path.join(archive, `${Date.now()}-${path.basename(rel)}`))
      }
      await writeFile(target, body)

      const run = await new Promise((resolve) => {
        execFile(process.execPath, [path.join(ROOT, 'scripts', script), ...args], { cwd: ROOT }, (error, stdout, stderr) =>
          resolve({ ok: !error, output: `${stdout}${stderr}`.trim() }),
        )
      })
      if (run.ok && entry.group !== 'achievements') {
        const key = kind === 'assets' ? 'assets' : 'done'
        progress[key] = progress[key] ?? {}
        progress[key][kind === 'assets' ? id : Number(id)] = new Date().toISOString().slice(0, 10)
        await saveProgress(progress)
        if (kind === 'items') {
          await new Promise((resolve) => execFile(process.execPath, [path.join(ROOT, 'scripts', 'export-items.mjs')], { cwd: ROOT }, resolve))
        }
      } else if (!run.ok) {
        await rename(target, `${target}.falhou`).catch(() => undefined)
      }
      return send(res, run.ok ? 200 : 422, JSON.stringify({ ok: run.ok, output: run.output.slice(-1500) }))
    }

    // Folhas de conquistas ficam fora da pasta publicada pelo Vite.
    const raw = /^\/(raw|tools\/art-board\/achievement-sheets)\/([a-z0-9-]+\.png)$/.exec(url.pathname)
    if (req.method === 'GET' && raw) {
      try {
        return send(res, 200, await readFile(path.join(ROOT, raw[1], raw[2])), 'image/png')
      } catch {
        return send(res, 404, '{}')
      }
    }

    // Miniaturas: /img/<pasta>[/<subpasta>]/<arquivo>.png (só dentro de public/assets).
    const img = /^\/img\/([a-z]+(?:\/[a-z]+)?)\/([a-z0-9-]+\.png)$/.exec(url.pathname)
    if (req.method === 'GET' && img) {
      try {
        return send(res, 200, await readFile(path.join(PUBLIC_ASSETS, img[1], img[2])), 'image/png')
      } catch {
        return send(res, 404, '{}')
      }
    }

    send(res, 404, '{"error":"not found"}')
  } catch (error) {
    send(res, 500, JSON.stringify({ error: String(error) }))
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Painel de imagens: http://localhost:${PORT}`)
})
