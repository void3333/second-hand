# TASKS.md

Formato: [ ] pendente, [x] feito. Cada tarefa: dono, arquivos-alvo, critério de aceite.
Tarefas pequenas (cabem em uma sessão). Tarefa grande vira subtarefas antes de começar.

## Como este roadmap funciona
- **MVP (Fases 0-3)**: 30 itens, 1 cenário, sem backend. Meta: jogável e publicado no dia 10.
- **Fases 4-5**: Pix e medição. A Fase 6 em diante só começa depois da decisão do dia 20.
- **Pós-MVP (Fases 6-11)**: o jogo cresce por **versões** (v0.2, v0.3...). Cada versão tem tema, lista fechada de tarefas e um critério de "pronto para lançar".
- Regra de ouro: toda versão deve ser jogável e publicável sozinha. Nada de versão "quebrada no meio".
- Ideias novas vão para IDEIAS.md, não para cá. Só entram aqui quando viram tarefa com aceite.
- Nenhuma tarefa pós-MVP começa antes da Fase 5 (decisão do dia 20), exceto as marcadas como "dívida técnica".

## Fase 0 — Preparação (humano)
- [x] Criar projeto Vite react-ts em D:\DEV, instalar zustand e vitest, commit inicial. (humano)
- [x] Copiar AGENTS.md, CLAUDE.md, GAME_DESIGN.md, TASKS.md, STATE.md para a raiz. (humano)
- [ ] Candidatura ao Google H5 Games Ads (por candidatura, aprovação não garantida). (humano)

## Fase 1 — Núcleo (dias 1-2)
- [x] T1 (Claude) `src/sim/*`: estado do jogo (dinheiro, estoque, reputação, dia) e funções puras de compra/venda/reparo.
  Aceite: sem React; testes Vitest cobrindo compra, venda, reparo, estoque cheio e dinheiro insuficiente.
- [x] T2 (GPT) `src/data/items.json`: 30 itens no esquema do GAME_DESIGN.md.
  Aceite: JSON válido, preços plausíveis em R$ de 1999, nomes genéricos sem marcas.
- [x] T3 (Codex) `scripts/slice-sheet`: recortar a folha de sprites e remover o magenta.
  Aceite: gera PNGs com fundo transparente em `public/assets/items/`, sem borda rosa.

## Fase 2 — Jogo jogável (dias 3-9)
- [x] T4 (Claude) UI: loja, inventário, tela de oferta, avaliação, negociação.
  - [x] T4a: primeira fatia jogável (oferta, estoque, venda, próximo dia).
  - [x] T4b: avaliação (Inspecionar no estoque).
  - [x] T4b2: reparo na UI (só após achar defeito).
  - [x] T4c: negociação de compra (contraproposta do jogador).
- [x] T5 (Claude) Compradores e vendedores procedurais. Dividir em:
  - [x] T5a: venda com comprador. Cada dia chegam compradores com preço máximo oculto (% do valor real do item); o jogador pede um preço.
    Aceite: `src/sim/buyers.ts` puro e determinístico, com testes; a UI deixa de usar preço digitado sem comprador.
  - [x] T5b: 3 tipos de cliente (ex.: pechinchador, colecionador, apressado) com regras de preço e paciência próprias.
    Aceite: cada tipo tem teste de comportamento; o tipo aparece na UI sem revelar o preço máximo.
  - [x] T5c: negociação de venda (aceitar, contraproposta, recusar), espelhando `negotiate.ts`.
    Aceite: mesmas constantes configuráveis no topo do arquivo; testes de aceitar/recusar/sair.
  - [x] T5d: reputação ligada à venda: vender falso/defeituoso sem avisar derrota a reputação; vender honesto sobe.
    Aceite: testes em `sim`; reputação afeta a frequência/qualidade dos clientes.
- [x] T6 (Claude) Salvamento local e tutorial. Dividir em:
  - [x] T6a: salvar/carregar `GameState` + `findings` + `negotiation` em localStorage, com campo `version` no save.
    Aceite: recarregar a página mantém o jogo; save corrompido ou de versão antiga não quebra (cai em jogo novo).
  - [x] T6b: botão "Novo jogo" com confirmação e "Apagar save".
  - [x] T6c: tutorial curto (3-5 passos) na primeira partida, pulável.
    Aceite: aparece só uma vez; não bloqueia o jogo.
- [ ] T7 (GPT) Arte dos 30 itens em lotes de 5 + cenário da loja.
  Aceite: 30 PNGs em `public/assets/items/` (lotes 1-6) e 1 cenário de fundo; estética PS1 consistente.
- [ ] T8 (Codex) Playwright: fluxo comprar -> avaliar -> vender.
  Aceite: teste e2e verde no CI/local; cobre negociação de compra e venda.
