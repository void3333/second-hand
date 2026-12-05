# GAME_DESIGN.md — Second Hand (nome provisório)

## Conceito
Simulador de loja de eletrônicos usados em 1999. O jogador compra, avalia, repara e revende. Gancho: "real ou falso?" e defeitos ocultos.

## Loop
COMPRAR -> AVALIAR -> REPARAR -> VENDER -> EXPANDIR

## Escopo do MVP (não ultrapassar)
- 1 loja, 1 cenário.
- 30 itens: 5 categorias x 6 itens. Categorias: Áudio, Vídeo, Games, Telefonia, Informática.
- 3 tipos de cliente: Vendedor honesto, Vendedor malandro, Comprador pechincheiro.
- Dinheiro, estoque (slots limitados), reputação, dias.
- Salvamento local (IndexedDB/localStorage). Sem login. Sem multiplayer.

## Mecânicas do MVP
- Oferta de compra: item + preço pedido. O jogador aceita, nega ou negocia.
- Avaliação: pistas visíveis (riscos, peças) revelam defeito ou falsificação com certa probabilidade.
- Reparo: custa dinheiro e tempo (dias), aumenta o valor do item.
- Venda: comprador oferece preço; negociação simples (aceitar, contra-oferta, recusar).
- Reputação sobe com vendas honestas e cai ao vender falso/defeituoso.
- Fora do MVP: eventos de mercado, tendências, decisões morais complexas, expansão da loja.

## Esquema de item (src/data/items.json)
{ id, name, category, basePrice, rarity, defectChance, fakeChance, image }

## Direção de arte (usar EXATAMENTE em todo lote de imagens)
- Render 3D low-poly estilo PS1: polígonos com sombreamento chapado, texturas de baixa resolução (pixeladas), sem degradê suave, sem fotorrealismo.
- Câmera fixa 3/4 isométrica, mesma distância em todos os itens.
- Luz suave vinda do canto superior esquerdo, sem sombras projetadas.
- Aspecto usado e empoeirado: riscos, plástico amarelado.
- Paleta contida: bege, cinza quente, grafite, acentos em verde-azulado.
- Fundo: magenta puro chapado #FF00FF, uniforme, sem chão, sem sombra, sem grade.
- Sem texto, letras, números, logos ou marcas. Designs 100% originais, nunca parecidos com produtos reais (ex.: nada de PlayStation, Game Boy, Walkman identificáveis).
- Sem vazamento de cor: nenhum tom magenta/rosa/lilás nos itens.
- Câmera: ortográfica 3/4 (azimute 45°, elevação 30°).
- Texturas: aparência de 64x64 a 128x128, borradas, com leve distorção afim (affine warp); riscos pixelados e bordas gastas; chanfros angulares.
- Sem oclusão ambiente, sem reflexos.
- Paleta de referência (aproximada, vinda do console): grafite #585550, carvão escuro #454340, sombra #302F2C, verde-azulado desbotado #698C82, verde-azulado escuro #45675F, botões cinza #A29F94, desgaste empoeirado #A69C85, fenda do disco #242320. Fundo #FF00FF.
- A resolução gerada não é exata (item solo saiu 1254x1254, a folha saiu ~2576 px de largura). O script de recorte (T3) deve detectar os itens pelo magenta e redimensionar para 512x512, sem assumir tamanho fixo.

## Modelo de lote de imagens (4 a 5 itens por vez)
Folha única 2560x512, uma linha de 5 itens, cada um centrado em célula de 512x512 com margem mínima de 64 px, sem encostar em borda nem em outro item. Pedir sempre: "use the first approved sprite sheet as the style reference". Cada item com nome em inglês e descrição genérica.

## Itens já aprovados (teste de arte)
Toca-fitas portátil, monitor CRT 14", console torre verde-azulado com controle, celular tijolo com antena, CD player portátil.

## Monetização (só após MVP jogável; ver TASKS.md)
Free com anúncios recompensados opcionais (só onde permitido) + Premium compra única sem anúncios via Pix (compra, não doação). Preços são hipóteses a validar.

## Estrutura do jogo — alpha (v0.1.x)
Pesquisa: o loop de "Probably Stolen" (lojista que compra de clientes, revende com lucro, paga aluguel semanal crescente, sofre fiscalização de contrabando, garimpa de noite com risco e tem muitos finais de derrota) e a essência dos mundos da Rockstar (sistema de atenção/risco que reage ao que você faz, mundo reativo com eventos, progressão em camadas, metas de curto/médio/longo prazo). Marcos de produção usados: vertical slice -> alpha (completo em mecânicas, arte provisória) -> beta (conteúdo travado, polimento).

