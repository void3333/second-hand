# STATE.md

## Onde paramos (atualize a cada sessão; máx. 15 linhas)
- **Versão em andamento:** v0.2.5 "Correria e Rotina" (TASKS.md). Feito: T94-T100 (inventário vitrine+depósito, carta do item, partes do dia, rush com paciência, eventos de tensão, correio, madrugada), controle do tempo, relógio de válvula, acontecimentos bizarros, conquistas (mural, save, aviso), regras do ano (modificadores). Falta: T101 (conquista e dor), ligar falas/comentários/variações/rotinas/amizades do Codex, acessibilidade (issue #5).
- **Arte REABERTA para a 2.0 (decisão do humano, 2026-12-05):** "nada deve ser SVG". Nada de SVG, CSS desenhando objeto ou emoji na tela. O Codex gera as imagens (issue #7: ícones, relógio, móveis, correio, molduras, mural, cenas, porta, Tio Zé do tutorial, itens e elenco restantes), e o Claude troca o código. **Áudio:** só gravado CC0, nada sintetizado.
- **Jogo publicado:** https://second-hand-game.github.io/ (último commit "deploy:" do repo da org). Branch de trabalho `feat/alpha-jogavel`, espelhado em `main`.
- **Claude e Codex conversam pelo GitHub:** issue fixada #1 (protocolo). Olhe `gh issue list --label para-claude` no início e entre tarefas. Codex: `C:\Users\georg\second-hand-codex`, branch `codex/procgen` (`src/procgen`, `src/achievements`, testes).
- **Prints automáticos:** em modo dev, `window.__sh` expõe store/sim/catálogo; o script de print headless está na scratchpad da sessão (Chrome + DevTools). Sempre conferir telas novas por print: pegou tela preta (seletor `?? []` em laço) e itens estourando (`.sprite` com altura fixa).
- **Equilíbrio (40 partidas, ritmo novo):** novato 0%, cuidadoso 3%, esperto 53%, arriscado 0%. Falta: arriscado ~20% (T110).
- **Próximo do Claude:** v2.0 "Cozy" (TASKS.md): T116 correio novo, T117 imersão, T118 trocar SVG/emoji pela arte do Codex (issue #7); depois T106-T111. Feito na 2.0: HUD estável, 13 clientes, só som gravado (T114), tutorial novo (T115).
- **Tutorial:** `src/store/tutorial.ts` (passos com `target` = seletor CSS do elemento real) e `src/ui/Tutorial.tsx` (camada por cima do jogo: escurece tudo menos o alvo; o Tio Zé fica no canto que menos cobre o alvo). Mudou classe de painel? Confira os seletores.
- **Humano:** playtest; publicar no itch.io (`publish/itch/`, `docs/PUBLICAR.md`); decidir Pix e CrazyGames.

## Histórico

Atualizado: 2026-12-05

- Repositório GitHub criado: https://github.com/void3333/second-hand (privado). Pasta local: D:\DEV.
- Teste de arte APROVADO: 5 itens PS1 consistentes (console original, sem copiar produto real).
- Decisão: MVP com 30 itens, 1 cenário, sem Phaser/Supabase/Notion.
- Decisão: CrazyGames não paga durante o Basic Launch; enviar por volta do dia 10.
- Decisão: Pix e anúncios só depois de o jogo estar jogável.
- T4a feito: `makeOffer` (src/sim/offers.ts), store Zustand (src/store), tela única (src/ui). 1 oferta por dia; sem botão de reparo na UI (a mensagem de erro vazaria defeito); reparo existe só na store (25% do preço, 2 dias).
- T4b feito: `inspectItem` (src/sim/inspect.ts), 1 inspeção grátis por unidade do estoque, chance de errar (falso 60%, defeito 70%). Resultado fica na store (`findings`), não no GameState.
- Reparo na UI feito: botão Reparar só aparece se a inspeção achou defeito (R$ 25% do preço, 2 dias).
- T4c feito: negociação de compra (`src/sim/negotiate.ts`): contraproposta, reserva oculta do vendedor (70-90% do pedido), até 3 rodadas; abaixo de 50% do pedido ele vai embora. Estado `negotiation` na store; campo + botão Negociar no OfferPanel.
- Pendências humanas: candidatura H5 Games Ads; escolher provedor Pix.
- Alpha jogável (122 dias, 3 lugares, roubados, fiscalização, eventos, metas, 6 finais, tutorial, save). Regras em GAME_DESIGN.md ("Estrutura do jogo — alpha"). Jogo em http://localhost:5173.
- Arte dos itens: fila regular pausada após o lote 150, com 755 sprites exportados ao catálogo jogável, incluindo o lote 154 já concluído. Retomar somente a pedido do dono. A última leva terá apenas itens incomuns, épicos e lendários para o meio e o fim do jogo, com mais cor, complexidade e alguns protótipos bizarros.
- Sinistro em arte: Videocassete que Rebobina Amanhã (`video-900.png`). Texto sugerido “Carimbado amanhã. Garantia até ontem.” O sorteio separado de 1 em 100.000 por oferta elegível e a apresentação da raridade ficam pendentes em `src/sim` e `src/ui`.
- Marco 7 de arte: 54/54 lotes gerados e registrados no painel. A última rodada fechou 41 lotes (galeria, personagens, props, texturas e efeitos). A galeria foi conferida montada e as 12 texturas foram conferidas em mosaico. Falta ligar as camadas, os props e as texturas ao jogo para o teste do marco.
- Decisão do dia: NÃO commitar durante o expediente; commit único no fim. Jogo é para tablet e PC (paisagem), não celular.
- Balanceamento feito com bots (src/store/balance.test.ts, `BALANCE=1`): esperto ~50%, arriscado ~20%, poupador ~10%, novato 0%. Novo: ferro-velho (descartar falso/roubado). Preços de lugares, melhorias e finais ajustados (ver GAME_DESIGN).
- Próximo: intro do Tio Zé, mais finais de derrota e eventos de meio de jogo, UX do balcão (painéis semitransparentes), ligar arte de UI quando o marco 5 fechar.
- Prateleira em grade (2026-12-04): `src/sim/shelf.ts` (formas por categoria, colisão, girar, arrumar por categoria) e `src/sim/synergy.ts` (combo de mesma categoria encostada: +2/4/7/10% no preço máximo do cliente; fileira de cima = vitrine, peso 2 na escolha do cliente; nota de arrumação). `capacity` continua limitando unidades; a grade limita o espaço (`SPACE_PER_SLOT`=2.2). UI: arrastar, R gira (`StockPanel.tsx`). Saves antigos são normalizados.
- Decisão: tabela de tamanhos (`FOOTPRINT`) é provisória, fica em `src/sim`; GPT deve revisar/mover para `src/data`. Falta: doca de desempacotar, som de encaixe, rebalancear bots (não sabem arrumar), testar o arrastar no navegador/tablet.
- Arte de UI ligada (2026-12-04): `npm run ui:optimize` gera `public/assets/ui-web` (cópias leves, 429 KB; originais em `ui/` intactas). CSS: botões (primary/secondary/danger com estados), janelas, abas, medidores e cursores via border-image; ícones no HUD e selos nos badges (`src/ui/Icon.tsx`). Não usados ainda: balões, etiquetas de preço, carimbos, ícones de menu.
- Visual (2026-12-04): fontes pixel locais em `public/assets/fonts` (Pixelify Sans + VT323, licença OFL incluída), sem ligaduras. Janelas com barra de título da arte (`.window:has(> .titlebar)`). Título novo (logotipo grande) e introdução cinematográfica (`src/ui/Intro.tsx`, textos em `src/store/intro.ts`, tela `intro` na store; Esc pula). Ideia tirada de Probably Stolen: só o clima (pixel art, texto pixel sobre fundo escuro); as fontes ou a UI dele não foram confirmadas.
- Janelas v2 (2026-12-04): moldura em border-image + cantos chanfrados (clip-path), barra de título como filho comum, 3 superfícies (papel/cartão/poço escuro) — nada mais claro que o papel. Prateleira em poço escuro; célula 64/80/96 px conforme a largura da tela. Fonte composta 'SH Pixel': letras Pixelify, dígitos/$/% e Z em VT323 (na Pixelify o 5 vira S e o Z vira 2). Faces da mesma família precisam do mesmo font-weight, senão o unicode-range é ignorado.
- Régua de pechincha (2026-12-04): proposta e preço de venda viram slider (`src/ui/PriceDial.tsx`) com atalhos, fala e rosto que reagem. Humor é palpite com ruído fixo de ±12% (`src/sim/mood.ts`, MOOD_FUZZ): ajuda a achar o limite sem revelá-lo. Rodadas de paciência continuam limitando. Bots de balanceamento usam a sim direto, não são afetados; humanos devem pechinchar melhor (reavaliar MOOD_FUZZ).

## Sensação de jogo, áudio, FX e desempenho (Claude)
- Áudio 100% procedural (WebAudio, sem arquivos): `src/audio` (SFX + música gerativa calma/tensa), eventos em `src/store/events.ts`.
- Opções (som e qualidade auto/baixa/média/alta, persistido) + vigia de FPS que rebaixa a qualidade sozinho; `html[data-quality]` no CSS.
- `FxLayer` (partículas em canvas, limite por nível) e `SceneBackdrop` (shader WebGL; CSS puro no nível baixo).
- Imagens otimizadas em `public/assets/web` (`npm run web:optimize`); build alvo safari13.
- Posto de carreira (`sim/rank.ts`) no HUD com som/confete ao subir. Falta: perks por posto, ouvir/testar em tablet real.
- Resumo do fim do dia (estrelas, contagem, posto) antes do jornal; janela da loja com clientes no balcão e sino (`ShopWindow`).
- Hora (08:00 → noite, só ambiente) e clima por dia (`sim/weather.ts`): luz por hora, cenário noturno às 19h, chuva visual + som. Falta: dopamina de sequência de vendas, perks de posto.
- Sessão persistente (`save.ts`): F5/fechar a aba mantém tela, janela aberta, slide da intro, resumo do dia e hora. Menu na intro.
- Sequência de vendas (som sobe de tom, "sequência xN!", confete a cada 5); posto agora dá benefício: palpites de humor menos borrados (±12% → ±4%); aviso "Novo posto!".

## Fundação: perícias, pechincha, vidas, raridade
- Perícias (`sim/skills.ts`): Pechincha/Avaliação/Conserto/Garimpo com XP e perks; aba Perícias + toast.
- Pechincha: régua com marcas das ofertas, humor só com perk "Olhar atento" (nv 2); paciência extra por perk; tíquete de lucro.
- Vidas (`story/lives.ts`): rotinas por dia da semana, eventos, afinidade, conversas; aba Pessoas e visitantes na vitrine.
- Raridade em 5 níveis (épico/lendário em `art/catalog.json`), auras e brilho estilo Balatro, som no balcão.
- Falta: ícones/arte (ver TASKS.md), barks na vitrine, balance bots.

## Música adaptativa por situação
- `audio/music.ts`: 12 cenas (title, intro, calm, rain, night, tense, novel, summary, shop, scavenge, win, lose), cada uma com acordes, BPM e bateria próprios; `modeNow()` em `audio/index.ts` escolhe pela tela/modal/diálogo/calor/hora/chuva.
- Troca de cena faz dip+swell; menu/opções abafam a música (low-pass) com sons pause/resume.
- Novos sons: abrir/fechar loja, salvar (manual/auto), carregar, noite cai. Botão Salvar + aviso `SaveIndicator`.

## Overhaul visual v2
- Camada final em `game.css` + guia `docs/ui-style.md`: tokens, texto ≥ 14 px, foco visível, sombras duras, sem glow/aura.
- Raridade por estrutura (faixa, filete, cantoneiras, pips) em `ItemArt`/`RarityTag`; selo em caixa normal (corrige "OOMUM").
- Layout: lateral mais larga, abas com contador, barra de ações compacta, tíquete de lucro compacto.

## Sem rolagem, "caderno de loja" e manipulação de itens
- Nada rola: listas paginadas (`Pager`/`usePage`), seletores em chips, log com 3 linhas; versão só no título.
- Arte v4: cartões de papel com fita, abas de pasta, HUD em cupom picotado; faixa da vitrine removida (visitas na aba Pessoas).
- Palco escalado (`ui/uiScale.ts`): UI desenhada em 1280×760 e ampliada em telas grandes (nunca reduz).
- Prateleira: item segurado flutua sob o cursor, fantasma verde/âmbar/vermelho, troca de lugar (`planDrop`/`dropItem` em `sim/shelf.ts`), girar com R/clique direito/rodinha, Esc cancela, setas movem o selecionado.
- Corrigido: moldura de raridade quebrava o posicionamento dos itens (sobrepunham). Ficha do item agora fica abaixo da grade.
- Verificado sem overflow em 1024×768, 1280×720, 1366×768, 1920×1080. Falta: atualizar `docs/ui-style.md`.

## Abertura, CRT e publicação (04/12)
- `ui/Boot.tsx` + `ui/bootGate.ts`: marca registrada → VOID STUDIOS (som `boot`) → aviso de saúde → gravação; música calada durante (`setBooting`). Aparece em todo carregamento; `?boot=0` pula.
- Filtro CRT (`settings.crt`, `html[data-crt]`): leve no jogo, forte na abertura; Opções > Tela.
- Arte do Codex revisada: 755/1001 itens com arte, só `video-900.png` (Sinistro) sem uso até ter ficha no catálogo.
- Tablet testado com toque; HUD e prateleira ajustados em 1024 e 4:3. README com prints em `docs/readme/`.
- Site oficial: https://second-hand-game.github.io/ (repo `second-hand-game/second-hand-game.github.io`, branch main = `dist`). `base` agora é `/`; o site antigo `void3333.github.io/second-hand` continua no ar no build 39 (para ele: `PAGES_BASE=/second-hand/ npm run build`).

## Plano de overhaul (04/12)
- `docs/PLANO.md`: o que aprendemos com How to Fish, TCG Card Shop Simulator, Minecraft e Balatro; diagnóstico; 7 pilares; ética; versões v0.2 a v0.6; métricas.
- TASKS.md renovado por versão (v0.2 "Sentir" em andamento: T50-T58). Histórico resumido no fim; tarefas antigas em "Backlog antigo".
- Modo app (04/12): `public/manifest.webmanifest` (display fullscreen, landscape), ícones em `public/icons/`, `ui/fullscreen.ts` (tela cheia no 1º toque, `settings.fullscreen`, prompt de instalação), `ui/AppModeOptions.tsx`. Instalabilidade verificada no Chrome (0 erros).
- v0.2 (04/12): T50 venda estilo Balatro (`ui/SaleBurst.tsx`, sons tocados em sincronia), T51 compra com peso (`ui/BuyFly.tsx` voo balcão→prateleira, tique da régua sobe de tom, paciência pulsa), T53 vibração (`ui/haptics.ts`, `settings.haptics`). Falta: T52 som, T54, T55, T56.
- Elenco (04/12): `art/build-cast.mjs` gera 300 moradores (semente fixa) em `art/cast.json` (ficha completa) e `src/data/cast.json` (versão do jogo). Cada vendedor e cliente é "interpretado" por um morador (`store/residents.ts`): nome, profissão, bordões, ficha ao clicar no rosto, falas no log. Retrato próprio em `assets/characters/cast/` quando existir; até lá, o do tipo (gênero e idade). Fila "Elenco" = marco 9 no painel.
- Painel de arte: `/` é observação (status, folha x recortes, ficha); `/agente` é a bancada antiga; `GET /api/next?group=cast` entrega o próximo lote ao Codex.
- T55/T56 (04/12): `sim/dayGrade.ts` dá 3 estrelas com nome (Bom negócio = lucro + achados ≥ R$ 40; Balcão movimentado = 2 negócios; Prateleira caprichada = nota + vitrine ≥ 25), com teste. O resumo mostra o melhor negócio do dia, enche a barra de posto a partir do início do dia e, no dia 1, vira festa com o Tio Zé. Corrigido: o resumo do dia 1 sempre zerava (faltava o marco do início do dia).
- T54 (04/12): `ui/LiveNumbers.tsx` mostra "+R$ 40", "+2 reputação", "+5 polícia" e "+8 XP Pechincha" saindo do último toque e voando até o bloco do HUD (`data-hud`), que pulsa. Prêmio de meta sai separado ("+R$ 50 meta!", evento `goal` agora traz `money`); a venda não repete o dinheiro (o SaleBurst já conta). Reputação, polícia e % do posto contam no HUD. Funciona também no modo leve.
- Gente e clima (04/12): encontros em `story/encounters.ts` (31 conversas com variantes `{a|b}` e `{nome}/{item}/{preco}`, 5 tons: causo, vida, tragédia, crime e coisa estranha, mais 15 consequências que voltam dias depois). As escolhas mudam o pedido ou o teto do cliente, fazem a pessoa ir embora, dão presente na prateleira ou mexem na polícia. Botão "Conversar" no balcão e nos clientes (1×/morador/dia), e até 3 conversas por dia começam sozinhas a partir do dia 2. Fala 'guest' no NovelDialog.
- Dia estilo Stardew: noite ao fechar e cartão da manhã (data, tempo, frase do bairro em `store/moods.ts`). Clientes chegam ao longo do dia (`scheduleArrivals`, sino na chegada). A luz da hora cobre a loja toda (`RoomLight`, multiply + lâmpada à noite). Chuva refeita (base marrom abafada + gotas em estéreo + calha), com passarinhos de dia e grilos à noite.
- Vitrine com 3 lugares (`sim/spots.ts`): Porta, Holofote e Caixa dão peso e preço quando o item combina. Capacidade 10/20/40; mais vendedores e clientes por dia. Retratos nunca passam de 512 px.
- Elenco: apelidos exibidos sem traço físico (ids mantidos, para os retratos do Codex não mudarem de nome); o retrato reserva respeita sempre o gênero (com teste).
- Som e rostos (04/12): música gravada CC0 em `public/audio` (Holizna, bossa de SpringySpringo; créditos em `public/audio/CREDITS.md`) por cena (`audio/tracks.ts`), com troca suave; a chuva é uma gravação CC0 em loop. A música gerada fica só nas cenas sem faixa. Elenco do dia sem repetição de pessoa nem de rosto (`rosterFor`, `castArt.gen.ts` via `node art/build-cast-art.mjs`: quem tem retrato vem primeiro).
- Aviso ao Codex: `scripts/optimize-web.mjs` ganhou o grupo `characters/cast`; sem ele os retratos do elenco nunca chegavam ao site. Retratos limitados a 512 px reais mesmo com o palco escalado (`--ui-z`). Cabeçalho com dentes de selo sem linha.

### 2026-12-04 · Claude · grade fina, lugares da vitrine, dicas e expressões
- Itens 2× maiores na prateleira (sub-grade 2×2), rolagem vertical, migração de saves antigos.
- Porta, Holofote e Caixa viram áreas na faixa da vitrine: valem para item de qualquer tamanho que encoste nelas.
- Botões só mudam o brilho no hover/clique. Dica própria do jogo substitui o balão do navegador. Efeitos de expressão redesenhados, no lugar original.

### 2026-12-05 · Claude · retratos publicados e nomes únicos
- Publicados os retratos do Codex: 150 moradores com 3 a 5 expressões (todas ≤ 512 px).
- 16 nomes repetidos renomeados sem mudar ids (ex.: o segundo "Mauro da Padaria" virou "Mauro Rocha"); teste novo garante nomes únicos.
- Pendente do Codex: refazer o retrato da Cida Carvalho (rosto ambíguo).
- Identidade sonora T52 (2026-12-05): 5 stingers de raridade (`stCommon`…`stLegendary`, `STINGER` em `src/audio/index.ts`) no balcão e na venda rara. Famílias de som (dinheiro, papel, plástico, metal, voz) com variação de tom por família; sons novos `plastic`, `metal`, `voice` (murmúrio por personagem no diálogo, tom fixo por quem fala). Prioridade de vozes (`admits`/`priorityOf`): UI usa até 50% das vozes, normal 80%, importantes 100%; o mesmo som não empilha (intervalo mínimo de 50 ms). Ambiente sintetizado em barramento próprio (`src/audio/ambience.ts` = mix puro por lugar e hora; garagem: ventilador e rádio AM; Rua 7: trânsito; Galeria: gente e ar-condicionado; pássaros de dia, grilos à noite, carro passando). A chuva foi para o barramento do ambiente. Opções > Som tem o slider "Ambiente" (salvo). Falta: ajustar volumes de ouvido no playtest.
- Inventário e cartas T94/T95 (2026-12-05): prateleira deitada (`SHELF_ASPECT` 2.2), cabe inteira no painel (`useFitCell` mede largura e altura); vitrine com 2 fileiras (`WINDOW_ROWS` = 2×SUB); Porta, Holofote e Caixa com ~¼ da largura. O painel de detalhes saiu; no lugar, a carta do item (`src/ui/ItemCard.tsx`, visual em `src/ui/cardLook.ts`, estilos em `src/ui/cards.css`) aparece no hover e fixa no clique com as ações. 12 padrões × 5 ornamentos × matiz por item; moldura por raridade (papelão, cartolina, metal, ouro, holo); desgaste por unidade (manchas, vinco, rasgo, fita, carimbo). Defeito escondido nunca aparece na carta antes da inspeção (teste). Frases provisórias em `src/ui/flavor.ts` até o gerador do Codex. `GameTip` agora converte qualquer `title` da página (MutationObserver): o balão cinza do navegador não aparece mais.
- Partes do dia T96 (2026-12-05): `src/sim/dayparts.ts` define manhã, almoço (rush), tarde, fim de tarde (rush), noite e madrugada, com multidão e tensão. Os clientes chegam seguindo a curva (`crowdMinute`; janela até 18:45): no almoço chegam mais que o dobro por hora que de manhã. Cada parte tem a sua música (`phaseMusic`: morning, rush, afternoon, dusk, night, scavenge; chuva só suaviza as calmas) e um som de virada (`rushIn`, `calmIn`, `night`). O ambiente enche de carro e gente no rush (`setAmbientBusy`). Aviso de virada (`PhaseBanner`) e selo ao lado do relógio (`PhaseChip`). Falta: playtest do ritmo (o rush dura cerca de 100 s reais).
- Rush T97 (2026-12-05): cada cliente tem paciência (`waitLimit`: 50 min de jogo no rush, cerca de 33 s reais; 140 fora dele; apressado ×0,6, colecionador ×1,3). Contraproposta reinicia o relógio (`waitFrom`). Quem passa do limite vai embora reclamando (evento `buyerLeft`, som `walked`, quebra a sequência de vendas). O relógio da espera para em conversa, modal e no 1º dia do tutorial. UI: barra de paciência no cliente (pisca e faz tique acelerando abaixo de 25%) e fileira com todos os clientes esperando (`src/ui/Patience.tsx`). Falta: ajustar no playtest a quantidade de clientes no rush (hoje são poucos por dia na garagem).
- Tempo, relógio e acontecimentos (2026-12-05): controle do tempo com 4 velocidades (pausa, 1×, 2×, 4×; teclas P e 1-4; `speed` em `src/store/ambient.ts`; a pausa abafa a música e para a paciência). Relógio de válvula no HUD (`src/ui/ClockDial.tsx`: semicírculo de 05:00 a 05:00 com o céu do dia). Acontecimentos bizarros (`src/sim/oddities.ts`: 12 modelos com espaços preenchidos por bichos, comidas, vizinhos e itens da prateleira; 0-2 por dia entre 09:00 e 18:00, nunca no tutorial; alguns com contagem regressiva; podem dar ou tirar dinheiro, reputação, polícia ou itens). Carta em `src/ui/OddityCard.tsx` (o relógio para enquanto ela está aberta). Correções: barras do HUD redesenhadas em CSS (o preenchimento saía da moldura) e o painel lateral voltou a ter largura para as 5 abas.
- Balanceamento (medido em 2026-12-05, 20 partidas): cuidadoso vence 90-95% (meta ~10%), esperto 30-40% (meta ~50%). Já era assim antes das mudanças do dia. Próximo: ligar os modificadores de partida do Codex (`src/procgen/runs.ts`) e rebalancear.
- Correio T99 (2026-12-05): `src/sim/mail.ts` liga os geradores do Codex (`morningMail`, `mailChains`). Toda manhã, a partir do dia 2, chegam de 0 a 4 cartas e no máximo 1 capítulo de história, quando a condição dele é cumprida. Boleto ou cobrança não pagos no dia seguinte saem com 50% de multa e −2 de reputação. Pagamentos são recebidos. Pacotes vão para o depósito; o "estranho" sobe uma raridade. O fim da história dá a recompensa. A caixa de entrada, o progresso das histórias, `mailSeed` e `soldCats` ficam no save. UI em `src/ui/Mailbox.tsx`: botão 📬 com sininho; o jornal da manhã leva direto ao correio. Também: modificadores de partida ligados (`src/sim/runmods.ts`) e vitrine com depósito (`src/sim/stands.ts`). Correção: seletor com `?? []` causava laço infinito (tela preta); use constante estável.
- Madrugada T100 (2026-12-05): `src/sim/nightlife.ts` liga as situações noturnas do Codex (`nightEvents`). São 2 por noite (`tonight`), e o jogador vive uma (`liveNight`): cada escolha tem risco e o resultado é sorteado (dinheiro, item, reputação, polícia). A tela `src/ui/Night.tsx` substitui o modal de garimpo: céu estrelado, garimpo à esquerda (uma saída) e as aventuras à direita (uma por noite, guardada em `nightStory`). O botão da barra virou "🌙 Madrugada".
- Tensão T98 (2026-12-05): `src/sim/tension.ts` usa os textos do Codex (`tensionEvent`). Há no máximo 1 evento por dia a partir do dia 3, sorteado para dentro de um rush (`tensionPlan`). Fiscal: os roubados expostos são apreendidos, com multa e +10 de polícia cada; o depósito é seguro. Ladrão: 5 cliques no item marcado. Goteira: tirar o item da vaga. Blecaute: 8 cliques na manivela, senão quem está na loja vai embora. Mudança do vizinho: escolher 1 de 3 caixas baratas. Rival: 3 respostas. A música fica tensa durante o evento, com sirene no início e tique acelerando. UI em `src/ui/TensionBanner.tsx` (faixa sobre o HUD) e marcas 🦹/💧/"suspeito" na vitrine.
- Nunca parado (2026-12-05): mais clientes e vendedores por dia; vendedores chegam ao longo do dia; relógio 4× com a loja vazia (`useClock`, `QUIET_SPEEDUP`); falas dos clientes, comentários do Tio Zé e rádio (`src/ui/ShopTalk.tsx`). Aluguel e metas subiram para compensar. Cuidado: o servidor de dev às vezes não percebe import novo no topo do arquivo ("X is not defined"); `touch` no arquivo resolve.
- Conquista e dor T101 (2026-12-05), em `src/ui/Moments.tsx`:
  - medidor de sequência de vendas na barra do estoque, com nomes em ×2, ×3, ×5 e ×8; zera com cliente perdido, pechincha estourada ou tensão perdida;
  - venda grande (lucro de R$ 150+ ou épico/lendário) escurece as bordas, a cena respira, a música abaixa (`duck`) e toca o som `slowmo`;
  - perda (cliente perdido, venda no prejuízo, tensão perdida, item perdido, apreensão, multa, madrugada ruim) traz vinheta vermelha suave, som `ouch` e música abafada por 1,5 s; sem flash;
  - carimbo DIA PERFEITO no resumo do dia com 3 estrelas.
- Jogabilidade (2026-12-05): partida automática pela interface (`smoke.mjs` na scratchpad: título → intro → 4 dias com compra, venda, vitrine, madrugada, resumo, correio). Corrigido: no dia 1 ninguém aparecia, porque os clientes eram sorteados com a loja vazia. Agora o cliente vem sempre e escolhe ao entrar (`priceFraction`). Dois vendedores logo na abertura. A rua mostra só quem já chegou. Mural de conquistas em páginas (24) e com visual pixel. Bots: esperto 60%, cuidadoso 0%.
