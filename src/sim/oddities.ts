import { nextRandom } from './rng'
import type { Category, Rarity } from './types'

/**
 * Oddities: funny, bizarre little happenings in the middle of the day. Procedural: a
 * template + random slots (animals, food, neighbours, the items on YOUR shelf) make each one
 * fresh. Every choice rolls one of its outcomes; some come with a countdown, and when it
 * runs out the last choice ("do nothing") happens on its own.
 */

export interface OddOutcome {
  readonly chance: number
  readonly text: string
  readonly money?: number
  readonly rep?: number
  readonly heat?: number
  /** A free item lands on the shelf. */
  readonly item?: { readonly category?: Category; readonly rarity: Rarity }
  /** A unit on the shelf is lost (eaten, cursed, soaked…). */
  readonly loseItem?: boolean
}

export interface OddChoice {
  readonly label: string
  readonly outcomes: readonly OddOutcome[]
}

export interface Oddity {
  readonly id: string
  readonly title: string
  readonly text: string
  readonly icon: string
  /** Real seconds to decide; when it runs out the last choice happens. */
  readonly seconds?: number
  readonly choices: readonly OddChoice[]
}

export interface OddContext {
  readonly day: number
  /** Names of the units on the shelf (to put the player's own items in the story). */
  readonly shelf: readonly string[]
  readonly money: number
}

const ANIMALS = ['Uma galinha d’angola', 'O gato do vizinho', 'Um papagaio que fala palavrão', 'Um cachorro caramelo', 'Um bode', 'Um pato de feira', 'Uma tartaruga com adesivo de time']
const FOODS = ['um bolo de fubá', 'uma travessa de coxinha', 'três pamonhas', 'uma marmita de feijoada', 'um pudim que treme sozinho', 'um pote de doce de leite']
const NAMES = ['Dona Cida', 'Seu Valdir', 'Dona Neide', 'Seu Orlando', 'a Rosângela da banca', 'o Juninho da oficina', 'Dona Zuleica', 'o Toninho do bar']
const THINGS = ['uma dentadura', 'um pneu de bicicleta', 'um santinho de candidato', 'uma fita de axé', 'um controle de portão', 'meio sanduíche', 'um carnê do Baú']
const COUNTRIES = ['Bolúvia do Norte', 'Ilhas Parafuso', 'República de Xerém', 'Principado de Taubatinha']

type Pick = <T>(list: readonly T[]) => T

interface Template {
  readonly id: string
  readonly icon: string
  readonly seconds?: number
  build: (pick: Pick, item: string, n: number) => Omit<Oddity, 'id' | 'icon' | 'seconds'>
}