- **Calendário**: dia 1 = 1/9/1999; fim em 31/12/1999 (dia 122). Aluguel a cada 7 dias, cresce 5% da base por semana; semanas 1 e 2 pagam metade; uma falta é perdoada (o Tio Zé), a segunda é despejo.
- **Lugares**: Garagem (6 vagas) -> Lojinha na Rua 7 (14 vagas, R$ 2.500, aluguel R$ 200, rep. 45) -> Box na Galeria (30 vagas, R$ 9.000, aluguel R$ 500, rep. 65). Garagem: 2 vendedores e 3 clientes por dia; cada lugar acrescenta +3 (lojinha) ou +6 (galeria) ao fluxo. Mais lugar = mais vendedores e clientes por dia, mais categorias, aluguel maior.
- **Balcão**: fila de vendedores (honesto, apertado, esquisito). Esquisitos trazem mercadoria roubada (55%) e falsificada (x2); pode haver pista visível. Negociação com piso oculto, até 3 rodadas.
- **Estoque**: inspeção (acerta às vezes; revela defeito, falso ou roubado), reparo, itens garimpados de graça.
- **Clientes**: 3 tipos (pechinchador, colecionador, apressado) com preço máximo oculto; pedem preço, recebem contraproposta se a paciência permitir. Encomendas com prêmio e prazo.
- **Risco**: atenção da polícia (0 a 100) sobe ao vender roubado e em apreensões, cai 2 por dia. Fiscalização apreende roubados e multa; com atenção >= 60 vira prisão. Furto sem alarme. Atenção 100 = prisão.
- **Eventos**: 10 notícias do dia (feira, novela, dólar, chuva, queima do rival, golpe de falsificados, Natal, bug do milênio, fiscalização, furto).
- **Metas**: 14, com dinheiro e reputação de prêmio. **Melhorias**: 10, compra única.
- **Finais** (6): Dono do Ponto (compra o box por R$ 22.000), Virada Próspera (patrimônio >= R$ 9.000 no Ano-Novo), Virada no Vermelho, Despejado, Preso por Receptação, Loja Interditada (reputação 0).
- **Telas**: tela cheia para PC e tablet em paisagem (celular fora do escopo). Arte que ainda não existe aparece como placeholder liso, nunca como desenho gerado por código.

### Balanceamento (medido por bots)
`BALANCE=1 npx vitest run src/store/balance.test.ts --reporter=verbose` (RUNS=60) faz 4 perfis jogarem partidas completas. Alvo e resultado atual (40 itens com arte no pool):
- Novato (aceita tudo, sem inspeção): 0% de vitória, quase sempre Loja Interditada. Jogar sem cuidado tem que perder.
- Cuidadoso (só poupa, não cresce): ~10% (quase sempre Virada no Vermelho). Poupar não basta.
- Esperto (inspeciona, barganha, abre a lojinha e compra só melhorias que se pagam): ~50%.
- Arriscado (compra e vende roubado): ~20% de vitória e ~38% de prisão. Alto risco, alto retorno.
- Ferro-velho: itens falsos ou roubados descobertos podem ser descartados por 12% do preço de tabela. Sem isso o estoque enchia de falsificados e o jogo travava.
- Melhorias baratearam (R$ 250 a R$ 2.500) porque antes não se pagavam no prazo. A atenção da polícia cai 3 por dia (5 com alarme) e cada venda de roubado soma 5.

### Rebalanceamento de 2026-12-05 (40 partidas por perfil)
Antes: cuidadoso (só poupa) vencia 90-95%, esperto 30-40%: ficar parado na garagem era o jeito seguro de ganhar.
- **Virada Próspera** pede R$ 9.000 numa loja de verdade (lojinha ou galeria) e **R$ 12.500 na garagem** (`prosperGoal`). A meta no HUD mostra o valor do lugar atual.
- **Valor do ponto comercial:** o patrimônio conta 30% do custo de mudança do lugar atual (`pointValue`; "passar o ponto"). Crescer vira investimento, não dinheiro jogado fora.
- **Aluguel da Galeria:** R$ 500 → R$ 380 por semana.
- Resultado (com a vitrine): novato 0%, cuidadoso 10%, esperto 55%, arriscado 0% (quase sempre preso). Falta: o arriscado está punido demais (meta ~20%).

### Vitrine e depósito (2026-12-05)
- **Vitrine:** quatro móveis com vagas.
  - Garagem: cesto da Porta 2, pedestal do Holofote 1, balcão do Caixa 2, prateleira da frente 4.
  - Lojinha: 3/2/3/6. Galeria: 4/3/4/9.
  - A melhoria Vitrine dá +2 vagas na prateleira da frente.
- **Só vende o que está exposto.** O resto fica no depósito.
- **Compra:** o item comprado vai direto para a vaga livre que combina com ele. Sem vaga, vai para o depósito.
- **De manhã a vitrine é arrumada sozinha.** No meio do dia, cada venda abre um buraco que o jogador repõe. No rush, isso é a correria.
- **Ao entrar,** o cliente escolhe algo do que está exposto naquele momento. Se a vitrine estiver vazia, vai embora.
- **Lugares especiais:**
  - Porta: até R$ 100, com mais clientes e +5%.
  - Holofote: raro ou melhor, com +15%.
  - Caixa: itens pequenos, com +10%.
- **Combo:** mesma categoria no mesmo móvel (2 ou mais), de +2% a +10%.

### Medição de 2026-12-05, com tudo ligado (40 partidas por perfil)
Com regras sorteadas, eventos de tensão, correio com multa e madrugada: novato 0%, cuidadoso 3%, esperto 43%, arriscado 0%.
- A feira traz +1 vendedor no dia dela (com +2, o esperto chegava a 85%: relatório do Codex em `tools/balance/modificadores.md`).
- Falta: o arriscado ainda nunca vence (meta ~20%). "Peças em falta" derruba o esperto para cerca de 20%.

### Ritmo "Nunca Parado" (2026-12-05)
- **Gente:** garagem com 9 clientes e 5 vendedores por dia, mais o bônus de cada lugar. Os vendedores chegam ao longo do dia, seguindo a curva das partes do dia.
- **Relógio:** quando não há ninguém para atender e nada acontecendo, ele corre 4× até a próxima chegada.
- **Economia para compensar:**
  - Aluguel base: garagem R$ 200, lojinha R$ 300, galeria R$ 480 (metade nas 2 primeiras semanas, +5% por semana).
  - Virada Próspera: R$ 10.500 numa loja de verdade, R$ 17.500 na garagem. O valor do ponto comercial conta 30%.
- **Bots (40 partidas):** novato 0%, cuidadoso 3%, esperto 53%, arriscado 0%.
