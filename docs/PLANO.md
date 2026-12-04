# PLANO.md: overhaul de jogabilidade, dopamina, som e progressão

Escrito em 04/12/2026. É o norte das próximas versões; o TASKS.md traz as tarefas com aceite.
Regra: cada versão continua jogável e publicável sozinha.

## 1. O que aprendemos com quem fez sucesso

| Jogo | Por que prendeu | O que levamos para o Second Hand |
|---|---|---|
| **How to Fish** (ago/2026, 1 mi de cópias em 2 dias) | Barato, entende-se em minutos, situações absurdas e imprevisíveis que viram clipe. Cada partida gera uma história para contar. | Os primeiros 5 minutos precisam ter um "momento". Itens e eventos absurdos (lendários bizarros, o Sinistro) feitos para print e clipe. Nada de tutorial longo. |
| **TCG Card Shop Simulator** (4 mi de jogadores, 96% positivo) | Dois loops que se alimentam: a loja paga as caixas de cartas, e a carta rara paga a expansão da loja. **Abrir pacote** segura o jogo nas partes mornas. Dilema: guardar a carta rara ou vender. | A **inspeção vira abertura de pacote**. Lotes fechados comprados às cegas. Um dilema real: vender o achado ou guardar para a coleção. |
| **Minecraft** | Regras simples com teto alto. A progressão traz conforto e eficiência, não permissão. O jogador inventa as próprias metas. Novidade constante e laço social. | A prateleira e a loja como "sandbox" de arrumação e decoração. O **Caderno de Achados** dos 1001 itens como meta autodirigida. Nenhuma mecânica trancada atrás de muro: ferramentas só deixam tudo mais confortável. |
| **Balatro** | Tire a animação e o som e sobra uma calculadora: o "suco" é o jogo. Os números sobem contando, com som que fica mais agudo a cada passo. | Toda venda e toda compra **contam na tela**, com som subindo, multiplicadores e combos. |
| **Idle e jogos de coleção** | Recompensa variável com "pity" (garantia depois de N tentativas sem sorte). Metas diárias e semanais. Prazer de acumular e completar. | Sorte com rede de proteção: um lote raro garantido a cada N lotes. Metas do dia e da semana. Coleções com bônus. |

Fontes: GamesRadar e Inven Global (How to Fish); PC Gamer, GameSpew e Outlook Respawn (TCG Card Shop Simulator); Game Developer e Univ. Twente (Minecraft); GMTK e PSU (Balatro); GameAnalytics (retenção em idle).

## 2. Diagnóstico do Second Hand hoje

- **O núcleo é bom:** comprar no balcão, inspecionar, arrumar, vender e pagar o aluguel. Isso já dá tensão e dilema.
- **Falta pico.** O que tem de mais emocionante, descobrir um achado ou levar um golpe, acontece num clique seco. Não há antecipação nem revelação.
- **Recompensas planas.** A venda soma dinheiro, mas não comemora. Raridade, combos e sequência de vendas existem, só que quase não se sentem.
- **A progressão aparece pouco.** Perícias, postos, lugares e metas existem, mas o jogador não vê o próprio crescimento dia a dia.
- **Ganchos fracos entre dias.** O "só mais um dia" depende só do aluguel. Falta um laço aberto: amanhã chega X, a encomenda vence, a feira é sábado.
- **Nada para contar.** Um item bizarro ou um golpe épico não vira print, nem história, nem comparação com amigo.
- **Uma partida só.** Depois de 31/12 não há motivo para recomeçar.

## 3. Pilares do overhaul

1. **Toda ação tem peso (game feel).** Som, número contando, tremidinha, partícula, vibração no tablet. Cada ação tem entrada, ápice e saída.
2. **O achado é o coração (pacote).** Inspecionar é revelar. O ritual tem antecipação (tiques, som subindo), revelação por raridade e reação (do Tio Zé, do cliente).
3. **Sorte justa.** Recompensa variável com garantia. O jogador sente sorte, nunca injustiça.
4. **Crescer à vista.** Curto (a venda), médio (o dia), longo (a semana, o posto, a loja) e meta (entre partidas). Os quatro aparecem na tela.
5. **Laços abertos.** Todo fim de dia deixa pelo menos uma promessa para amanhã.
6. **Sandbox da loja.** Arrumar, decorar e colecionar por gosto, com bônus pequenos que recompensam o capricho.
7. **Momentos compartilháveis.** Achado lendário, golpe épico e fim de partida viram um cartão bonito para print.

## 4. Ética: prender sem ser predatório

Queremos o jogador voltando porque o jogo é bom, não porque a gente o prendeu.
- **Sem punição por ausência:** nada de sequência diária que se perde, e o save não "estraga".
- **Sorte só dentro do jogo:** nada de caixa paga, nem compra de lote com dinheiro real. O Pix futuro nunca vende vantagem nem sorteio.
- **Respeito ao tempo:** ponto de parada natural ao fim de cada dia, e salvar a qualquer hora.
- **Pity transparente:** o caderno mostra "faltam N lotes para um garantido".
- **Sem flash forte:** acessibilidade e `prefers-reduced-motion` em todo efeito novo.

