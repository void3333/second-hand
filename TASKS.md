# TASKS.md

Formato: [ ] pendente, [x] feito. Cada tarefa tem dono, arquivos-alvo e critério de aceite.
As tarefas são pequenas e cabem numa sessão; uma tarefa grande vira subtarefas antes de começar.
**Norte: `docs/PLANO.md`** (overhaul de jogabilidade, dopamina, som e progressão, escrito em 04/12/2026).

## Regras do roadmap
- O jogo cresce por **versões**. Cada versão tem um tema, uma lista fechada e um critério de "pronto". Toda versão é jogável e publicável sozinha.
- Ideias novas vão para IDEIAS.md e só entram aqui quando viram tarefa com aceite.
- Donos (detalhes em AGENTS.md): `src/sim`, `src/ui`, `src/store`, `src/audio` e `src/story` são do Claude. `src/data`, `art/catalog.json` e `public/assets` (arte e textos) são do GPT. Testes, e2e, deploy, `scripts/`, `tools/` e a **operação do painel de arte** (retratos do elenco, lotes) são do Codex. Código de pagamento: um agente escreve e outro revisa.
- Manual dos agentes: `docs/AGENTES.md`. Publicação e monetização: `docs/PUBLICAR.md`.
- Ética (PLANO §4): sem punição por ausência, sem sorte paga e sem flash forte. Todo efeito novo respeita `prefers-reduced-motion`.
- Deploy: `npm run build` e o `dist` vai para `second-hand-game/second-hand-game.github.io`.

---

## v0.2 "Sentir": game feel e som (EM ANDAMENTO)
Pronto quando: nenhuma ação "muda"; vender e comprar dão prazer sozinhos; os primeiros 10 minutos têm um pico.
- [x] T50 (Claude) **Venda estilo Balatro.** O preço conta de 0 até o valor com tique de tom crescente. Multiplicadores entram um a um (combo, vitrine, sequência, raridade), cada um com selo e som. Termina com carimbo "VENDIDO", moedas e vibração. Arquivos: `src/ui/SidePanel.tsx`, novo `src/ui/SaleBurst.tsx`, `src/audio/engine.ts`.
  Aceite: dá para pular com toque; dura no máximo 1,6 s; com `reduced-motion`, mostra só o total.
- [x] T51 (Claude) **Compra com peso.** O item voa do balcão para a prateleira, onde cai no primeiro espaço livre e pulsa. O dinheiro sai contando no HUD. Na régua de pechincha: tique a cada passo e paciência do vendedor como batimento que acelera.
  Aceite: compra, recusa e "vendedor desistiu" têm sons e animações próprios.
- [x] T52 (Claude) **Identidade sonora.**
  - 5 "stingers" de raridade, um por nível;
  - famílias de som (dinheiro, papel, plástico, metal, voz);
  - ambiente da garagem (rua, rádio AM baixinho, ventilador) que muda por lugar e hora;
  - limite e prioridade de vozes, sem dois sons iguais empilhados.

  Arquivos: `src/audio/*`.
  Aceite: teste do engine para a prioridade; Opções com volume separado de ambiente.
- [x] T53 (Claude) **Vibração no tablet** (`navigator.vibrate`) nos picos: venda, achado, golpe e aluguel pago. Opções > Tela tem liga/desliga.
  Aceite: sem erro em navegador sem suporte.
- [x] T54 (Claude) **Números vivos.** Todo dinheiro, XP e reputação que muda conta na tela e mostra "+R$ 40" flutuando de onde veio.
  Aceite: um componente só, reaproveitado no HUD, nos painéis e nos modais.
- [x] T55 (Claude) **Primeiros 10 minutos.** Achado garantido no 1º vendedor (`withFirstFind`) e fim do dia 1 com festa (Tio Zé comenta o achado, confete).
  - a 1ª oferta do jogo é um achado garantido (raro barato, com revelação);
  - o Tio Zé ensina fazendo, no máximo 3 balões por vez;
  - o dia 1 fecha com comemoração e estrelas;
  - teste de bot: o primeiro achado acontece no dia 1.