- [x] T8b (Claude) Condição de fim/derrota e meta do MVP: o que acontece com dinheiro zerado e estoque vazio; meta de dias ou de patrimônio.
  Aceite: tela de fim com resumo (dias, lucro, reputação) e botão de recomeçar; testes em `sim`.
- [x] T8c (Claude) Balanceamento inicial: preço dos reparos, probabilidades de erro da inspeção e margens, em constantes únicas.
  Aceite: simulação automática de 1000 partidas por bot simples; mediana de lucro positiva e sem estratégia trivial que quebre o jogo.

- [ ] T-alpha (Claude) Versão alpha jogável: ato único de 122 dias (1/9 a 31/12/1999), aluguel semanal crescente, 3 lugares (garagem, lojinha, galeria), 10 melhorias, vendedores com perfil (honesto, apertado, esquisito), mercadoria roubada com pistas, fiscalização e atenção da polícia, 10 eventos, encomendas, garimpo noturno, 14 metas, 6 finais, tutorial do Tio Zé, save. 1001 itens no catálogo; arte que falta aparece como placeholder liso.
  Aceite: bot joga 12 partidas até o fim sem erro; telas renderizam; lint, tsc e testes verdes. Falta: mais finais de derrota e eventos de meio de jogo (balanceamento T8c feito).
- [ ] T-arte (Claude) Painel de arte com abas (itens, cenários, camadas, personagens, UI, props, texturas, efeitos): 97 lotes / 264 assets além dos itens, fatiador `scripts/slice-assets.mjs` (modos keyed, frames, layer, opaque).
  Aceite: `npm run art`; art/assets.json; testes do fatiador e do catálogo.
  - [x] Amostra do marco 7: rua à noite, bancada de reparo e balcão (lotes `scenes-08`, `scenes-10` e `scenes-11`).
  - [x] Continuação do marco 7: banca de jornal, loja do Tigrão e camada da parede da garagem (lotes `scenes-12`, `scenes-16` e `layers-01`).
  - [x] Camadas restantes da garagem: piso, balcão e prateleiras (lotes `layers-02`, `layers-03` e `layers-04`), conferidas juntas em uma prévia.
  - [x] Camadas da lojinha: parede, piso, balcão e prateleiras (lotes `layers-05` a `layers-08`), conferidas juntas em uma prévia.
  - [x] Produção de arte do marco 7 concluída (54/54 lotes): camadas da galeria, personagens, props, texturas e efeitos registrados no painel.

## Fase 3 — Publicação (dia 10)
- [ ] T9 (Codex) Build e deploy estático (GitHub Pages ou Cloudflare Pages).
  Aceite: URL pública; build abaixo do limite de tamanho do CrazyGames (conferir o limite atual).
- [ ] T9b (Codex) Pacote para portais: arquivo zip do build, ícone, capturas de tela, descrição em pt-BR e en.
- [ ] T10 (humano) Enviar ao CrazyGames (Basic Launch, 7-21 dias, sem monetização) e publicar no itch.io grátis.

## Fase 4 — Pix premium (dias 11-14)
- [ ] T11 (Claude escreve, Codex revisa) Função serverless: criar pagamento Pix, mostrar QR/Copia e Cola, liberar acesso só por webhook confirmado.
- [ ] T12 (humano) Conta no provedor (Mercado Pago ou InfinitePay), verificações e credenciais. Agentes NÃO tocam em credenciais.
- [ ] Definir o que o Pix libera (ex.: apoiar o jogo, itens cosméticos, lojas extras). Decisão do humano antes de codar.

## Fase 5 — Medir (dias 15-20)
- [ ] T20 (Codex) Telemetria mínima e anônima, sem dados pessoais: sessões, tempo médio, dias jogados, onde o jogador para. Aprovação do humano para qualquer serviço externo.
- [ ] Balancear com dados do Basic Launch (tempo médio, retenção D1, conversão).
- [ ] Decidir: continuar, mudar ou parar. Registrar a decisão em STATE.md.

---
# Pós-MVP: o jogo de longo prazo
Cada versão = 3-6 semanas, tema único, lançamento com nota de atualização em português. Se uma tarefa não cabe no tema da versão, vai para a próxima.

## Fase 6 — Fundação para crescer (dívida técnica, antes da v0.2)
Meta de longo prazo: milhares de itens. O MVP continua com 30.
- [ ] T13 (Codex) `src/data/catalog.test.ts`: validar o catálogo inteiro.
  Aceite: ids únicos; defectChance e fakeChance entre 0 e 1; basePrice > 0; categoria e raridade válidas; arquivo da imagem existe em public/assets/items/.
