import type { GameState } from '../sim'

export interface TutorialStep {
  readonly id: string
  readonly text: string
  /** Auto-advance when true. Steps without it show a "Próximo" button. */
  readonly done?: (game: GameState, findingsCount: number) => boolean
}

/** Tio Zé's guided first days. Skippable at any time. */
export const TUTORIAL: readonly TutorialStep[] = [
  {
    id: 'welcome',
    text: 'Fala, chefe! Aqui é o Tio Zé, dono da garagem. É setembro de 1999: você tem R$ 500 e até 31 de dezembro para fazer a Second Hand virar uma loja de verdade. E eu cobro aluguel toda semana.',
  },
  {
    id: 'buy',
    text: 'Opa, olha o que chegou no balcão! Esse aparelho é RARO e o rapaz pede bem abaixo da tabela: isso é um achado. Pode aceitar direto ou arrastar a régua e clicar em "Fazer oferta" para pedir menos (ele tem um piso escondido, não abuse). Compre!',
    done: (g) => g.stats.bought >= 1,
  },
  {
    id: 'inspect',
    text: 'Todo aparelho pode ter defeito, ser falsificado ou roubado, e você não vê isso de cara. Clique em "Inspecionar" no estoque. A inspeção ajuda, mas erra às vezes.',
    done: (_g, findings) => findings >= 1,
  },
  {
    id: 'nextday',
    text: 'Terminou o dia? Clique em "Próximo dia". Os clientes chegam de manhã, e novos vendedores também.',
    done: (g) => g.day >= 2,
  },
  {
    id: 'sell',
    text: 'Um cliente quer o seu aparelho. Peça um preço: se for alto demais, ele faz uma contraproposta ou vai embora. Venda um aparelho.',
    done: (g) => g.stats.sold >= 1,
  },
  {
    id: 'rent',
    text: 'O aluguel vence a cada 7 dias e cresce a cada semana. Olhe o painel de cima. Metas rendem dinheiro, e as melhorias da loja aumentam estoque e movimento.',
  },
  {
    id: 'risk',
    text: 'Cuidado com mercadoria roubada: vendedor esquisito, número de série raspado... A fiscalização aparece sem avisar, e a atenção da polícia só sobe. À noite você ainda pode garimpar em ferro-velho e feiras.',
  },
  {
    id: 'end',
    text: 'É isso. Compre barato, confira bem, venda caro e pague o aluguel. Compre o box da Galeria até o Ano-Novo e a loja é sua. Boa sorte!',
  },
]
