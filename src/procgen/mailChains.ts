import type { Category, Rarity } from '../sim/types'
import { seededRandom } from './random'

export type ChainCondition =
  | { readonly kind: 'day' | 'money' | 'rep'; readonly min: number }
  | { readonly kind: 'sale'; readonly category: Category }

export type ChainReward =
  | { readonly kind: 'money' | 'rep'; readonly amount: number }
  | { readonly kind: 'item'; readonly category: Category; readonly rarity: Rarity }

export interface ChainChapter {
  readonly subject: string
  readonly body: string
  readonly condition: ChainCondition
}

export interface MailChain {
  readonly id: string
  readonly title: string
  readonly from: string
  readonly chapters: readonly ChainChapter[]
  readonly reward: ChainReward
}

export interface MailChainContext {
  readonly day: number
  readonly money: number
  readonly reputation: number
  readonly soldCategories: readonly Category[]
}

export interface MailChainProgress {
  /** Number of chapters already sent, from zero to the chain length. */
  readonly sent: number
  readonly lastSentDay?: number
}

export interface MailChainLetter extends ChainChapter {
  readonly id: string
  readonly chainId: string
  readonly chainStep: number
  readonly from: string
  readonly reward?: ChainReward
}

const stories: readonly MailChain[] = [
  { id: 'warehouse', from: 'A. do Armazém', title: 'A porta no inventário', reward: { kind: 'item', category: 'office', rarity: 'rare' },
    chapters: [
      { subject: 'O tijolo claro', body: 'A planta do armazém tem uma porta que a rua não vê. Procure o tijolo claro perto da entrada.', condition: { kind: 'day', min: 5 } },
      { subject: 'A chave chata', body: 'O tijolo abriu na mão. A chave de dentro serve numa porta baixa, atrás de uma estante.', condition: { kind: 'rep', min: 8 } },
      { subject: 'Prateleiras vazias', body: 'As caixas foram para um comerciante quando fecharam o armazém. Só ficou uma pasta de papel-carbono.', condition: { kind: 'sale', category: 'office' } },
      { subject: 'Última linha', body: 'A última linha da pasta traz o endereço da sua loja. A peça guardada junto ao papel é sua.', condition: { kind: 'day', min: 10 } },
    ],
  },
  { id: 'grandmother', from: 'Rita da Travessa', title: 'A caixa da avó', reward: { kind: 'rep', amount: 4 },
    chapters: [
      { subject: 'A mudança de Rita', body: 'Minha avó deixou três caixas. Uma tem manual, outra tem louça e a terceira veio trancada.', condition: { kind: 'day', min: 6 } },
      { subject: 'Barbante de lã', body: 'A chave estava amarrada no avental. Pedi que confirmassem no bairro onde fica seu balcão.', condition: { kind: 'money', min: 120 } },
      { subject: 'Receita no verso', body: 'O eletrodoméstico veio com receita do bolo da feira. Quero saber se ainda tem gente comprando usado por aqui.', condition: { kind: 'sale', category: 'home' } },
      { subject: 'Receita para dividir', body: 'Fiz o bolo. Dei seu endereço a quem perguntou onde se conserta aparelho antigo.', condition: { kind: 'day', min: 11 } },
    ],
  },
  { id: 'admirer', from: 'Da janela em frente', title: 'Um bilhete do outro lado', reward: { kind: 'rep', amount: 6 },
    chapters: [
      { subject: 'A luz que sobra', body: 'Da janela vejo sua luz quando o resto do comércio fecha. Guardei o primeiro recibo que vi cair na rua.', condition: { kind: 'day', min: 7 } },
      { subject: 'Um recorte sem nome', body: 'Minha mãe tinha uma loja. Seu jeito de prender as etiquetas me lembrou o livro-caixa dela.', condition: { kind: 'rep', min: 12 } },
      { subject: 'O nome no papel', body: 'Pode escrever que o seu comércio está fazendo falta boa. Um dia eu entro para olhar o balcão.', condition: { kind: 'day', min: 24 } },
      { subject: 'Uma visita curta', body: 'Hoje fui buscar fita e voltei com conversa. Deixei sua placa desenhada no mural da escola.', condition: { kind: 'day', min: 12 } },
    ],
  },
  { id: 'fake-invoice', from: 'Célio da Segunda Via', title: 'A cobrança que não existia', reward: { kind: 'money', amount: 45 },
    chapters: [
      { subject: 'Conta vencida', body: 'Chegou para mim uma cobrança com seu endereço e meu telefone. O carimbo tem tinta fresca demais.', condition: { kind: 'day', min: 8 } },
      { subject: 'Dos dois lados', body: 'A cópia no verso diz que o pagamento é no pátio. Fiz uma segunda via para a associação conferir.', condition: { kind: 'money', min: 150 } },
      { subject: 'Canhoto duplicado', body: 'A associação achou o mesmo número em cinco cartas. O sujeito da cobrança saiu antes de explicar.', condition: { kind: 'rep', min: 15 } },
      { subject: 'Troco devolvido', body: 'O comércio juntou o que recuperou dos envelopes. Mandaram uma parte para agradecer por ter ajudado a circular o aviso.', condition: { kind: 'day', min: 13 } },
    ],
  },
  { id: 'valle', from: 'Inês del Valle', title: 'A vitrola do outro lado da fronteira', reward: { kind: 'item', category: 'audio', rarity: 'epic' },
    chapters: [
      { subject: 'Voz de longe', body: 'Coleciono aparelhos feitos em cidades de fronteira. Ouvi no rádio um nome parecido com o da sua loja.', condition: { kind: 'day', min: 9 } },
      { subject: 'O furo no dedo', body: 'Na minha vitrola falta a tampa que tinha um furo para o dedo. Uma foto pode tirar minha dúvida.', condition: { kind: 'sale', category: 'audio' } },
      { subject: 'Duas caixas iguais', body: 'Tenho uma peça repetida e sua rua conhece coisa que não vejo por aqui. Podemos trocar sem mandar a coleção toda.', condition: { kind: 'rep', min: 20 } },
      { subject: 'No malote', body: 'O malote vai com a peça repetida e meu endereço embaixo. Guarde o embrulho, porque o correio volta por aqui.', condition: { kind: 'day', min: 14 } },
    ],
  },
  { id: 'previous-owner', from: 'Ivo do Terminal', title: 'Do primeiro dono', reward: { kind: 'item', category: 'video', rarity: 'uncommon' },
    chapters: [
      { subject: 'A etiqueta antiga', body: 'O balcão do terminal me mostrou seu anúncio. Acho que já tive uma das peças que passou pela sua loja.', condition: { kind: 'day', min: 10 } },
      { subject: 'Uma festa em fita', body: 'Gravei a festa da minha filha por cima do programa da tarde. Esqueci de escrever o nome na fita.', condition: { kind: 'sale', category: 'video' } },
      { subject: 'A caixa correta', body: 'Encontrei o vídeo da festa no fundo de um armário. A peça que deixei com você pode seguir viagem em paz.', condition: { kind: 'money', min: 180 } },
      { subject: 'Um par que sobrou', body: 'A caixa do filme trouxe um aparelho sem par. Fica com ele, que agora tenho de cuidar só da fita.', condition: { kind: 'day', min: 15 } },
    ],
  },
  { id: 'neighborhood-team', from: 'Bento do Campo', title: 'A ficha do jogo parado', reward: { kind: 'rep', amount: 5 },
    chapters: [
      { subject: 'Um placar provisório', body: 'O União do Pátio ganhou no domingo. A chuva levou a folha do placar antes da assinatura.', condition: { kind: 'day', min: 11 } },
      { subject: 'A foto na cerca', body: 'Alguém tirou foto do último lance. Ninguém sabe de onde veio o filme, mas o rapaz da cerca viu tudo.', condition: { kind: 'day', min: 18 } },
      { subject: 'No varal do clube', body: 'Achamos o negativo junto com as fichas. O clube perguntou se existe lugar na rua para testar o material.', condition: { kind: 'sale', category: 'photo' } },
      { subject: 'Sábado no campo', body: 'O resultado foi confirmado. Puseram seu comércio na lista dos vizinhos que ajudaram a guardar a história.', condition: { kind: 'day', min: 16 } },
    ],
  },
  { id: 'relay', from: 'Lia da Subestação', title: 'A noite que o quarteirão apagou', reward: { kind: 'money', amount: 80 },
    chapters: [
      { subject: 'A hora do estalo', body: 'A associação anotou o horário em que a luz caiu. O relógio da portaria parou dez minutos antes.', condition: { kind: 'day', min: 12 } },
      { subject: 'O relógio parado', body: 'O pessoal achou uma pilha usada no relógio. Queremos comparar as ferramentas que apareceram na mesma rua.', condition: { kind: 'sale', category: 'tools' } },
      { subject: 'O recibo de serviço', body: 'Confirmaram o reparo da iluminação. A comissão vai pagar parte do que gastamos para conferir.', condition: { kind: 'rep', min: 22 } },
      { subject: 'Luz de volta', body: 'Deixei o acerto no envelope da associação. A calçada já está acesa de novo.', condition: { kind: 'day', min: 17 } },
    ],
  },
  { id: 'school', from: 'Vânia do Noturno', title: 'Um programa para o último dia', reward: { kind: 'item', category: 'computing', rarity: 'rare' },
    chapters: [
      { subject: 'O laboratório fechado', body: 'O computador da escola está com medo de mudar de século, disse um aluno. Pedi que trouxessem um relatório.', condition: { kind: 'day', min: 13 } },
      { subject: 'A planilha em disquete', body: 'A planilha soma tudo, menos o ano novo. Algum aluno já passou na sua loja atrás de uma peça.', condition: { kind: 'sale', category: 'computing' } },
      { subject: 'O teste de sábado', body: 'Mudamos a data na bancada da escola. O aparelho reiniciou e a turma ficou esperando o resto.', condition: { kind: 'day', min: 45 } },
      { subject: 'Data seguinte', body: 'O teste passou. Uma unidade que sobrou do laboratório foi embrulhada junto com o relatório.', condition: { kind: 'day', min: 18 } },
    ],
  },
  { id: 'phone', from: 'Elo do Orelhão', title: 'A lista que trocou de mão', reward: { kind: 'money', amount: 55 },
    chapters: [
      { subject: 'O número que toca', body: 'A lista do orelhão perdeu uma página. Tem gente anotando recado no verso do cartão.', condition: { kind: 'day', min: 14 } },
      { subject: 'Dois números iguais', body: 'Pusemos as chamadas em ordem. A próxima pessoa da lista disse que procura aparelho para receber encomenda.', condition: { kind: 'sale', category: 'phones' } },
      { subject: 'O valor da ligação', body: 'A vizinhança juntou dinheiro para imprimir página nova. O caixa está com o troco separado.', condition: { kind: 'money', min: 200 } },
      { subject: 'A página devolvida', body: 'O número certo já está afixado. Mandei o troco, porque você emprestou um canto do balcão para os recados.', condition: { kind: 'day', min: 19 } },
    ],
  },
]

