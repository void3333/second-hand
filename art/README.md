# Fluxo de imagens (1001 itens)

> **Atual:** o painel é operado pelo Codex. `/` é a página de observação e `/agente` a bancada; API e fluxo dos retratos do elenco em `docs/AGENTES.md` §4. O texto abaixo é o fluxo manual antigo, ainda válido.

Os lotes 1 a 6 (30 itens) já estão feitos e aparecem no painel em "Feitos". Faltam 971, em 195 lotes de 5 (lotes 7 a 201).

## Como usar
1. `npm run art` e abra http://localhost:5174 (o painel abre no primeiro lote pendente).
2. No chat de imagens, **anexe `raw/lote1.png`** (folha de referência de estilo) e cole o prompt (botão "Copiar prompt").
3. Baixe a imagem gerada.
4. No PowerShell, em `D:\DEV`: clique em "Marcar como feito" no painel (cria/atualiza `art/progress.json`), copie os comandos do painel e cole. Eles movem o PNG de Downloads para `raw/`, fatiam e commitam.
5. Confira os 5 sprites no painel (as miniaturas aparecem quando o arquivo existe). Se algum ficou ruim, gere o lote de novo e repita o passo 4.

## Arquivos
- `art/catalog.json`: catálogo-mestre, um objeto por item (id, name, category, basePrice, rarity, defectChance, fakeChance, image, subject, family, variant, batch, slot, art). **É a fonte da verdade da arte.** Pode editar à mão.
- `art/bases/*.txt`: famílias de itens usadas para gerar o catálogo. `npm run art:build` regenera tudo (sobrescreve `catalog.json`!).
- `art/progress.json`: lotes feitos (data). Vai para o commit junto com as imagens.
- `art/lib.mjs`: montagem de prompts e comandos. `tools/art-board/`: servidor e página do painel.

## Pendências de integração (não fazem parte do fluxo de imagens)
- Os 30 itens antigos têm ids de 2 dígitos (`audio-01`) no jogo; o catálogo-mestre os chama `audio-001` com `legacyId`. A renomeação dos arquivos e a leitura do catálogo pelo jogo ficam para T14/T15.
- `Category` no código só tem 5 valores; o catálogo usa 12. T15 precisa rodar antes de o jogo importar os itens novos.
