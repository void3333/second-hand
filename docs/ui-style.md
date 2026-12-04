# Guia de estilo da UI (overhaul v2)

Camada final em `src/ui/game.css` (bloco "OVERHAUL VISUAL (v2)"). Ela vence as regras antigas pela ordem.

## Princípios
1. **Leitura primeiro.** Texto, preço e lucro com contraste ≥ 4.5:1. Nenhum texto abaixo de 14 px.
2. **Cor com função.** Verde = lucro/bom, âmbar = atenção, vermelho = prejuízo/perigo, verde-petróleo = marca. Essas cores não têm outro uso.
3. **Sem brilho borrado.** Nada de glow, aura, `drop-shadow` grande ou gradiente sobre texto. Sombras são duras: `--drop` (0 3px 0).
4. **Cada tela:** uma cor dominante e uma de apoio, no máximo; o resto é neutro quente (papel, cartão, poço escuro).

## Tokens
| Token | Uso |
|---|---|
| `--ink`, `--ink-soft`, `--ink-mute` | texto principal, secundário, rótulos |
| `--paper`, `--paper-hi`, `--card`, `--card-edge` | superfícies claras e bordas |
| `--well`, `--well-tile` | prateleira e fundos escuros de itens |
| `--brand`, `--brand-dark` | barras de título, ícones de perícia |
| `--good`/`--good-bright`, `--warn`/`--warn-bright`, `--bad`/`--bad-bright` | semântica (texto escuro / preenchimento claro) |
| `--r1..r5-line`, `--r1..r5-tag` | raridade: linha sobre fundo escuro / fundo do selo |
| `--focus` | contorno de foco (3 px) |

## Raridade (estrutura, não luz)
Precisa ser distinguível em escala de cinza: muda a **forma** e a **quantidade de pips**, não só a cor.

| Nível | Pips | Moldura (`.rframe`) | Selo (`.rtag`) |
|---|---|---|---|
| Comum | 1 | nenhuma | creme, texto escuro |
| Incomum | 2 | faixa inferior de 4 px | verde, texto branco |
| Raro | 3 | faixa + filete interno de 2 px | azul, texto branco |
| Épico | 4 | faixa + filete + cantoneiras | roxo, texto branco |
| Lendário | 5 | faixa + filete duplo + cantoneiras maiores | dourado, texto escuro, um friso duro passa a cada 4 s (desligado no tier `low` e com `prefers-reduced-motion`) |

Componentes: `ItemArt` (figura emoldurada; `framed={false}` quando o pai já é a moldura, como na prateleira), `RarityPips`, `RarityTag`, `ItemMeta`. O cartão de detalhe usa `.rcard` (faixa superior na cor da raridade).

## Tipografia
- `SH Pixel` (Pixelify + VT323 nos dígitos) para texto; `--font-mono` (VT323) para valores em dinheiro grandes.
- Rótulos em caixa normal (a Pixelify em caixa alta confunde C e O).
- Escala: 14 (mínimo, rótulos), 16 (corpo), 18–20 (valores), 28–30 (lucro, preço da régua).

## Layout de jogo
- Colunas: balcão `250–300px` · estoque `1fr` · lateral `340–390px`.
- Barra inferior: mensagens `1fr` · ações `340–440px` (Loja/Garimpar lado a lado, Próximo dia largo, Salvar/Menu/Opções pequenos).
- Corpo do balcão e da lateral rolam por dentro quando a altura não basta (720p).
- Abas: dividem a largura pelo conteúdo; contagem em selo vermelho (`.tab__count`).

## Estados
Todo botão tem normal, hover, pressionado, desabilitado (arte 9-slice) e foco (`:focus-visible`, contorno `--focus`). Alvos de toque ≥ 34 px na barra de ações (40–46 px nos principais).

## Arte pendente (PLACEHOLDER-ART)
- Molduras de raridade em pixel art (5 níveis) para substituir as linhas CSS, mantendo a mesma lógica de forma.
- Selos de raridade e pips em sprite.
- Ícones de perícia (`skill-<id>`) e de perk; moldura de retrato da aba Pessoas.