## 5. Roadmap por versões

### v0.2 "Sentir" (game feel e som), cerca de 2 semanas
O que já existe passa a ser gostoso de fazer.
- **Venda estilo Balatro:** o preço conta subindo, com som que sobe de tom, multiplicadores (combo, vitrine, sequência) aplicados um a um, e um carimbo de "VENDIDO" com moeda e vibração.
- **Compra:** o item desliza do balcão para a mão, o dinheiro sai contando, e a régua de pechincha tem tensão (tique a cada passo, paciência do vendedor em batimentos).
- **Mixagem e identidade sonora:**
  - um som por família de ação;
  - assinatura por raridade (5 "stingers");
  - ambiente da garagem (rua, rádio AM, ventilador);
  - prioridade de vozes;
  - sem som repetido em cima de outro.
- **Vibração no tablet** (Android) nos picos. Opção para desligar.
- **Primeiros 10 minutos:** na primeira oferta já existe um achado garantido, o Tio Zé ensina fazendo, e o primeiro dia fecha com uma comemoração.

### v0.3 "O Achado" (revelação e coleção), cerca de 3 semanas
- **Inspeção como abertura de pacote:** antecipação (lupa, tiques, som subindo), revelação por raridade e veredito com reação. Defeito, falsificado e roubado também ganham revelação, porque o golpe também é "momento".
- **Lotes fechados:** caixa de feira, saco de sucata, herança de vô. Vêm com 3 a 6 itens às cegas, preço fechado, e são abertos um a um. Pity: lote raro garantido a cada N.
- **Caderno de Achados:** 1001 silhuetas por categoria, com estrelas por estado (com defeito, consertado, perfeito). Coleções temáticas (ex.: "Sala de 1985") dão bônus pequenos e permanentes.
- **O dilema TCG:** vender o raro para crescer ou guardá-lo no caderno, com bônus de vitrine e status.
- **O Sinistro:** chance de 1 em 100.000, com revelação própria. Lenda urbana do jogo.

### v0.4 "Só Mais Um Dia" (ganchos e ritmo), cerca de 2 a 3 semanas
- **Fim de dia com promessa:** a prévia de amanhã mostra o "vendedor misterioso", a feira, o vencimento da encomenda e a visita do fiscal.
- **Semana com chefe:** o aluguel vira evento com desafio (meta da semana, bônus por pagar adiantado).
- **Eventos absurdos e memoráveis** (o "How to Fish" do jogo), cada um com escolha: o homem com 40 controles remotos, o vizinho que jura que o rádio fala sozinho, a blitz.
- **Clientes com história:** clientes que voltam, pedem coisas e se lembram do que você vendeu (já temos a base nas vidas dos NPCs).
- **Ritmo do dia:** manhã de compra, tarde de venda, noite de garimpo, com picos e respiros.

### v0.5 "A Loja É Minha" (sandbox e expansão), cerca de 3 semanas
- Decoração da loja (pôsteres, luz, tapete, rádio), com bônus pequenos de atmosfera.
- Prateleiras temáticas e vitrine montada pelo jogador, com combos de exibição.
- Expansão visível: cada melhoria muda o cenário.
- Bancada de reparo jogável (minijogo curto e opcional; quem não quiser, paga o técnico).

### v0.6 "Ano-Novo" (rejogar e compartilhar), cerca de 2 a 3 semanas
- **Meta entre partidas:** o caderno, as coleções e as perícias de "fama" passam de uma partida para a outra. Novas lojas e regras se desbloqueiam.
- **Modo sem fim** depois de 31/12, e **modo diário** com semente fixa e placar local.
- **Cartão de print:** achado do dia, golpe da semana, resumo da partida. É uma imagem pronta para compartilhar, sem servidor.
- **Desafios por partida** (só eletrônicos de 1980, nenhuma compra acima de R$ 50...).

## 6. Como saber se funcionou

Antes da telemetria (que precisa de aprovação), medimos com:
- **Bots** (`balance.test.ts`): tempo até o primeiro achado, frequência de picos por dia e curva de dinheiro.
- **Playtest** com 5 pessoas por versão, observando:
  - "pediu mais um dia?";
  - "printou algo?";
  - "do que lembrou no dia seguinte?";
  - onde parou.
- **Metas por versão:**

| Versão | Meta |
|---|---|
| v0.2 | Toda ação tem som e retorno visual; 0 ações "mudas" |
| v0.3 | Primeiro achado raro em menos de 10 min; 1 revelação forte por dia |
| v0.4 | No playtest, a maioria joga 3 dias ou mais na primeira sessão |
| v0.6 | Alguém recomeça uma partida por vontade própria |

## 7. Ordem de execução

1. **v0.2:** barato, e melhora tudo o que já existe.
2. **v0.3:** o pico emocional que falta.
3. **v0.4:** o ritmo e os ganchos.
4. **v0.5 e v0.6:** profundidade e rejogabilidade.

A publicação em portais (CrazyGames, itch.io) pode sair entre a v0.3 e a v0.4.
