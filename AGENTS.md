# AGENTS.md — regras para qualquer agente (Claude Code, Codex, outros)

Projeto: Second Hand, jogo web de comércio de eletrônicos usados (1999, estética PS1).
Dono do projeto: humano. Agentes executam tarefas pequenas e bem definidas.

## Antes de começar
1. Leia SÓ: este arquivo, STATE.md e a tarefa atual em TASKS.md.
2. Leia GAME_DESIGN.md apenas se a tarefa mexer em regras do jogo.
3. NÃO explore o repositório inteiro. Abra só os arquivos-alvo da tarefa.

## Regras
- Faça somente a tarefa pedida. Nada de funcionalidades extras.
- Sem dependência nova sem pedir aprovação.
- NÃO usar no MVP: Phaser, Supabase, Notion, backend. Tudo roda no navegador.
- Sem segredos, chaves ou credenciais no código. Sem código de pagamento fora da tarefa de Pix.
- Simulação em TypeScript puro em `src/sim` (sem React). UI em `src/ui`. Dados em `src/data` (JSON).
- Antes de terminar: `npm run lint` e `npm test` devem passar. Mostre só as falhas, não a saída inteira.
- Um dono por módulo (veja abaixo). Se precisar mexer em módulo de outro, pare e avise.

## Donos de módulo
- `src/sim`, `src/ui`: Claude.
- `src/data`, `public/assets` (arte, tabelas, textos): GPT.
- Testes, e2e, deploy, scripts: Codex.
- Código de pagamento: um agente escreve, o outro revisa.

## Ao terminar
Atualize STATE.md em NO MÁXIMO 10 linhas: o que foi feito, o que falta, decisões. Marque a tarefa em TASKS.md.

## Idioma
Código e nomes em inglês. Textos do jogo e documentos em português do Brasil.