const TEMPLATES: readonly Template[] = [
  {
    id: 'bicho',
    icon: '🐔',
    seconds: 12,
    build: (pick, item) => {
      const a = pick(ANIMALS)
      return {
        title: 'Visita inesperada',
        text: `${a} entrou na loja e se acomodou em cima de ${item}. Parece muito à vontade.`,
        choices: [
          { label: 'Espantar com a vassoura', outcomes: [{ chance: 0.6, text: 'Saiu correndo. A rua inteira riu; dois curiosos entraram para ver.', rep: 2 }, { chance: 0.4, text: 'Na fuga, derrubou tudo. O item não resistiu.', loseItem: true }] },
          { label: 'Oferecer um petisco e negociar', outcomes: [{ chance: 0.7, text: 'Saiu satisfeito. Virou atração: as crianças agora param na vitrine.', rep: 3 }, { chance: 0.3, text: 'Comeu o petisco e ficou. Mais meia hora de bagunça.' }] },
          { label: 'Deixar quieto', outcomes: [{ chance: 0.5, text: 'Dormiu ali mesmo. Um cliente achou fofo e comprou um adesivo de recordação.', money: 5 }, { chance: 0.5, text: 'Saiu levando um pedaço do item no bico. Ficou sem conserto.', loseItem: true }] },
        ],
      }
    },
  },
  {
    id: 'controles',
    icon: '📺',
    build: (_pick, _item, n) => {
      const qty = 20 + (n % 40)
      const price = 30 + (n % 5) * 10
      return {
        title: 'O homem dos controles',
        text: `Um homem de capa entra com ${qty} controles remotos numa sacola e jura que um deles liga qualquer TV do bairro. Quer R$ ${price} no lote.`,
        choices: [
          { label: `Pagar R$ ${price}`, outcomes: [{ chance: 0.35, text: 'Um deles era de uma TV importada que ninguém mais fabrica. Achado!', money: -price, item: { category: 'video', rarity: 'rare' } }, { chance: 0.65, text: 'Nenhum liga nada. Mas a sacola é ótima.', money: -price }] },
          { label: 'Pechinchar até a metade', outcomes: [{ chance: 0.5, text: 'Ele aceita, resmungando. Um controle funciona: liga o ventilador do vizinho.', money: -Math.round(price / 2), item: { category: 'home', rarity: 'common' } }, { chance: 0.5, text: 'Ofendido, ele aperta todos os botões ao mesmo tempo e sai. O rádio da loja muda de estação sozinho.' }] },
          { label: 'Mandar embora', outcomes: [{ chance: 1, text: 'Ele sai jurando que você vai se arrepender. Provavelmente não.' }] },
        ],
      }
    },
  },
  {
    id: 'troca',
    icon: '🍰',
    build: (pick, item) => {
      const who = pick(NAMES)
      const food = pick(FOODS)
      return {
        title: 'Escambo de bairro',
        text: `${who} quer trocar ${food} por ${item}. "Feito hoje cedo, ainda quentinho."`,
        choices: [
          { label: 'Aceitar a troca', outcomes: [{ chance: 1, text: 'Delicioso. A notícia corre: "o moço da loja é gente boa".', rep: 4, loseItem: true }] },
          { label: 'Propor metade da comida e um desconto', outcomes: [{ chance: 0.6, text: 'Fechado! Ela paga uma parte em dinheiro e ainda deixa um pedaço.', money: 20, rep: 1, loseItem: true }, { chance: 0.4, text: '"Metade?!" Ela vai embora ofendida, levando tudo.', rep: -2 }] },
          { label: 'Recusar com educação', outcomes: [{ chance: 1, text: 'Ela entende. Mas vai contar para a rua inteira que você recusou.', rep: -1 }] },
        ],
      }
    },
  },
  {
    id: 'radio',
    icon: '📻',
    build: () => ({
      title: 'A estação que não existe',
      text: 'O rádio da loja sintonizou sozinho uma estação que não está no dial. O locutor fala devagar… e diz o seu nome.',
      choices: [
        { label: 'Anotar tudo o que ele diz', outcomes: [{ chance: 0.5, text: 'Ele dita um endereço. Lá você encontra uma caixa com algo dentro.', item: { rarity: 'uncommon' } }, { chance: 0.5, text: 'Só receitas de bolo. Mas são ótimas receitas.' }] },
        { label: 'Aumentar o volume para a rua ouvir', outcomes: [{ chance: 0.6, text: 'Junta gente na porta. Ninguém entende nada, mas todo mundo entra.', rep: 3 }, { chance: 0.4, text: 'Alguém chama a polícia por causa do barulho estranho.', heat: 8 }] },
        { label: 'Tirar da tomada', outcomes: [{ chance: 0.8, text: 'Silêncio. Você decide não pensar mais nisso.' }, { chance: 0.2, text: 'Ele continua tocando, desligado. Depois de um minuto, para.' }] },
      ],
    }),
  },
  {
    id: 'blecaute',
    icon: '🕯',
    seconds: 10,
    build: () => ({
      title: 'Faltou luz!',
      text: 'O quarteirão inteiro apagou. A vitrine ficou no escuro e tem cliente na porta.',
      choices: [
        { label: 'Acender velas e seguir vendendo', outcomes: [{ chance: 0.7, text: 'Clima de loja antiga. Os clientes adoram.', rep: 2, money: 25 }, { chance: 0.3, text: 'Uma vela cai em cima de uma caixa de papelão. Susto e prejuízo.', money: -20 }] },
        { label: 'Vender no escuro, sem olhar muito', outcomes: [{ chance: 0.5, text: 'Vendeu rápido e bem.', money: 40 }, { chance: 0.5, text: 'No escuro, alguém saiu com um item sem pagar.', loseItem: true }] },
        { label: 'Baixar a porta e esperar', outcomes: [{ chance: 1, text: 'A luz volta em meia hora. Nada de mais, nada de menos.' }] },
      ],
    }),
  },
  {
    id: 'vidente',
    icon: '🔮',
    build: (_pick, item) => ({
      title: 'A vidente da porta',
      text: `Uma vidente de turbante para na porta, aponta para ${item} e diz: "Esse aí carrega uma energia pesada."`,
      choices: [
        { label: 'Pagar R$ 10 para ela benzer', outcomes: [{ chance: 0.8, text: 'Ela benze, cobra e sorri. Você se sente estranhamente mais leve.', money: -10, rep: 1 }, { chance: 0.2, text: 'Ela benze tanto que quebra. "Era o destino."', money: -10, loseItem: true }] },
        { label: 'Rir e ignorar', outcomes: [{ chance: 0.7, text: 'Ela vai embora resmungando. Nada acontece. Por enquanto.' }, { chance: 0.3, text: 'Na manhã seguinte o item sumiu da prateleira. Ninguém sabe como.', loseItem: true }] },
        { label: 'Contratar ela para ler a mão dos clientes', outcomes: [{ chance: 0.6, text: 'Fila na porta! Metade compra alguma coisa.', money: 35, rep: 2 }, { chance: 0.4, text: 'Ela prevê falência para um cliente. Ele sai chorando.', rep: -3 }] },
      ],
    }),
  },
  {
    id: 'carrodesom',
    icon: '📢',
    seconds: 12,
    build: () => ({
      title: 'Carro de som na porta',
      text: 'Um carro de som de candidato estaciona bem na frente, tocando o mesmo jingle sem parar. Os clientes não ouvem você.',
      choices: [
        { label: 'Pagar R$ 15 para ele ir embora', outcomes: [{ chance: 0.8, text: 'Ele aceita e ainda deixa um santinho.', money: -15 }, { chance: 0.2, text: 'Ele aceita, dá a volta no quarteirão e volta.', money: -15, rep: -1 }] },
        { label: 'Pegar o microfone e anunciar a loja', outcomes: [{ chance: 0.6, text: 'Melhor propaganda do ano. A rua inteira sabe o seu nome.', rep: 4 }, { chance: 0.4, text: 'O candidato não gostou nada. Um fiscal aparece "por acaso".', heat: 10 }] },
        { label: 'Aguentar', outcomes: [{ chance: 1, text: 'Vinte minutos de jingle. Dois clientes desistem.', rep: -2 }] },
      ],
    }),
  },
  {
    id: 'turista',
    icon: '🎩',
    build: (pick, item) => ({
      title: 'O turista do chapéu enorme',
      text: `Um turista de chapéu gigante quer comprar ${item}, mas só tem moedas da ${pick(COUNTRIES)}.`,
      choices: [
        { label: 'Aceitar as moedas', outcomes: [{ chance: 0.3, text: 'Um colecionador de moedas paga uma fortuna por elas!', money: 120, loseItem: true }, { chance: 0.7, text: 'As moedas são de chocolate. Pelo menos são boas.', loseItem: true }] },
        { label: 'Trocar por uma foto com o chapéu', outcomes: [{ chance: 1, text: 'A foto vai para a parede. Os clientes perguntam dela o dia todo.', rep: 2 }] },
        { label: 'Explicar que só aceita real', outcomes: [{ chance: 1, text: 'Ele não entende, agradece e vai embora feliz.' }] },
      ],
    }),
  },
  {
    id: 'goteira',
    icon: '💧',
    seconds: 9,
    build: (_pick, item) => ({
      title: 'Goteira!',
      text: `Começou a pingar do teto, bem em cima de ${item}. Cada pingo faz "plic".`,
      choices: [
        { label: 'Correr e tirar de lá', outcomes: [{ chance: 0.85, text: 'Salvo por um triz.' }, { chance: 0.15, text: 'Escorregou na poça. Você está bem; o item, nem tanto.', loseItem: true }] },
        { label: 'Pôr um balde (R$ 5)', outcomes: [{ chance: 1, text: 'O balde resolve. O "plic" vira "ploc".', money: -5 }] },
        { label: 'Deixar para depois', outcomes: [{ chance: 0.6, text: 'Encharcou. Não tem secador que salve.', loseItem: true }, { chance: 0.4, text: 'Parou de chover. Sorte.' }] },
      ],
    }),
  },
  {
    id: 'caramelo',
    icon: '🐕',
    build: (pick) => ({
      title: 'Presente do caramelo',
      text: `Um cachorro caramelo entra, larga ${pick(THINGS)} aos seus pés e fica abanando o rabo.`,
      choices: [
        { label: 'Adotar como mascote da loja', outcomes: [{ chance: 0.7, text: 'Ele fica na porta e recebe todo mundo. Os clientes amam.', rep: 4 }, { chance: 0.3, text: 'Ele roe a caixa de um aparelho. Valeu a pena mesmo assim.', rep: 2, loseItem: true }] },
        { label: 'Seguir ele para ver de onde trouxe', outcomes: [{ chance: 0.5, text: 'Ele te leva a uma caçamba cheia de coisas boas.', item: { rarity: 'uncommon' } }, { chance: 0.5, text: 'Ele te leva até a padaria. Você compra pão.', money: -3 }] },
        { label: 'Dar água e devolver para a rua', outcomes: [{ chance: 1, text: 'Ele bebe, agradece com o olhar e vai cuidar da vida.', rep: 1 }] },
      ],
    }),
  },
  {
    id: 'cheque',
    icon: '🧾',
    build: (pick, item) => ({
      title: 'O cheque do bug do milênio',
      text: `${pick(NAMES)} quer levar ${item} com um cheque pré-datado para 2000. "Com o bug do milênio, os bancos vão zerar tudo mesmo."`,
      choices: [
        { label: 'Aceitar o cheque', outcomes: [{ chance: 0.4, text: 'O cheque compensa em janeiro. Até com juros de simpatia.', money: 60, loseItem: true }, { chance: 0.6, text: 'O cheque volta. Sem fundo, sem bug, sem item.', loseItem: true, rep: -1 }] },
        { label: 'Só à vista', outcomes: [{ chance: 1, text: 'Ela suspira, conta as moedas e não chega lá. Fica para a próxima.' }] },
      ],
    }),
  },
  {
    id: 'sosia',
    icon: '🥸',
    build: () => ({
      title: 'O sósia',
      text: 'Entra um homem idêntico ao Tio Zé, de bigode e tudo. Olha cada prateleira, não compra nada e sai rindo baixinho.',
      choices: [
        { label: 'Segui-lo discretamente', outcomes: [{ chance: 0.5, text: 'Ele entra num bazar escondido. Você sai de lá com um achado.', item: { rarity: 'rare' } }, { chance: 0.5, text: 'Ele te vê, acena e some numa esquina. Arrepio.' }] },
        { label: 'Ligar para o Tio Zé', outcomes: [{ chance: 1, text: '"Sósia? Ah, deve ser o meu primo Zezé. Não empresta nada pra ele."', rep: 1 }] },
        { label: 'Fingir que não viu', outcomes: [{ chance: 1, text: 'Algumas coisas é melhor não saber.' }] },
      ],
    }),
  },
]