- [x] T56 (Claude) **Resumo do dia com estrelas.** De 1 a 3 estrelas por lucro, vendas e capricho. A barra de posto enche na tela e o melhor negócio do dia vira destaque.
  Aceite: o resumo cabe sem rolagem; dá para pular.
- [ ] T57 (Codex) e2e com Playwright: abertura (pular), novo jogo, comprar, arrastar, vender, próximo dia. Rodar em 1280×720 e 1024×768 com toque.
- [x] T59 (Claude) Modo app e tela cheia: PWA instalável (manifesto, ícones, abre em tela cheia e deitado), botão "Instalar app" no título e em Opções, dica para iPad, tela cheia automática no primeiro toque (Opções > Tela).
- [x] T68 (Claude) **Gente e clima:** encontros com escolhas e consequências, Conversar, virada do dia estilo Stardew, luz pela hora, chuva nova, clientes ao longo do dia, vitrine com lugares, estoque maior.
- [ ] T58 (Claude) Atualizar `docs/ui-style.md`: sem rolagem, caderno de loja, manipulação de itens, abertura e CRT.

- [x] T59b (Claude) **Elenco do bairro:** 300 moradores com ficha, rosto, nome e bordões no balcão e nos clientes; ficha ao clicar. Falta: retratos (marco 9 do painel, Codex/GPT) e memória do morador (T73).

## v0.2.5 "Correria e Rotina": o coração do jogo (EM ANDAMENTO, pedido do humano em 2026-12-05)
Norte: aconchegante e viciante, misturado com tensão, geração procedural e milhares de itens e pessoas. Comprar, vender e mexer no estoque é a parte mais frenética. Cada hora do dia tem clima, música e tensão próprios. Conquista dá orgulho e perda dói. Áudio, história e transição de clima com atenção aos mínimos detalhes.

- [x] T94 (Claude) **Inventário espaçoso, sem rolagem.** A prateleira deita e cabe inteira no painel; vitrine com 2 fileiras; Porta, Holofote e Caixa bem maiores.
- [x] T95 (Claude) **Carta do item.** No hover, uma carta bonita com todos os metadados (ano, origem, tags, tabela, pago, lugar ideal, frase). Cada item tem a sua variação procedural (padrão, cor, moldura, carimbo, inclinação). Raro ou melhor brilha (foil, holo); lixo e comum vêm sujos, amassados e rasgados; defeito descoberto racha; falso leva carimbo. Clique fixa a carta com as ações.
- [x] T96 (Claude) **Horas do dia com clima próprio:** manhã, meio-dia, tarde, fim de tarde, noite e madrugada, cada uma com música, ambiente, ritmo de clientes e tensão. Transições com som e luz.
- [x] T97 (Claude) **Hora do rush:** leva de clientes com barra de paciência, música tensa e reposição da vitrine sob pressão.
- [x] T98 (Claude) **Eventos de tensão com barra de tempo:** fiscal na esquina (esconder roubados), ladrão na loja, mudança do vizinho (escolher na caixa).
- [x] T99 (Claude) **Correio da manhã:** cartas, cobranças, pagamentos, itens comuns, estranhos e épicos, conforme a história.
- [x] T100 (Claude) **Madrugada com atividades extras** divertidas e com risco (garimpo, consertos de bancada, rádio pirata, rolês).
- [x] T101 (Claude) **Conquista e dor:** combo de vendas, dia perfeito, câmera lenta na venda grande; perda com som grave, música murchando e comentário do Tio Zé.
- [ ] T102 (GPT) Mais frases de carta por item e por categoria (`src/data`), cartas e correspondências com tom de 1999.

