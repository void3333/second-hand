# Publicar em portais e começar a monetizar

O jogo oficial fica em https://second-hand-game.github.io/ (deploy em `docs/AGENTES.md` §6).
**Contas, dados bancários e chaves são sempre do humano.** Nenhum agente cria conta nem guarda senha ou token.

## 1. itch.io: pronto para subir hoje
O build completo tem cerca de 1.370 arquivos e 143 MB. O itch.io aceita até **1.000 arquivos** por jogo HTML5, então o pacote do itch é só uma página que **embute o site oficial**. Bônus: o itch sempre mostra a versão mais nova, sem novo upload a cada deploy.

**Arquivo:** `publish/itch/second-hand-itch.zip`, que contém só o `index.html` com um iframe para o site.

Passo a passo (humano, em https://itch.io/game/new):
1. **Title:** Second Hand. **Project URL:** `second-hand`. **Classification:** Game. **Kind of project:** HTML.
2. **Uploads:** envie o `second-hand-itch.zip` e marque "This file will be played in the browser".
3. **Embed options:** viewport **1280 × 720**, marque "Fullscreen button" e "Mobile friendly" (paisagem).
4. **Pricing:** "No payments" agora, ou **"Donate"** (sugestão: US$ 2) para começar a receber já.
5. **Genre:** Simulation. **Tags:** `simulation`, `shop`, `management`, `pixel-art`, `cozy`, `retro`, `brazil`, `1990s`, `trading`, `negotiation`.
6. **Capturas:** use `docs/readme/*.jpg` (title, counter, items, shelf-drag) e uma do diálogo com morador.
7. **Descrição:** use o texto abaixo. Depois, **Visibility: Public**.
8. Em **Edit theme**, use fundo `#1b1915` e links `#f0c870`.

Pelo terminal (opcional): instale o [butler](https://itch.io/docs/butler/), rode `! butler login` (o humano faz o login) e `butler push publish/itch/second-hand-itch.zip <usuario>/second-hand:html`.

### Texto da página (pt-BR)
> **Second Hand**: setembro de 1999. A garagem do Tio Zé agora é sua, junto com R$ 500 e um aluguel que vence toda semana.
> Compre barato de quem chega no balcão, confira se não é falsificado (ou roubado), arrume a prateleira e a vitrine e venda caro para a vizinhança.
> Cada vendedor e cada cliente é um morador do bairro com nome, história e manias. Converse com eles: uma escolha pode baixar o preço, trazer um presente… ou a polícia na sua porta três dias depois.
> Pechincha com régua de humor, 1001 eletrônicos de época, 300 moradores, histórias engraçadas, tristes e algumas bem estranhas.
> Joga no navegador, no PC ou no tablet. Em português.

### Texto da página (en)
> **Second Hand**: September 1999. Uncle Zé's garage is yours now, with R$ 500 and rent due every week.
> Buy low from whoever walks up to the counter, check it's not a fake (or stolen), arrange the shelf and the shop window, and sell high to the neighborhood.
> Every seller and customer is a resident with a name, a story and quirks. Talk to them: a choice can drop the price, bring a gift… or the police at your door three days later.
> Haggling with a mood dial, 1001 period electronics, 300 residents, funny, sad and a few very strange stories. Browser game for PC and tablet. Portuguese for now.

## 2. Doações e apoio (sem vantagem no jogo)
- **itch.io "Donate"**: o caminho mais rápido, com pagamento pelo PayPal ou Stripe da conta do humano.
- **Pix:** só apoio e cosméticos, nunca vantagem nem sorteio (TASKS T11/T12). O humano escolhe o provedor antes de qualquer código.
- Ética (PLANO §4): nada de loot box, sorte paga ou punição por ausência.

## 3. CrazyGames e portais com anúncio: próximo passo
Pedem o jogo **hospedado neles** (upload completo), com o SDK de anúncios. Antes disso falta:
- **Pacote menor:** juntar os sprites dos itens e dos retratos em atlas, para caber no limite de arquivos e carregar rápido (T9b, Codex). Meta: menos de 300 arquivos e menos de 60 MB.
- **SDK do portal:** anúncio só em pausa natural (fim do dia), nunca no meio da negociação. Isso exige aprovação do humano e não pode virar dependência no jogo base (adaptador separado).
- **Conta de desenvolvedor:** criada pelo humano em https://developer.crazygames.com/ (Basic Launch).
- Alternativas no mesmo formato: GameDistribution e Poki (seleção mais rígida).

## 4. Checklist de cada publicação
- [ ] `npm run lint`, `npm test` e `npm run build` verdes; deploy no site oficial.
- [ ] Abrir o itch.io e conferir que o iframe carregou a versão nova (o selo de build fica na tela de título).
- [ ] Nota curta de atualização na página do itch.io ("Devlog"), em pt-BR.
