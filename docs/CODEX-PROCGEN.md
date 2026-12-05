# Codex: geradores procedurais (rejogabilidade quase infinita)

Pasta de trabalho: **`C:\Users\georg\second-hand-codex`** (git worktree, branch **`codex/procgen`**).
O Claude trabalha ao mesmo tempo em `C:\Users\georg\second-hand` (branch `feat/alpha-jogavel`), mexendo em `src/ui`, `src/sim`, `src/store` e `src/audio`. **Não edite essas pastas.** Assim os dois trabalhos não se chocam e o merge é limpo.

## Sua pasta: `src/procgen/` (nova, sua)
Geradores puros em TypeScript: recebem uma semente (`seed: number`) e um contexto simples, e devolvem dados. A mesma semente sempre devolve o mesmo resultado. O Claude liga cada gerador ao jogo depois.

Regras:
- Sem React e sem importar de `src/store`, `src/ui` ou `src/audio`. Pode importar **tipos** de `src/sim/types.ts` e o RNG `nextRandom` de `src/sim/rng.ts`.
- Textos em **português do Brasil, com acentos**, tom de 1999, bairro, garagem, humor seco. **Nenhuma marca, produto, pessoa ou música real.**
- Apelidos nunca descrevem corpo, cor de pele, cabelo ou origem (regra do AGENTS.md).
- Cada gerador tem um `*.test.ts` com:
  - determinismo (a mesma semente dá o mesmo resultado);
  - variedade (1.000 sementes geram pelo menos X% de resultados diferentes);
  - textos sem `{placeholder}` sobrando, sem espaço duplo e sem marca real (lista proibida no teste).
- `npm run lint` e `npm test` passando antes de cada commit. Commits pequenos em pt-BR, na branch `codex/procgen`, com push.
- Um arquivo `src/procgen/index.ts` exporta tudo, e cada gerador tem um comentário de 2 linhas dizendo para que serve.

## Fila (faça na ordem; cada item é um commit)

1. [x] **`grammar.ts`: motor de gramática** (no estilo do Tracery, escrito do zero). Regras `#simbolo#`, modificadores (`.maiuscula`, `.plural`, artigo `o/a/um/uma` com gênero), escolha ponderada, sem repetir a mesma expansão duas vezes seguidas. Tudo com semente. É a base dos outros geradores. Motor ponderado com concordância e testes de diversidade.

2. [x] **`flavor.ts`: frase da carta do item.** Cartas com 25 observações em cada uma das 12 categorias e mais de 10 mil combinações testadas.
   - `flavorFor(seed, { name, category, rarity, condition })` devolve 1 ou 2 frases curtas.
   - Condição: `'lixo' | 'usado' | 'bom' | 'impecavel' | 'defeito' | 'falso' | 'reparado'`.
   - Pelo menos 25 regras por categoria (as 12 de `CATEGORIES`), mais variações por raridade (lendário soa mítico, comum soa banal ou triste) e por condição.
   - Meta: mais de 10.000 frases distintas.

3. [x] **`provenance.ts`: a procedência de cada unidade.** Origens, marcas de uso, pistas discretas e segredos raros.
   - `provenanceFor(seed, { category, rarity, stolen?, fake? })` devolve:
     - de onde veio (herança da avó, mudança, penhor, sucata, feira de domingo...);
     - uma marca de uso ("adesivo de time raspado", "nome escrito a caneta: 'Lu'", "fita dentro ainda");
     - um segredo opcional (raro).
   - Roubado e falso deixam **pistas sutis** no texto, sem dizer a palavra.

4. [x] **`mail.ts`: correio da manhã** (para o T99). Até quatro correspondências, com entregas, valores sugeridos e cartas em capítulos.
   - `morningMail(seed, ctx)` devolve de 0 a 4 correspondências.
   - Tipos: carta pessoal, cobrança, boleto, pagamento de encomenda, propaganda, recado do Tio Zé, pacote com item (comum, estranho ou épico), carta misteriosa em série (uma história em capítulos ao longo de dias).
   - Formato de cada uma: `{ id, kind, from, subject, body, money?, itemHint?, chainId?, chainStep? }`.
   - `ctx` traz: `{ day, money, reputation, heat, premises, rentDueInDays, lastSales: string[] }`.
   - Sem dinheiro de verdade; os valores são sugestões que o Claude balanceia.

5. [x] **`radio.ts`: rádio AM do bairro.** Vinhetas, notícias do bairro e oportunidades temporárias para demanda, oferta e fiscalização.
   - `radioBulletin(seed, { day, weather, hour })` devolve uma vinheta e de 1 a 3 notícias fictícias do bairro e da cidade em 1999 (feira, falta de luz, time da várzea, bug do milênio, novela fictícia, preço do dólar fictício).
   - Às vezes, uma notícia que **vira oportunidade** de jogo: `{ text, effect?: { kind: 'demand' | 'supply' | 'heat', category?, days } }`.

6. [x] **`runs.ts`: modificadores de partida** (cada partida é diferente). Trinta modificadores em dez eixos, com sorteio sem efeitos concorrentes.
   - `runModifiers(seed)` devolve de 2 a 3 modificadores entre pelo menos 30, por exemplo:
     - "Ano do dólar alto: importados +20%";
     - "Bairro chuvoso";
     - "Rival agressivo na esquina";
     - "Tio Zé generoso";
     - "Feira toda quinta";
     - "Colecionador de rádios na cidade".
   - Cada um: `{ id, name, description, effects: { key: string, value: number }[] }`. As chaves ficam listadas num `type`, e o Claude aplica as regras.
   - Sem combinações que se anulem (teste).

7. [x] **`requests.ts`: pedidos de clientes.** Encomendas nas 12 categorias com quatro perfis, prazo, orçamento e gorjeta.
   - `customerRequest(seed, ctx)` gera encomendas com motivo e personalidade: "Meu pai faz 60 anos, quero um rádio igual ao dele", "Preciso de uma fita de vídeo para gravar o casamento até sexta".
   - Formato: `{ text, wants: { category?, tag?, maxPrice?, rarityMin? }, deadlineDays, tipPct, mood }`.

8. [x] **`nightEvents.ts`: atividades da madrugada** (para o T100). Cinco situações com escolhas, riscos e resultados ponderados.
   - Tabela gerada de situações de madrugada (garimpo no ferro-velho, conserto na bancada, rádio pirata, feira clandestina, ajudar vizinho), cada uma com 2 ou 3 escolhas e resultados com chance.
   - Formato: `{ id, title, text, choices: { label, risk: 0-1, outcomes: { chance, text, money?, item?, heat?, rep? }[] }[] }`.

9. [ ] **Balanceamento:** o teste dos bots já cobre os 30 modificadores em 20 sementes por perfil e sinaliza vitória acima de 90% ou abaixo de 5%. Falta rodar com os efeitos integrados e registrar o relatório. Para o teste, a nova partida deve registrar em `game.runModifiers` a lista efetivamente aplicada a partir da semente inicial. Rode com `BALANCE=procgen` e `npm test -- src/store/balance.test.ts --disableConsoleIntercept`. As taxas agrupam partidas em que cada modificador aparece junto com outros e servem para triagem.
   - Referência do jogo atual, sem modificadores (20 partidas por perfil): novato 0/20, cuidadoso 19/20, esperto 8/20, arriscado 0/20.

## Ao terminar cada item
Atualize a linha do item aqui com `[x]` e uma frase do que saiu. Não mexa em `STATE.md` nem em `TASKS.md` (é o Claude quem junta tudo no merge).
