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