## v2.0 "Cozy" (pedido do humano em 2026-12-05)
- [x] T112 (Claude) **HUD estável:** a linha do relógio não muda de tamanho; clima em ícone; "rua calma" acende o botão 4× em vez de surgir um selo.
- [x] T113 (Claude) **Mais clientes:** garagem com 13 por dia (rebalanceado: esperto 50%, cuidadoso 3%).
- [x] T114 (Claude) **Só som gravado:** 68 efeitos e ambientes CC0 (OpenGameArt/Kenney), músicas gravadas em todas as cenas, porta de enrolar em sincronia com a animação. Créditos em `public/audio/CREDITS.md`. Falta: recomprimir as 7 músicas novas (5-7 MB cada) com ffmpeg.
- [x] T115 (Claude) **Tutorial novo:** feito (13 passos, camada por cima do jogo: tela escurecida com o alvo aceso e seta pulando, Tio Zé num canto com balão de fala, "Por quê?" para adultos, Voltar/Já entendi/minimizar, botão Tutorial para rever). Falta só trocar o retrato pelas poses do lote `ui2-tutorial`. Pedido original: aponta onde clicar (seta e destaque no elemento real), explica o porquê, nunca esconde a interface; texto que prende criança e adulto; o Tio Zé ensinando (poses do lote `ui2-tutorial`).
- [ ] T116 (Claude) **Correio novo:** abrir o envelope (animação e som), carimbos, "abrir tudo", pacotes que se desembrulham; tudo com a arte do lote `ui2-mail`.
- [ ] T117 (Claude) **Imersão e cozy:** cada ação com som e movimento próprios (gaveta do caixa, papel, porta); transições suaves de luz e clima; detalhes de rua (passantes, carro, chuva na vitrine); ritmo de manhã aconchegante.
- [ ] T118 (Claude) **Trocar SVG, CSS desenhado e emoji pelas imagens do Codex** (issue #7), lote a lote, conferindo por print.
- [ ] T119 (Codex) **Arte da 2.0** (issue #7).

## v0.2.6 "Nunca Parado" (EM ANDAMENTO, pedido do humano em 2026-12-05: "não pode ter hora sem nada acontecendo")
- [x] T103 (Claude) **Ritmo:** clientes 5 → 9 por dia na garagem e vendedores 3 → 5; os vendedores chegam ao longo do dia (`scheduleSellers`), não todos de manhã; o relógio corre 4× sozinho quando a loja está vazia ("⏩ rua calma").
- [x] T104 (Claude) **Vida na tela:** cliente fala enquanto espera (`chatter` do Codex, muda com a paciência); Tio Zé e vizinhos comentam o que acontece (`commentary`, no máximo 1 a cada 20 s); rádio AM com notícias a cada 2 horas de jogo (`radio`).
- [x] T105 (Claude) **Rebalanceamento** com o novo ritmo: aluguel garagem 200 / lojinha 300 / galeria 480; Virada Próspera R$ 10.500 (garagem R$ 17.500). Bots: novato 0%, cuidadoso 3%, esperto 53%, arriscado 0%.
- [x] T101 (Claude) **Conquista e dor** (já listada acima): medidor de combo na tela, carimbo de dia perfeito, câmera lenta na venda grande, perda com som grave e música murchando.
- [ ] T106 (Claude) **Pedidos dos clientes** com motivo e prazo (`requests` do Codex): cliente pede algo específico; achar no depósito, no garimpo ou no balcão.
- [ ] T107 (Claude) **Variações das unidades** (`variants` do Codex): cor, edição, acessórios e série curiosa na carta e no preço.
- [ ] T108 (Claude) **Moradores vivos:** rotina (vêm na hora deles, lembram da última visita) e amizades/rivalidades (`routines`, `relationships`) na aba Pessoas e nas falas.
- [ ] T109 (Claude) **Rádio que mexe no mercado:** notícias com efeito de procura, oferta ou polícia por alguns dias.
- [ ] T110 (Claude) **Arriscado jogável** (meta ~20% de vitória) e "Peças em falta" menos punitivo.
- [ ] T111 (Claude) **Acessibilidade** (issue #5 do Codex): teclado, contraste e movimento reduzido.

## v0.3 "O Achado": revelação e coleção
Pronto quando: o 1º achado raro sai em menos de 10 min; há 1 revelação forte por dia; o caderno dá vontade de completar.
- [ ] T60 (Claude) **Inspeção como abertura de pacote.** Etapas: antecipação (lupa, tiques, som subindo), revelação (cor e stinger da raridade, estado, autenticidade) e reação (balão do Tio Zé ou do vendedor). Golpe e defeito também têm revelação própria.
  Aceite: 1,5 a 3 s, pulável; teste de que o resultado já está decidido antes da animação (o jogo não "rola" durante a animação).
- [ ] T61 (Claude) **Lotes fechados** (`src/sim/lots.ts`): caixa de feira, saco de sucata, herança. Vêm com 3 a 6 itens às cegas, preço fechado e abertura item a item. **Pity:** 1 item raro ou melhor garantido a cada N lotes, e o caderno mostra quantos faltam.
  Aceite: testes de distribuição e do pity, determinísticos com semente.
- [x] ~~T62 (GPT) Arte dos lotes (caixa, saco, maleta de herança) e textos de origem com tom de 1999.~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [ ] T63 (Claude) **Caderno de Achados.** 1001 silhuetas por categoria e estrelas por estado (com defeito, consertado, perfeito). Filtro por raridade. Sem rolagem: páginas por categoria.
  Aceite: o progresso fica no save e é migrado pelo T21.
- [ ] T64 (Claude + GPT) **Coleções temáticas** (ex.: "Sala de 1985", "Escritório do contador"). Completar uma dá bônus pequeno e permanente na partida. GPT define as listas em `src/data/collections.json`; Claude, a regra e a UI.
- [ ] T65 (Claude) **Dilema TCG:** "Guardar no caderno" tira o item do estoque e dá bônus de vitrine e status. "Vender" dá o dinheiro. Os dois valores aparecem antes da escolha.
- [ ] T66 (Claude) **Item Sinistro:** sorteio separado de 1 em 100.000 por oferta elegível, revelação única (som, CRT falhando, tela tremendo) e entrada secreta no caderno. Depende do T67.
- [ ] T67 (GPT) Ficha do item Sinistro em `art/catalog.json` (nome, preço, categoria), para `video-900.png`.
- [ ] T25 (Claude) Defeitos por categoria (tela queimada, mofo, bateria viciada), cada um com pista na inspeção e custo de reparo próprio.
- [ ] T26 (Claude) Ferramentas de avaliação (lupa, multímetro) que tornam a inspeção mais confortável, sem trancar nada.

## v0.4 "Só Mais Um Dia": ganchos e ritmo
Pronto quando: no playtest, a maioria joga 3 dias ou mais na primeira sessão.
- [ ] T70 (Claude) **Prévia de amanhã** no fim do dia: 1 ou 2 promessas (vendedor misterioso, feira, encomenda vencendo, fiscal). Sempre deixa um laço aberto.
- [ ] T71 (Claude) **Semana com chefe.** O aluguel vira evento: meta da semana, bônus por pagar adiantado e cena curta do senhorio.
- [ ] T72 (Claude) **Eventos absurdos com escolha** (6 ou mais): o homem dos 40 controles remotos, o rádio que fala sozinho, a blitz, a mudança do vizinho... Cada um tem consequência e um "momento" de print.
- [x] ~~T73 (GPT) Textos e arte dos eventos absurdos (tom de 1999, sem marcas reais).~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [ ] T74 (Claude) **Clientes que voltam:** guardam memória do que compraram, pedem continuação ("tem a fita 2?") e reclamam de golpe. Liga com as vidas dos NPCs.
- [ ] T24 (Claude) Mais tipos de cliente (6 ou mais) e de vendedor, com pistas de comportamento (pistas, não números).
- [ ] T32 (Claude) Tendências de mercado por categoria, com aviso no jornal do dia.
- [ ] T19 (Claude) `makeOffer` com pesos por categoria e tendência. Aceite: sem regressão nos testes de offers.

## v0.5 "A Loja É Minha": sandbox e expansão
- [ ] T80 (Claude) Decoração (pôster, luz, tapete, rádio) com bônus pequeno de atmosfera; posicionada como os itens da prateleira.
- [ ] T81 (Claude) Prateleiras temáticas e vitrine montada: combos de exibição por tema.
- [x] ~~T82 (GPT) Arte das decorações e da evolução visual da loja a cada expansão.~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [ ] T83 (Claude) Bancada de reparo jogável: minijogo curto e opcional; quem não quiser, paga o técnico.
- [ ] T28 (Claude) Funcionários simples (técnico, balconista) com salário diário.

## v0.6 "Ano-Novo": rejogar e compartilhar
- [ ] T90 (Claude) **Meta entre partidas:** caderno, coleções e "fama" persistem; desbloqueiam lojas, regras e começos novos.
- [ ] T91 (Claude) **Modo sem fim** depois de 31/12 e **modo diário** com semente fixa e placar local.
- [ ] T92 (Claude) **Cartão de print:** achado do dia, golpe da semana e resumo da partida viram imagem (canvas), sem servidor.
- [ ] T93 (Claude) Desafios por partida (regras especiais) e dificuldades (relaxado, normal, falência rápida).

---

## Fundação (paralelo, sempre que der)
- [ ] T21 (Claude) Migração de save: `migrate(save)` por versão, com teste. **Obrigatório antes da v0.3** (o caderno entra no save).
- [ ] T13 (Codex) `src/data/catalog.test.ts`: ids únicos, chances entre 0 e 1, preço > 0, imagem existe.
- [ ] T15 (Claude) `Category` extensível e convenção de id `<categoria>-<3 dígitos>`.
- [ ] T22 (Codex) `npm run release`: lint, testes, e2e, build, tag e deploy no repo da org; nota em `docs/CHANGELOG.md`.
- [ ] T23 (Claude) Textos do jogo em `src/data/text/pt-BR.json`, prontos para en.
- [ ] T41 (Codex) Acessibilidade: teclado completo, contraste, `prefers-reduced-motion` em todo efeito.

## Publicação e medição
- [x] T9 Deploy estático: https://second-hand-game.github.io/ (org `second-hand-game`).
- [x] T9c (Claude) Página do itch.io que embute o site oficial (`publish/itch/`) e textos em pt-BR e en (`docs/PUBLICAR.md`).
- [ ] T10a (humano) Criar a página no itch.io com o zip de `publish/itch/`, com "Donate" ligado. Passo a passo em `docs/PUBLICAR.md` §1.
- [ ] T9b (Codex) Pacote completo para portais com anúncio (CrazyGames, GameDistribution): sprites de itens e retratos em atlas (menos de 300 arquivos e menos de 60 MB), ícone, capturas e descrição.
- [ ] T9d (Codex + Claude) Adaptador de SDK do portal (anúncio só no fim do dia), isolado do jogo base. Só com aprovação humana.
- [x] ~~T69 (Codex) Retratos de todo o elenco (fila `cast` do painel) e `node art/build-cast-art.mjs` a cada leva. **150/300 prontos e publicados** (2026-12-05).~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
  - [ ] Refazer `cast-cida-carvalho` (Cida, mulher de 29): o rosto atual ficou ambíguo.
- [x] T70 (Claude) Nomes únicos no elenco (`uniqueNames` em `art/build-cast.mjs`, com teste); ids e retratos mantidos.
- [x] T71 (Claude) Prateleira em sub-grade 2×2 (itens maiores, rolagem), Porta/Holofote/Caixa como áreas da vitrine, dica do jogo no lugar do `title`.
- [ ] T10 (humano) CrazyGames (Basic Launch) e itch.io grátis. Sugestão: logo depois da v0.3.
- [ ] T20 (Codex) Telemetria mínima e anônima (sessões, dias jogados, onde para). Só com aprovação humana do serviço.
- [ ] Playtest com 5 pessoas por versão, seguindo o roteiro do PLANO §6. Registrar em STATE.md.
- [ ] Pix (T11/T12): só apoio e cosméticos, nunca vantagem nem sorteio. Decisão do humano antes de codar.

## Backlog antigo (reavaliar ao fechar cada versão)
- [ ] Candidatura ao Google H5 Games Ads (humano).
- [ ] T14 (GPT) `items.json` dividido por categoria. T17 (GPT) faixas de preço e chances por raridade em GAME_DESIGN.md.
- [ ] T27/T29 (Claude) Mais slots de estoque e custos fixos (luz): avaliar junto da v0.5.
- [ ] T31 (Claude) Conquistas e estatísticas da loja: avaliar junto do caderno (v0.3).
- [ ] T33-T36 (Claude/GPT) Feira, apreensão, queda de luz, séries raras e decisões morais: parte entra na v0.4 (T72).
- [ ] T37 (Claude) Cenários diferentes (camelô, shopping) como desbloqueio da v0.6.
- [ ] Fase 11: backend (contas, nuvem, placar online), PWA, tradução en/es. Só com dados e aprovação humana.

## Arte (ENCERRADA em 2026-12-05)
Decisão do humano: nada de imagem nova. Ficam 755 itens com arte no jogo (os itens sem arte não entram no sorteio) e o elenco na tela são os 150 moradores com retrato próprio (`src/store/residents.ts`). Daqui em diante o jogo cresce só em mecânica, qualidade de vida, personagens (texto, rotina, memória) e polimento. Os metadados dos itens (`year`, `origin`, `tags`) seguem como tarefa de dados, não de arte.

- [x] ~~Última leva depois do lote 150: incomuns, épicos e lendários, com silhuetas elaboradas e protótipos bizarros. Em espera até pedido do dono.~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [x] ~~Logo VOID STUDIOS (hoje em CSS) e ícone de cartão de memória da tela de gravação (`public/assets/ui/`).~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [x] ~~Ícones das perícias e dos perks, e selo de "nível subiu" (hoje: letra inicial, marcado com `PLACEHOLDER-ART`).~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [x] ~~Retratos `worried`/`surprised` de Marta, Moura e Tigrão, e moldura `portrait-frame`.~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [x] ~~Arte da régua de pechincha e do tíquete do negócio; molduras por raridade.~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**
- [ ] Metadados reais dos itens (`year`, `origin`, `tags`) em `art/catalog.json` (hoje derivados em `src/ui/rarity.ts`).
- [x] ~~Cenas dos eventos de vida dos NPCs (resfriado, feira, blitz).~~ **Cancelado em 2026-12-05: a arte do jogo foi encerrada (itens e elenco ficam como estão).**

## Rotina a cada versão
- [ ] Lint, testes e e2e verdes; save antigo abre.
- [ ] Teste em PC (1280×720 a 1920×1080) e tablet com toque (1024×768, 1366×1024).
- [ ] Nota de atualização em pt-BR, deploy no repo da org, STATE.md atualizado (máx. 10 linhas).

---

## Histórico (feito)
- **MVP e alpha (v0.1):**
  - núcleo em `src/sim`;
  - compra, inspeção, reparo e pechincha;
  - clientes e vendedores procedurais;
  - save e tutorial;
  - ato único de 122 dias, aluguel, 3 lugares, melhorias, polícia, eventos, encomendas, garimpo, 14 metas e 6 finais.
- **Conteúdo:** catálogo de 1001 itens (755 com arte, lotes 1-150+ revisados), painel de arte e cenários, personagens e camadas (marco 7).
- **Sistemas:** perícias, régua de pechincha, vidas dos NPCs, novel (15 cenas), raridade em 5 níveis, música adaptativa em 12 cenas.
- **Interface:**
  - overhaul visual (raridade por estrutura, sem brilho);
  - sem rolagem e caderno de loja;
  - palco escalado;
  - manipulação de itens (segurar, encaixar, trocar, girar, toque).
- **Abertura e publicação:** abertura estilo console (marca registrada, VOID STUDIOS, avisos), filtro CRT opcional, site na org.
- Ver STATE.md para os detalhes de cada entrega.