const signatures = [
  'Guarde esta folha no envelope.',
  'Eu escrevo de novo quando tiver outra notícia.',
  'A data vai no verso.',
  'O carteiro disse que passa cedo.',
  'Se o papel amassar, ainda dá para ler.',
]

// Embaralha dez histórias completas por semente e dá a cada uma um fecho de carta.
// As condições e recompensas de um mesmo arco ficam estáveis durante a partida.
export function mailChains(seed: number): MailChain[] {
  const random = seededRandom(seed)
  const pick = (limit: number) => Math.floor(random() * limit)
  const result = stories.map(story => {
    const sign = signatures[pick(signatures.length)]
    return {
      ...story,
      reward: { ...story.reward },
      chapters: story.chapters.map(chapter => ({
        ...chapter, body: `${chapter.body} ${sign}`, condition: { ...chapter.condition },
      })),
    }
  })
  for (let index = result.length - 1; index > 0; index--) {
    const swap = pick(index + 1)
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

function meets(condition: ChainCondition, ctx: MailChainContext): boolean {
  switch (condition.kind) {
    case 'day': return ctx.day >= condition.min
    case 'money': return ctx.money >= condition.min
    case 'rep': return ctx.reputation >= condition.min
    case 'sale': return ctx.soldCategories.includes(condition.category)
  }
}

/** Checks the next chapter without advancing its persisted state. */
export function nextChainLetter(chain: MailChain, progress: MailChainProgress, ctx: MailChainContext): MailChainLetter | undefined {
  const chapter = chain.chapters[progress.sent]
  if (!chapter || ctx.day <= (progress.lastSentDay ?? 0) || !meets(chapter.condition, ctx)) return
  const chainStep = progress.sent + 1
  return {
    ...chapter, id: `${chain.id}-${chainStep}`, chainId: chain.id, chainStep, from: chain.from,
    ...(chainStep === chain.chapters.length ? { reward: { ...chain.reward } } : {}),
  }
}
