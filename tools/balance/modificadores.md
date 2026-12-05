# T9 — Balanceamento dos modificadores

Simulação sobre o jogo integrado no commit `554f9b5`, com os quatro perfis do teste de balanceamento. Foram 2.560 partidas. Para cada perfil, as mesmas 20 sementes foram usadas sem modificador, com o sorteio normal e com cada um dos 30 modificadores isolados. Vitória corresponde aos finais de prosperidade ou compra do imóvel.

| Perfil | Sem modificadores | Sorteio normal |
| --- | ---: | ---: |
| Novato | 0% (0/20) | 0% (0/20) |
| Cuidadoso | 10% (2/20) | 20% (4/20) |
| Esperto | 45% (9/20) | 55% (11/20) |
| Arriscado | 0% (0/20) | 0% (0/20) |

## O que mudou mais

- Nenhum modificador isolado passou de 90%. Novato e arriscado ficaram em 0/20 na referência e em todos os cenários isolados.
- No cuidadoso, **Feira de Domingo** subiu de 10% para 45%. Sete derrotas viraram vitória e nenhuma vitória virou derrota. A **Feira de Quinta** chegou a 40%, com oito ganhos e duas perdas.
- **Dólar Alto** e **Rádios Encalhados** foram os únicos casos em que um perfil saiu de uma referência com vitórias e caiu abaixo de 5%. Ambos derrubaram o cuidadoso de 2/20 para 0/20. O esperto subiu de 9/20 para 13/20 com Dólar Alto e para 11/20 com Rádios Encalhados.
- No esperto, **Câmbio Manso**, **Acordo no Aluguel** e as três **feiras** chegaram a 85%, ante 45% na referência. **Peças em Falta** reduziu esse perfil a 20%, com seis vitórias perdidas e uma derrota revertida.

Eu começaria testando a feira com um vendedor extra em vez de dois, pois ela elevou os dois perfis que vencem. Em seguida, vale simular novos lotes para Câmbio Manso, Acordo no Aluguel e Peças em Falta. Em uma amostra de 20, uma vitória equivale a 5 pontos percentuais. Os resultados isolados ajudam a priorizar testes, e o sorteio normal dá uma referência das combinações do jogo.

## Cada modificador isolado

| ID | Novato | Cuidadoso | Esperto | Arriscado |
| --- | ---: | ---: | ---: | ---: |
| `customs-delay` | 0% (0/20) | 5% (1/20) | 50% (10/20) | 0% (0/20) |
| `donated-tools` | 0% (0/20) | 15% (3/20) | 65% (13/20) | 0% (0/20) |
| `dry-season` | 0% (0/20) | 10% (2/20) | 45% (9/20) | 0% (0/20) |
| `empty-properties` | 0% (0/20) | 25% (5/20) | 75% (15/20) | 0% (0/20) |
| `extra-inspector` | 0% (0/20) | 25% (5/20) | 45% (9/20) | 0% (0/20) |
| `generous-uncle` | 0% (0/20) | 10% (2/20) | 70% (14/20) | 0% (0/20) |
| `good-exchange` | 0% (0/20) | 25% (5/20) | 85% (17/20) | 0% (0/20) |
| `high-dollar` | 0% (0/20) | 0% (0/20) | 65% (13/20) | 0% (0/20) |
| `invoice-campaign` | 0% (0/20) | 25% (5/20) | 45% (9/20) | 0% (0/20) |
| `office-recess` | 0% (0/20) | 25% (5/20) | 45% (9/20) | 0% (0/20) |
| `open-bus-stop` | 0% (0/20) | 10% (2/20) | 60% (12/20) | 0% (0/20) |
| `parts-shortage` | 0% (0/20) | 5% (1/20) | 20% (4/20) | 0% (0/20) |
| `passing-showers` | 0% (0/20) | 10% (2/20) | 45% (9/20) | 0% (0/20) |
| `quiet-audio` | 0% (0/20) | 0% (0/20) | 55% (11/20) | 0% (0/20) |
| `quiet-rival` | 0% (0/20) | 15% (3/20) | 45% (9/20) | 0% (0/20) |
| `radio-club` | 0% (0/20) | 20% (4/20) | 60% (12/20) | 0% (0/20) |
| `radio-collector` | 0% (0/20) | 5% (1/20) | 80% (16/20) | 0% (0/20) |
| `rent-freeze` | 0% (0/20) | 20% (4/20) | 85% (17/20) | 0% (0/20) |
| `rent-increase` | 0% (0/20) | 10% (2/20) | 40% (8/20) | 0% (0/20) |
| `repair-coop` | 0% (0/20) | 10% (2/20) | 75% (15/20) | 0% (0/20) |
| `rival-corner` | 0% (0/20) | 10% (2/20) | 40% (8/20) | 0% (0/20) |
| `rival-flyers` | 0% (0/20) | 5% (1/20) | 50% (10/20) | 0% (0/20) |
| `saturday-fair` | 0% (0/20) | 25% (5/20) | 85% (17/20) | 0% (0/20) |
| `school-open` | 0% (0/20) | 10% (2/20) | 55% (11/20) | 0% (0/20) |
| `street-works` | 0% (0/20) | 20% (4/20) | 55% (11/20) | 0% (0/20) |
| `sunday-fair` | 0% (0/20) | 45% (9/20) | 85% (17/20) | 0% (0/20) |
| `thursday-fair` | 0% (0/20) | 40% (8/20) | 85% (17/20) | 0% (0/20) |
| `uncle-extra` | 0% (0/20) | 10% (2/20) | 65% (13/20) | 0% (0/20) |
| `uncle-savings` | 0% (0/20) | 10% (2/20) | 35% (7/20) | 0% (0/20) |
| `wet-block` | 0% (0/20) | 10% (2/20) | 45% (9/20) | 0% (0/20) |

## Reproduzir

As sementes são `1000 + i * 7919` para `i` de 0 a 19. No PowerShell:

```powershell
$env:BALANCE = 'procgen'
npm.cmd test -- src/store/balance.test.ts --disableConsoleIntercept
```

Cada perfil emite uma linha `BALANCE_RESULT` com as vitórias, os limites cruzados e as contagens pareadas de ganhos e perdas. Para rodar um único perfil, configure `BALANCE_PROFILE` de `0` a `3` antes do comando.
