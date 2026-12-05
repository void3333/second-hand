# Manual dos agentes

Complementa o `AGENTS.md` com o "como fazer". Leia a seção que a sua tarefa usa.

## 1. Instalar num PC novo
1. **Node 22+** e **git**. Opcionais: `gh` (GitHub CLI, para deploy), **ffmpeg** (para converter áudio) e um navegador Chromium (Chrome, Brave ou Edge) para os testes headless.
2. `git clone https://github.com/void3333/second-hand.git` e depois `cd second-hand` e `npm install`.
3. Branch de trabalho: `feat/alpha-jogavel`. O `main` recebe o mesmo conteúdo quando há publicação.
4. `npm run dev` abre o jogo em http://localhost:5173. O `predev` gera as cópias leves das imagens.

## 2. Comandos
| Comando | O que faz |
| --- | --- |
| `npm run dev` | Jogo em modo desenvolvimento (5173) |
| `npm run build` | `tsc -b`, `vite build` e `dist/`. O `prebuild` otimiza as imagens para `public/assets/web`, e o build **apaga os originais** de `dist/assets/<grupo>`: só as cópias de `web/` são publicadas |
| `npx vite preview --port 5190` | Serve o `dist` como no site |
| `npm run lint` / `npm test` | oxlint / vitest (devem passar antes de qualquer commit) |
| `npm run art` | Painel de arte em http://localhost:5174 (`PORT=5175` se a porta estiver ocupada) |
| `npm run slice -- raw/x.png id1 id2 ...` | Fatia a folha de itens (fundo magenta) em PNGs de 512 px |
| `npm run slice:assets -- keyed raw/x.png nome1 ... --out public/assets/...` | Fatia retratos, UI e props (ver o cabeçalho de `scripts/slice-assets.mjs`) |
| `node art/build-cast.mjs` | Regenera o elenco (300 moradores, semente fixa): `art/cast.json` e `src/data/cast.json` |
| `node art/build-cast-prompts.mjs` | Regenera `art/cast-prompts.md` (prompt-mestre e blocos de 25) |
| `node art/build-cast-art.mjs` | Regenera `src/store/castArt.gen.ts` (quem já tem retrato). **Rode sempre que chegarem retratos novos** |
| `npm run art:assets` | Regenera os lotes de arte do painel (`art/assets.json`) |

## 3. Mapa do código
- `src/sim`: regras puras, determinísticas (semente em `GameState.rngState`), com testes ao lado (`*.test.ts`). Exemplos: `world.ts` (lugares, capacidade, tráfego), `buyers.ts` (clientes e horário de chegada), `sellers.ts`, `negotiate.ts`, `shelf.ts`/`synergy.ts`/`spots.ts` (prateleira, combos e lugares da vitrine), `dayGrade.ts` (estrelas do dia).
- `src/store`: zustand. `gameStore.ts` é o centro (ações, dia, save, histórias). Outros: `residents.ts` (quem interpreta cada vendedor ou cliente, elenco do dia sem repetição), `ambient.ts` (relógio das 8h às 23h30 e luz da hora), `moods.ts` (frases da manhã), `events.ts` (eventos para som e efeitos).
- `src/story`: `engine.ts` (cenas, falas e escolhas; texto com `{nome}` e `{a|b}`), `scenes.ts` (capítulos), `lives.ts` (conversas com NPCs fixos), `encounters.ts` (conversas com os moradores no balcão e consequências que voltam dias depois).
- `src/ui`: React. `GameScreen.tsx` monta o palco 1280×720 escalado (`--ui-z`).
- `src/audio`: `engine.ts` (efeitos sintetizados, música gravada por cena, chuva gravada), `tracks.ts` (faixas por cena), `music.ts` (música gerada nas cenas sem faixa).
- `src/data`: JSON do jogo (itens e elenco). `public/assets`: arte (originais) e `web/` (gerado; não edite à mão). `public/audio`: música e ambiente **CC0** com `CREDITS.md`.

## 4. Painel de arte (Codex opera)
`npm run art`, depois http://localhost:5174.
- `/`: **observação** para o humano: KPIs, marcos (tiers), cartões com miniatura, folha bruta e recortes, e a ficha do morador.
- `/agente`: bancada do agente: prompt pronto, comandos e envio da imagem.
- API:
  - `GET /api/next?group=cast`: próximo lote pendente (grupos: `cast`, `items`, `characters`, `ui`...), com `prompt`, `names` (ids na ordem de leitura), `raw` (nome do arquivo em `raw/`), `commands` e `commit`.
  - `POST /api/upload?kind=assets&id=<id>`, com os bytes da imagem no corpo: salva em `raw/`, fatia e marca como feito. Use `&replace=1` para refazer.
  - `POST /api/done {kind,id,done}`: marca ou desmarca à mão. `POST /api/tested {id,done}`: marco testado no jogo.
- Retratos do elenco: cada `cast-NN` é **uma folha com 3 rostos** (neutral, happy, angry) de um morador, que vira `public/assets/characters/cast/<id>-<face>.png`. O prompt de cada um está no lote e em `art/cast-prompts.md`.
- **Depois de importar retratos:** `node art/build-cast-art.mjs`, confira no painel (folha × recortes) e commite `raw/`, `public/assets/characters/cast/`, `art/progress.json` e `src/store/castArt.gen.ts`.
- Regras da arte: fundo magenta #FF00FF para fatiar, nada de marca real, retratos com 512 px de altura, e o gênero e a idade da ficha batendo com o rosto.

## 5. Verificar no navegador (headless)
Os testes visuais usam um Chromium via DevTools Protocol (script Node próprio, sem dependência nova). Sirva o `dist` com `vite preview --port 5190` e abra `http://localhost:5190/?boot=0` (pula a abertura). Teste em 1280×720, 1024×768 e 1920×1080. O e2e oficial com Playwright é a T57 (Codex).

## 6. Deploy (site da organização)
1. `npm run lint`, `npm test` e `npm run build`.
2. Clone (uma vez) `https://github.com/second-hand-game/second-hand-game.github.io`. Apague tudo menos `.git` e `README.md`, copie `dist/` para a raiz e crie `.nojekyll`.
3. Commit `deploy: Second Hand build <N>.<hash curto do repo do jogo>` e push.
4. Confira com `gh api repos/second-hand-game/second-hand-game.github.io/pages/builds/latest` até aparecer `built <sha>`.

Para outro caminho base: `PAGES_BASE=/sub/ npm run build`.

## 7. Portais e monetização
Ver `docs/PUBLICAR.md` (itch.io, CrazyGames e doações). Contas e dados de pagamento são sempre do humano; nenhum agente cria conta nem guarda chave.

## 8. Convenções que já mordem
- `predev`/`prebuild` só otimizam os grupos listados em `scripts/optimize-web.mjs`. Pasta nova de imagem precisa entrar lá **e** em `WEB_EXT` (`src/ui/format.ts`), senão some do site.
- Saves antigos precisam abrir: campos novos no estado são opcionais ou normalizados (`normalizeShelf`, `story: { ...padrão, ...salvo }`).
- Hash para sorteio: sempre `>>> 0` depois de `^`, senão o número fica negativo e `lista[h % n]` vira `undefined`.
- Textos do jogo em pt-BR natural de 1999: humor de bairro sim, preconceito não.
