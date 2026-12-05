import type { PremisesId } from '../sim/types'
import type { Weather } from '../sim/weather'
import { seededRandom } from './random'

export type TensionKind = 'fiscal' | 'ladrao' | 'mudanca' | 'blecaute' | 'goteira' | 'rival'
export type TensionTask = 'esconder' | 'clicar' | 'escolher' | 'mover'

export interface TensionContext {
  readonly day: number
  readonly heat?: number
  readonly premises?: PremisesId
  readonly weather?: Weather
}

export interface TensionEvent {
  readonly kind: TensionKind
  readonly title: string
  readonly intro: string
  readonly seconds: number
  readonly task: TensionTask
  readonly success: string
  readonly fail: string
  readonly clues: readonly string[]
}

type Situation = Omit<TensionEvent, 'kind' | 'intro' | 'success' | 'fail'> &
  Readonly<Record<'intro' | 'success' | 'fail', readonly string[]>>

const situations: Readonly<Record<TensionKind, Situation>> = {
  fiscal: {
    title: 'Fiscal na esquina', seconds: 16, task: 'esconder',
    intro: [
      'O fiscal entrou na rua com a prancheta embaixo do braço.',
      'Uma pasta oficial apareceu na janela do mercado. A próxima porta é a sua.',
      'O vizinho viu o fiscal dobrar a esquina e bateu de leve no vidro.',
      'O passo da prancheta parou no comércio ao lado.',
      'O fiscal conferiu a numeração das portas. Já está na sua calçada.',
    ],
    success: [
      'A vistoria terminou no balcão.',
      'A prancheta fechou com um estalo.',
      'A visita acabou com um aceno.',
      'O fiscal virou a folha e seguiu pela rua.',
      'A porta fechou atrás dele. Passou.',
    ],
    fail: [
      'O fiscal chegou antes de a arrumação acabar.',
      'A visita começou com o balcão ainda pela metade.',
      'Quando a prancheta abriu, o tempo já tinha passado.',
      'A porta abriu antes de você terminar.',
      'O fiscal esperou no balcão. A visita começou mesmo assim.',
    ],
    clues: [
      'A prancheta já está na rua.',
      'Use as opções de proteção que o jogo mostrar.',
      'A próxima parada é perto daqui.',
    ],
  },
  ladrao: {
    title: 'Alvoroço na vitrine', seconds: 10, task: 'clicar',
    intro: [
      'Uma mão puxou a caixa mais perto da porta e a campainha nem tocou.',
      'O vidro mexeu. A pessoa de casaco já está voltando para a calçada.',
      'A cadeira da porta arrastou. Alguém pegou um aparelho sem passar no caixa.',
      'O embrulho sumiu de cima do balcão enquanto a porta ainda estava aberta.',
      'Um vulto saiu depressa. O papel da vitrine ficou balançando.',
    ],
    success: [
      'O aviso tocou e a caixa ficou no lugar.',
      'A pessoa soltou o embrulho antes de sair.',
      'O movimento chamou a atenção da rua. O aparelho ficou.',
      'A campainha avisou a loja inteira.',
      'A caixa voltou para o balcão com o susto.',
    ],
    fail: [
      'Quando o aviso tocou, a porta já estava vazia.',
      'Ficou a marca da caixa no vidro.',
      'A rua levou o barulho e o embrulho junto.',
      'O balcão ficou sem o aparelho.',
      'A campainha tocou tarde.',
    ],
    clues: [
      'Acione o aviso da loja.',
      'Fique no balcão.',
      'O tempo corre enquanto a porta está aberta.',
    ],
  },
  mudanca: {
    title: 'Caixas na calçada', seconds: 20, task: 'escolher',
    intro: [
      'O vizinho está de mudança. Disse que uma caixa pode ficar, mas a perua já ligou.',
      'A família da esquina separou caixas para doar antes que o caminhão saia.',
      'Tem volume de sobra na calçada. A pessoa da mudança pediu para escolher logo.',
      'O motorista amarrou a primeira corda. Sobrou tempo para olhar as caixas da frente.',
      'A vizinha abriu as caixas pela última vez antes de descer com a chave.',
    ],
    success: [
      'A caixa ficou no balcão, junto com um agradecimento.',
      'O motorista ajudou a pôr a escolha na loja.',
      'Deu tempo de separar um volume antes de a perua sair.',
      'A mudança seguiu. O lote escolhido ficou.',
      'A última caixa entregou mais conversa do que poeira.',
    ],
    fail: [
      'A perua levou as caixas que ainda estavam na calçada.',
      'O barbante fechou antes de você escolher.',
      'O caminhão saiu com o que ninguém separou.',
      'Já estavam amarrando a última caixa.',
      'A chave foi entregue. As caixas seguiram viagem.',
    ],
    clues: [
      'Dá para separar uma caixa.',
      'O veículo está de saída.',
      'Leia as pistas das opções da mudança.',
    ],
  },
  blecaute: {
    title: 'O quarteirão piscou', seconds: 13, task: 'clicar',
    intro: [
      'O rádio calou e o relógio reiniciou. A energia ainda falha.',
      'As lâmpadas baixaram de uma vez. O balcão ficou com luz de rua.',
      'O ventilador parou no meio da volta. Um relé estalou.',
      'O poste deu um estalo e os mostradores apagaram.',
      'A luz voltou por um segundo e sumiu de novo.',
    ],
    success: [
      'Os aparelhos ficaram desligados enquanto a rede oscilava.',
      'O visor apagou antes da próxima falha.',
      'A bancada ficou protegida a tempo.',
      'O silêncio parou no interruptor.',
      'A energia voltou e encontrou a bancada desligada.',
    ],
    fail: [
      'A oscilação voltou com a bancada ainda ligada.',
      'A luz demorou mais do que o aviso.',
      'O relógio zerou outra vez.',
      'O poste voltou a estalar antes da ação.',
      'O quarteirão ficou apagado até depois do fechamento.',
    ],
    clues: [
      'Use o controle de energia mostrado pelo jogo.',
      'O relógio não parou de contar.',
      'O rádio já ficou em silêncio.',
    ],
  },
  goteira: {
    title: 'Água na prateleira', seconds: 17, task: 'mover',
    intro: [
      'A primeira gota acertou o papel de embrulho no canto da prateleira.',
      'A mancha no teto abriu bem acima da fileira de usados.',
      'Começou a pingar onde o fio da luminária faz sombra.',
      'Um barulho de gota ficou mais perto da vitrine.',
      'A bacia do vizinho já encheu. A água agora procurou seu lado da parede.',
    ],
    success: [
      'Os aparelhos ficaram no seco. Sobrou só o pano.',
      'A gota caiu no lugar vazio.',
      'A fileira saiu de baixo da mancha a tempo.',
      'A água encontrou madeira sem caixa.',
      'O estoque mudou de canto antes do próximo pingo.',
    ],
    fail: [
      'O papel molhou antes de a fileira sair.',
      'A água alcançou o canto da prateleira.',
      'Uma gota ficou em cima da etiqueta.',
      'A fileira demorou. O pano chegou depois.',
      'A mancha avançou enquanto o lugar ainda estava ocupado.',
    ],
    clues: [
      'Escolha um local seco que o jogo indicar.',
      'A água já chegou ao embrulho.',
      'A prateleira tem outro canto.',
    ],
  },
  rival: {
    title: 'A outra esquina', seconds: 18, task: 'escolher',
    intro: [
      'O rival pôs uma oferta na calçada. Seu freguês ainda está com um pé na loja.',
      'Chegou um panfleto da outra esquina bem quando o cliente pediu preço.',
      'Um comerciante da rua chamou a fila para ver uma oferta.',
      'O freguês trouxe um papel com o preço do rival e perguntou se você faz melhor.',
      'A outra loja pendurou uma faixa. A pessoa no balcão quer decidir agora.',
    ],
    success: [
      'O freguês ouviu a proposta e ficou no balcão.',
      'A conversa segurou a fila.',
      'A oferta valeu por um café e um aperto de mão.',
      'O panfleto dobrou. O negócio ficou aqui.',
      'O cliente decidiu antes que a calçada esvaziasse.',
    ],
    fail: [
      'O freguês foi conferir a outra oferta.',
      'Sobrou um panfleto no balcão.',
      'A fila seguiu a faixa da outra esquina.',
      'O preço ficou sem resposta até a porta fechar.',
      'A conversa continuou do outro lado da rua.',
    ],
    clues: [
      'Escolha como responder à oferta.',
      'O outro preço já está à vista.',
      'A conversa ainda está no balcão.',
    ],
  },
}

// Escolhe um incidente, seu briefing e os dois desfechos da ação cronometrada.
// O jogo decide quando iniciar a contagem e quais consequências aplicar.
export function tensionEvent(seed: number, { day, heat = 0, premises, weather }: TensionContext): TensionEvent {
  const random = seededRandom(seed ^ Math.imul(day, 0x9e3779b1))
  const options: TensionKind[] = ['fiscal', 'ladrao', 'mudanca', 'blecaute', 'rival']
  if (weather !== 'clear') options.push('goteira')
  if (weather === 'rain') options.push('goteira', 'blecaute')
  if (heat >= 10) options.push('fiscal', 'fiscal')
  if (premises === 'shop' || premises === 'gallery') options.push('rival')
  const kind = options[Math.floor(random() * options.length)]
  const situation = situations[kind]
  const pick = (pool: readonly string[]) => pool[Math.floor(random() * pool.length)]
  return {
    kind, title: situation.title, seconds: situation.seconds, task: situation.task,
    intro: pick(situation.intro), success: pick(situation.success), fail: pick(situation.fail),
    clues: [...situation.clues],
  }
}