- [ ] T14 (GPT) Dividir `items.json` em um arquivo por categoria em `src/data/items/` e juntar em `src/store/catalog.ts`.
  Aceite: mesmo catálogo de antes, testes passando.
- [ ] T15 (Claude) Tornar `Category` extensível (nova categoria = 1 linha) e criar convenção de id (`<categoria>-<número de 3 dígitos>`).
  Aceite: adicionar categoria de teste sem mexer na UI.
- [ ] T16 (Codex) Pipeline de imagens: gerar versão 128x128 para a UI e manter 512x512 só para a oferta; `loading="lazy"` no estoque.
  Aceite: build abaixo do limite do CrazyGames.
- [ ] T17 (GPT) Regras de balanceamento do catálogo: faixas de preço, defectChance e fakeChance por raridade.
  Aceite: documento curto em GAME_DESIGN.md e o T13 validando as faixas.
- [ ] T21 (Claude) Migração de save: função `migrate(save)` por versão, com teste para cada versão publicada.
  Aceite: save da v0.1 abre na versão nova sem perda.
- [ ] T22 (Codex) Rotina de release: `npm run release` (lint, testes, e2e, build, tag git) e modelo de nota de atualização em `docs/CHANGELOG.md`.
  Aceite: um comando gera a versão publicável.
- [ ] T23 (Claude) Internacionalização: textos do jogo saem do código para `src/data/text/pt-BR.json`; estrutura pronta para en.
  Aceite: nenhuma string de jogo hardcoded em `src/ui`; trocar o idioma é um arquivo.

## Fase 7 — v0.2 "Mais variedade" (catálogo e clientes)
- [ ] T18 (humano gera, Claude preparou o fluxo) Arte dos 971 itens novos em 195 lotes de 5, pelo painel `npm run art` (ver art/README.md).
  Aceite: `art/progress.json` com todos os lotes; cada lote fatiado e commitado; teste do catálogo verde. Meta da v0.2: 100 itens; o restante segue em paralelo, sem prazo.
  - [x] Meta da v0.2: pelo menos 100 itens com sprites fatiados e registrados no painel.
  - [x] Acrescentar um fliperama épico e dois lendários bizarros com arte exportada para o jogo.
  - [x] Ampliar o conjunto de lendários com o Projetor de Domingo ao Avesso e o Drive de Disquete de Cinco Lados. Acrescentar o Fone de Ouvido para Três Orelhas como épico.
  - [ ] Última leva de arte após o lote 150, em espera até pedido explícito do dono. Gerar apenas itens incomuns, épicos e lendários para o meio e o fim do jogo; priorizar silhuetas elaboradas, cores fortes e alguns protótipos bizarros. Preservar o lote 154 já concluído.
  - [ ] Integrar o único item Sinistro (`video-900.png`) com sorteio separado de 1 em 100.000 por oferta elegível e apresentação de raridade (Claude, `src/sim` e `src/ui`).
  - [x] Revisão da arte até o lote 150+ (Claude, 04/12): 755 de 1001 itens com arte, sem arquivo vazio ou duplicado; toda imagem usada, exceto `video-900.png` (Sinistro).
  - [ ] Ficha do item Sinistro em `art/catalog.json` (GPT/Codex: nome, preço, categoria), antes da integração no jogo.
- [x] Overhaul da interface (Claude, 04/12): sem rolagem em nenhuma tela, arte "caderno de loja", palco escalado para telas grandes, versão só no título.
- [x] Manipulação de itens na prateleira (Claude, 04/12): segurar e flutuar, fantasma de encaixe/troca/não cabe, girar com R/clique direito/rodinha/botão, Esc cancela, toque em tablet verificado.
- [x] Abertura estilo console (Claude, 04/12): letrinhas de marca registrada, logo VOID STUDIOS com som, aviso de saúde e de gravação; toque avança, Esc pula; em todo carregamento (F5 inclusive); "não mostrar mais" na própria abertura ou Opções > Tela.
- [x] Filtro CRT no jogo todo (Claude, 04/12): leve no jogo, forte na abertura; liga/desliga em Opções > Tela.
- [x] Tablet verificado com toque (1024×768, 1180×820, 1280×800, 1366×1024) e PC (1280×720 a 1920×1080); README com prints novos.
- [ ] Arte do logo VOID STUDIOS (hoje em CSS) e ícone de cartão de memória da tela de gravação (GPT, `public/assets/ui/`).
- [ ] Atualizar `docs/ui-style.md` com sem rolagem, caderno de loja e manipulação de itens (Claude).
- [ ] T24 (Claude) Mais tipos de cliente (6+) e de vendedor, com "dicas" de comportamento (pistas, não números).
- [ ] T25 (Claude) Defeitos específicos por categoria (tela queimada, mofo, bateria viciada), cada um com pista própria na inspeção e custo de reparo diferente.
- [ ] T26 (Claude) Ferramentas de avaliação desbloqueáveis (multímetro, lupa) que melhoram a chance de acertar na inspeção.
- [ ] T19 (Claude) `makeOffer` com pesos por categoria (ex.: tendências do dia) quando o catálogo passar de ~200 itens.
  Aceite: sem regressão nos testes de offers.

