# AGENTS.md — leia isto primeiro (Claude Code, Codex, GPT, qualquer agente)

Projeto: **Second Hand**, jogo web sobre uma loja de eletrônicos usados em 1999 (Brasil, estética PS1/cozy).
Jogo publicado: https://second-hand-game.github.io/ · Repositório: https://github.com/void3333/second-hand
Dono do projeto: **humano**. Os agentes executam tarefas pequenas e bem definidas.

## Começar uma sessão (em qualquer PC)
1. Leia **só**: este arquivo, a seção "Onde paramos" do `STATE.md` e a sua tarefa no `TASKS.md`.
2. Leia `docs/AGENTES.md` (manual: instalação, comandos, pipelines, deploy) na primeira sessão num PC novo ou quando a tarefa tocar um pipeline.
3. Leia `GAME_DESIGN.md` só se a tarefa mexer em regra do jogo. `docs/PLANO.md` é o norte (por que cada versão existe).
4. **Não** explore o repositório inteiro. Abra só os arquivos-alvo da tarefa.
5. Sem tarefa explícita do humano? Pegue a **primeira `[ ]` do seu papel** na versão em andamento do `TASKS.md`.

## Quem faz o quê
| Agente | É dono de | Faz também |
| --- | --- | --- |
| **Claude** (Claude Code) | `src/sim`, `src/ui`, `src/store`, `src/audio`, `src/story` (código do jogo), `art/build-cast*.mjs` | Regras, UI/UX, som, falas e encontros; build e deploy quando pedido |
| **Codex** | testes, e2e, deploy, `scripts/`, `tools/` | **Opera o painel de arte**: gera folhas, envia, fatia e confere os retratos do elenco e os lotes de arte |
| **GPT** (chat) | `src/data`, `art/catalog.json`, `public/assets` (arte e tabelas) | Textos longos, prompts e revisão de tom |
| **Humano** | decisões, contas externas (itch.io, CrazyGames, Pix), aprovações | Playtest |

Precisa mexer num módulo de outro dono? **Pare e avise** (ou registre em STATE.md e explique no relatório). Código de pagamento: um agente escreve e outro revisa.

## Regras
- Faça só a tarefa pedida. Sem funcionalidade extra.
- Sem dependência nova sem aprovação. **Proibido no MVP:** Phaser, Supabase, Notion, backend. Tudo roda no navegador.
- Sem segredos, chaves ou credenciais no código. Sem código de pagamento fora da tarefa de Pix.
- A simulação fica em TypeScript puro em `src/sim` (sem React), a UI em `src/ui` e os dados em `src/data` (JSON).
- **Mídia de terceiros:** só **CC0** (domínio público), com origem anotada (ex.: `public/audio/CREDITS.md`). Nunca use nome, personagem, logo ou música de produto real.
- **Personagens:** o nome combina com o gênero do retrato. Apelido nunca descreve corpo, cor de pele, cabelo ou origem. Duas pessoas na tela nunca têm o mesmo rosto.
- **Imagens:** nunca ampliar acima da resolução original (retratos: 512 px reais).
- Ética (PLANO §4): sem punição por ausência, sem sorte paga e sem flash forte. Respeite `prefers-reduced-motion`.
- Antes de terminar, `npm run lint` e `npm test` devem passar. Mostre só as falhas.

## Ao terminar
- Atualize `STATE.md`: a seção "Onde paramos" e, no fim, no máximo 10 linhas com o que foi feito, o que falta e as decisões. Marque a tarefa em `TASKS.md`.
- Commit com mensagem em pt-BR (`feat:`, `fix:`, `docs:`...) no branch de trabalho (`feat/alpha-jogavel`) e push também para `main`, se o humano pediu publicação. Deploy: `docs/AGENTES.md` §Deploy.
- Não commite trabalho de outro dono que esteja pela metade (ex.: retratos novos do Codex em `raw/` e `public/assets/characters/cast`).

## Idioma
Código e nomes em inglês. Textos do jogo, documentos, commits e conversa com o humano em **português do Brasil, com acentos**.
