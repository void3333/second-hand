import type { GameState } from '../sim'

export type CoachFace = 'neutral' | 'happy' | 'surprised' | 'worried' | 'angry'

export interface TutorialStep {
  readonly id: string
  /** Short title on the card. */
  readonly title: string
  /** What to do, in plain words (a child can follow it). **bold** marks what to click. */
  readonly text: string
  /** The why behind it, for whoever likes to understand the business (shown smaller). */
  readonly why?: string
  /** CSS selector of the real element Tio Zé points at (null = no pointing). */
  readonly target?: string
  readonly face: CoachFace
  /** Auto-advance when true. Steps without it show "Próximo". */
  readonly done?: (game: GameState, findingsCount: number) => boolean
}

const exposed = (g: GameState) => g.stock.some((s) => s.stand !== undefined)

/**
 * Tio Zé's guided first day: every step points at the real thing on screen (it never covers
 * it), says what to click and why. Steps with a goal move on by themselves when you do it;
 * any step can be skipped ("Já entendi") and the whole tutorial can be closed.
 */
export const TUTORIAL: readonly TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Bem-vindo à garagem!',
    face: 'happy',
    target: '[data-hud="money"]',
    text: 'Fala, chefe! Eu sou o Tio Zé, dono desta garagem. Estamos em setembro de 1999. Você começa com **R$ 500** (está bem aqui, no alto) e uma ideia: comprar aparelhos usados barato e vender mais caro.',
    why: 'O objetivo é fazer a Second Hand virar loja de verdade até o Ano-Novo. Cada real conta: é com ele que você paga o aluguel, compra estoque e melhora a loja.',
  },
  {
    id: 'clock',
    title: 'O relógio manda no dia',
    face: 'neutral',
    target: '.timectl',
    text: 'O dia anda sozinho, das 8 da manhã até a noite. Nestes botões você **pausa**, deixa **normal** ou **acelera** o tempo. Ficou perdido? Pausa! Nada acontece enquanto está pausado.',
    why: 'Cada parte do dia tem seu clima: manhã calma, correria no almoço e no fim da tarde, noite tranquila. Quando a rua fica vazia, o tempo corre mais rápido sozinho, para você nunca ficar esperando.',
  },
  {
    id: 'counter',
    title: 'Alguém chegou no balcão',
    face: 'surprised',
    target: '.counter',
    text: 'Aqui é o **balcão**. Quem quer vender alguma coisa para você aparece aqui. Olhe o aparelho, quanto a pessoa **pede** e a **tabela** (o preço justo dele). Pediu abaixo da tabela? Pode ser um bom negócio!',
    why: 'A etiqueta colorida ao lado do preço já faz a conta: verde é barganha, vermelho é caro. A raridade (comum, raro, épico...) diz o quanto ele pode valer para um colecionador.',
  },
  {
    id: 'buy',
    title: 'Sua primeira compra',
    face: 'happy',
    target: '.counter__body',
    text: 'Pode clicar em **Aceitar** e pagar o que a pessoa pede. Ou arraste a **régua** para oferecer menos e clique em **Fazer oferta**. Compre um aparelho para continuar!',
    why: 'Cada vendedor tem um preço mínimo escondido. As bolinhas mostram quantas ofertas ele ainda aguenta. Oferta baixa demais ofende e ele vai embora. Pechinchar é a arte do negócio.',
    done: (g) => g.stats.bought >= 1,
  },
  {
    id: 'stock',
    title: 'Seu estoque',
    face: 'neutral',
    target: '.stock',
    text: 'O que você compra vem para cá. Embaixo fica o **depósito** (guardado, ninguém vê). Em cima fica a **vitrine**: porta, holofote, caixa e prateleira. Só vende o que está na vitrine! **Arraste** um aparelho do depósito para a vitrine (ou dê dois cliques nele).',
    why: 'Cada lugar vende de um jeito: a porta chama quem passa na rua, o holofote valoriza o que é raro, o caixa vende miudezas na hora de pagar. Tem dias em que a loja arruma tudo sozinha de manhã.',
    done: exposed,
  },
  {
    id: 'inspect',
    title: 'Olhe de perto antes de vender',
    face: 'worried',
    target: '.stock',
    text: 'Aparelho usado pode ter **defeito**, ser **falsificado** ou até **roubado**, e de longe não dá para ver. **Clique** em um aparelho para abrir o cartão dele e depois em **Inspecionar**.',
    why: 'A inspeção ajuda, mas erra às vezes. Defeito tem conserto (custa dinheiro e alguns dias). Falsificado vende pouco. Roubado dá problema com a polícia.',
    done: (_g, findings) => findings >= 1,
  },
  {
    id: 'sell',
    title: 'Os clientes',
    face: 'happy',
    target: '.side',
    text: 'Os clientes entram, olham a vitrine e fazem uma **proposta** aqui. Gostou do valor? **Aceite**. Achou pouco? **Recuse** e espere outro. Cuidado: cliente esperando demais vai embora bravo. Venda um aparelho!',
    why: 'Cada cliente é de um jeito: tem o apressado, o pechincheiro, o colecionador que paga bem por raridade. Vender rápido em sequência enche a barra de embalo e rende bônus.',
    done: (g) => g.stats.sold >= 1,
  },
  {
    id: 'meters',
    title: 'Fama e atenção da polícia',
    face: 'neutral',
    target: '[data-hud="rep"]',
    text: 'Esta é a sua **reputação**: venda coisa boa e trate bem o cliente que ela sobe. Mais fama, mais gente na loja. Do lado fica a **atenção da polícia**: ela sobe quando você mexe com coisa roubada.',
    why: 'Reputação alta destrava clientes melhores e promoções na carreira. A atenção da polícia nunca baixa sozinha: se ficar alta, a fiscalização aparece sem avisar e leva o que achar.',
  },
  {
    id: 'rent',
    title: 'O aluguel',
    face: 'angry',
    target: '.hud',
    text: 'Eu cobro **aluguel toda semana**, a cada 7 dias. Fica de olho aqui em cima para saber quando vence. Sem dinheiro no dia, a coisa complica!',
    why: 'O aluguel cresce a cada semana, porque a cidade cresce. As metas da loja dão dinheiro extra, e as melhorias (botão Loja) trazem mais espaço e mais movimento.',
  },
  {
    id: 'mail',
    title: 'O correio',
    face: 'happy',
    target: '.mailbtn',
    text: 'Toda manhã o carteiro passa. Aqui chegam **cartas, contas, pagamentos e pacotes**, alguns bem estranhos! Quando o sininho aparecer, **clique** para abrir.',
    why: 'Conta com prazo tem multa se atrasar. Cartas contam pedaços da vida dos vizinhos, e algumas viram histórias que continuam pelas semanas.',
  },
  {
    id: 'night',
    title: 'A madrugada',
    face: 'surprised',
    target: '.night-btn',
    text: 'Quando a loja fecha, a cidade continua viva. Na **madrugada** você pode garimpar ferro-velho, ir à feira, ou viver alguma aventura. Cada noite é diferente.',
    why: 'De noite aparecem os achados mais raros e os maiores riscos. É escolha sua: descansar também é uma opção.',
  },
  {
    id: 'nextday',
    title: 'Fechando o dia',
    face: 'neutral',
    target: '.actions .btn--big',
    text: 'O dia acaba sozinho à noite, mas se quiser pode encerrar antes. Clique em **Próximo dia** quando terminar: a porta de enrolar desce, você vê o resumo e amanhã tem mais!',
    why: 'O jogo salva sozinho a cada dia. O resumo mostra quanto entrou, quanto saiu e o que vale o seu estoque.',
    done: (g) => g.day >= 2,
  },
  {
    id: 'end',
    title: 'Agora é com você',
    face: 'happy',
    text: 'É isso, chefe. Compre barato, confira bem, exponha com carinho, venda caro e pague o aluguel. Monte a loja até o Ano-Novo e ela é sua. Qualquer dúvida, passe o mouse em cima das coisas. Boa sorte!',
  },
]