## Fase 8 — v0.3 "A loja cresce" (progressão)
- [ ] T27 (Claude) Expansão da loja: mais slots de estoque, prateleiras e bancada de reparo (compra com dinheiro).
- [ ] T28 (Claude) Funcionários simples (ex.: técnico que repara mais rápido), com salário diário.
- [ ] T29 (Claude) Custos fixos (aluguel, luz) e consequências de falir.
- [ ] T30 (GPT) Arte: evolução visual da loja a cada expansão.
- [ ] T31 (Claude) Conquistas locais (lista de objetivos) e estatísticas da loja.

## Fase 9 — v0.4 "Mercado vivo" (mundo dinâmico)
- [ ] T32 (Claude) Tendências de mercado por categoria (preço sobe/desce por dias) com aviso no jornal do dia.
- [ ] T33 (Claude) Eventos aleatórios (feira, apreensão, promoção de loja grande, queda de luz).
- [ ] T34 (GPT) Textos: jornal do dia e eventos, tom de 1999, sem marcas reais.
- [ ] T35 (Claude) Séries de itens raros e coleções (completar coleção dá bônus).
- [ ] T36 (Claude) Decisões morais leves: item roubado, vendedor desesperado, golpe. Consequências em reputação e eventos.

## Fase 10 — v0.5 "Modos e rejogabilidade"
- [ ] T37 (Claude) Cenários/lojas diferentes (ex.: bairro, camelô, shopping), cada um com perfil de clientes e itens.
- [ ] T38 (Claude) Modo diário com semente fixa do dia e placar local.
- [ ] T39 (Claude) Dificuldades (relaxado, normal, falência rápida).
- [ ] T40 (GPT) Trilha sonora e efeitos sonoros PS1 originais; opção de mudo.
  Aceite: áudio carrega sob demanda e respeita o limite de tamanho do portal.
- [ ] T41 (Codex) Acessibilidade: teclado completo, contraste, texto escalável, `prefers-reduced-motion`.

## Fase 11 — v1.0 e além (só se os números justificarem)
- [ ] Decidir com dados: precisa de backend (contas, placar online, nuvem)? Requer aprovação humana e revisão de privacidade antes de qualquer Supabase/Notion/servidor.
- [ ] Versão mobile (PWA ou empacotamento) e adaptação de toque.
- [ ] Tradução para inglês e espanhol (usa o T23).
- [ ] Meta de catálogo: 1000+ itens, com pipeline de arte em lotes (T18 repetido).
- [ ] Monetização final: Pix/apoio, anúncios (H5 Games Ads se aprovado), cosméticos. Nunca pay-to-win.

## Rotina contínua (a cada versão)
- [ ] Testes e e2e verdes, `npm run lint` limpo.
- [ ] Save antigo ainda abre (T21).
- [ ] Nota de atualização em pt-BR (T22) e post/descrição no portal.
- [ ] Revisar métricas da versão anterior antes de escolher a próxima (Fase 5 como modelo).
- [ ] Atualizar STATE.md (máx. 10 linhas) e mover ideias aceitas de IDEIAS.md para tarefas.

## Estacionamento de ideias (NÃO ler antes do dia 20)
Ideias novas vão para IDEIAS.md.

## Notas para o painel de arte (placeholders a substituir)
- Ícones de perícia: `skill-haggle`, `skill-appraisal`, `skill-repair`, `skill-scavenge` (hoje: letra inicial; marcado `PLACEHOLDER-ART` em `SkillsPanel.tsx`).
- Ícones de perk (um por perk em `src/sim/skills.ts`) e selo de "nível subiu".
- Retratos: expressões `worried`/`surprised` para Marta, Moura e Tigrão (hoje caem em neutral); moldura redonda `portrait-frame` da aba Pessoas.
- Arte da régua de pechincha (marcador do vendedor, ponteiro, selos ✓/✕) e tíquete do negócio.
- Raridade: 5 níveis (comum, incomum, raro, épico, lendário), mostrada por estrutura (faixa, filete, cantoneiras, pips), sem brilho; moldura por nível pode virar arte.
- Metadados dos itens (`year`, `origin`, `tags`) hoje derivados em `src/ui/rarity.ts`; preencher no `art/catalog.json` (dono: GPT).
- Eventos de vida dos NPCs (`src/story/lives.ts`): imagens de cena para resfriado, feira, blitz.