export const ODDITY_KINDS = TEMPLATES.length

/** Minutes of the day when today's oddities happen (0, 1 or 2 of them, 09:00-18:00). */
export function oddityPlan(seed: number, day: number): readonly number[] {
  if (day < 2) return []
  let rng = (seed ^ Math.imul(day, 2654435761)) >>> 0 || 1
  const roll = () => {
    const [v, next] = nextRandom(rng)
    rng = next
    return v
  }
  const n = roll() < 0.25 ? 0 : roll() < 0.65 ? 1 : 2
  const times = Array.from({ length: n }, () => 9 * 60 + Math.floor(roll() * 9 * 60))
  return times.sort((a, b) => a - b)
}

/** Builds today's oddity number `n` for this shop. */
export function makeOddity(seed: number, ctx: OddContext): Oddity {
  let rng = (seed >>> 0) || 1
  const roll = () => {
    const [v, next] = nextRandom(rng)
    rng = next
    return v
  }
  const pick: Pick = (list) => list[Math.floor(roll() * list.length)]!
  const t = TEMPLATES[Math.floor(roll() * TEMPLATES.length)]!
  const item = ctx.shelf.length > 0 ? `o seu ${pick(ctx.shelf)}` : 'o balcão'
  const body = t.build(pick, item, Math.floor(roll() * 1000))
  return { id: `${t.id}-${seed}`, icon: t.icon, ...(t.seconds ? { seconds: t.seconds } : {}), ...body }
}

/** The outcome of a choice for a roll in [0, 1). */
export function resolveOddity(choice: OddChoice, roll: number): OddOutcome {
  let acc = 0
  const total = choice.outcomes.reduce((s, o) => s + o.chance, 0) || 1
  for (const o of choice.outcomes) {
    acc += o.chance / total
    if (roll < acc) return o
  }
  return choice.outcomes[choice.outcomes.length - 1]!
}
