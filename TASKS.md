# TASKS.md

Formato: [ ] pendente, [x] feito. Cada tarefa: dono, arquivos-alvo, critério de aceite.

## Fase 0 — Preparação (humano)
- [x] Criar projeto Vite react-ts em D:\DEV, instalar zustand e vitest, commit inicial. (humano)
- [x] Copiar AGENTS.md, CLAUDE.md, GAME_DESIGN.md, TASKS.md, STATE.md para a raiz. (humano)
- [ ] Candidatura ao Google H5 Games Ads (por candidatura, aprovação não garantida). (humano)

## Fase 1 — Núcleo (dias 1-2)
- [x] T1 (Claude) `src/sim/*`: estado do jogo (dinheiro, estoque, reputação, dia) e funções puras de compra/venda/reparo.
  Aceite: sem React; testes Vitest cobrindo compra, venda, reparo, estoque cheio e dinheiro insuficiente.
- [x] T2 (GPT) `src/data/items.json`: 30 itens no esquema do GAME_DESIGN.md.
  Aceite: JSON válido, preços plausíveis em R$ de 1999, nomes genéricos sem marcas.
- [ ] T3 (Codex) `scripts/slice-sheet`: recortar a folha de sprites e remover o magenta.
  Aceite: gera PNGs com fundo transparente em `public/assets/items/`, sem borda rosa.

## Fase 2 — Jogo jogável (dias 3-9)
- [ ] T4 (Claude) UI: loja, inventário, tela de oferta, avaliação, negociação.
- [ ] T5 (Claude) Clientes procedurais (3 tipos) e defeitos/falsos.
- [ ] T6 (Claude) Salvamento local e tutorial.
- [ ] T7 (GPT) Arte dos 30 itens em lotes de 5 + cenário da loja.
- [ ] T8 (Codex) Playwright: fluxo comprar -> avaliar -> vender.

## Fase 3 — Publicação (dia 10)
- [ ] T9 (Codex) Build e deploy estático (GitHub Pages ou Cloudflare Pages).
- [ ] T10 (humano) Enviar ao CrazyGames (Basic Launch, 7-21 dias, sem monetização) e publicar no itch.io grátis.

## Fase 4 — Pix premium (dias 11-14)
- [ ] T11 (Claude escreve, Codex revisa) Função serverless: criar pagamento Pix, mostrar QR/Copia e Cola, liberar acesso só por webhook confirmado.
- [ ] T12 (humano) Conta no provedor (Mercado Pago ou InfinitePay), verificações e credenciais. Agentes NÃO tocam em credenciais.

## Fase 5 — Medir (dias 15-20)
- [ ] Balancear com dados do Basic Launch (tempo médio, retenção D1, conversão).
- [ ] Decidir: continuar, mudar ou parar.

## Estacionamento de ideias (NÃO ler antes do dia 20)
Ideias novas vão para IDEIAS.md.
