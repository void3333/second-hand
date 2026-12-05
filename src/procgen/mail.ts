import type { Category, PremisesId, Rarity } from '../sim/types'
import { createGrammar } from './grammar'
import { seededRandom } from './random'

export interface MailContext {
  day: number
  money: number
  reputation: number
  heat: number
  premises: PremisesId
  rentDueInDays: number
  lastSales: readonly string[]
}
export type MailKind = 'personal' | 'collection' | 'bill' | 'order-payment' | 'ad' | 'uncle-note' | 'parcel' | 'mystery'

export interface Mail {
  id: string
  kind: MailKind
  from: string
  subject: string
  body: string
  money?: number
  itemHint?: { category: Category; rarity: Rarity; strange?: boolean }
  chainId?: string
  chainStep?: number
}

const themes = {
  personal: {
    from: ['Dona Telma', 'Eli da Padaria', 'Rui da Papelaria', 'Nina do Bazar'],
    subject: ['Alô da vizinhança', 'Passei na porta', 'No próximo domingo'],
    body: ['Guardei a sua correspondência da chuva.', 'Se encontrar um pano na porta, fui eu que deixei.',
      'A rua vai ficar enfeitada domingo. Pode aparecer depois do café.', 'Deixei o seu pacote com quem abre mais cedo.'],
  },
  collection: {
    from: ['Administração da Viela', 'Caixa da Associação', 'Papelaria do Largo'],
    subject: ['Lembrete de cobrança', 'Segunda via', 'Conta em aberto'],
    body: ['Deixei o valor no canhoto. Dá para acertar em horário comercial.', 'A última via saiu sem cópia. Esta tem o valor certo.',
      'Separe o troco em um envelope e passe no balcão.'],
  },
  bill: {
    from: ['Administração do Imóvel', 'Caixa de Manutenção', 'Escritório da Travessa'],
    subject: ['Boleto do imóvel', 'Ficha de vencimento', 'Vencimento da semana'],
    body: ['Guarde o recibo até a próxima visita.', 'O vencimento também está anotado no balcão.',
      'O escritório abre de manhã para quem quiser acertar o papel.'],
  },
  'order-payment': {
    from: ['Cida do Armarinho', 'Lauro do Terminal', 'Dora do Clube'],
    subject: ['Acerto da encomenda', 'Pagamento combinado', 'Troco do último pedido'],
    body: ['Passei antes de abrir. O acerto vai no envelope.', 'O material chegou a tempo. Vai junto o que faltava.',
      'Foi bom deixar reservado. Separei o pagamento ontem.'],
  },
  ad: {
    from: ['Feira do Pátio', 'Reparo da Travessa', 'Bazar do Coreto', 'Oficina da Rampa'],
    subject: ['Tem mesa livre', 'Oferta do balcão', 'Folheto da semana', 'Recorte do mural'],
    body: ['A feira abre cedo e empresta caixa para trazer o lote.', 'Traga o aparelho sem pilhas para a avaliação.',
      'Tem caixa vazia para quem comprar duas peças.', 'O pessoal do balcão troca manual por manual.'],
  },
  'uncle-note': {
    from: ['Tio Zé'],
    subject: ['Antes de abrir', 'Olho no balcão', 'De passagem', 'Dica de quem errou antes'],
    body: ['Preço bom é preço que dá para repetir amanhã.', 'Aprendi a contar o troco duas vezes. Aprendi na primeira que faltou.',
      'Se perguntarem muito do vizinho, deixa o café esfriar.', 'Se o rádio falhar, desliga da tomada antes de bancar o técnico.'],
  },
  parcel: {
    from: ['Remessas do Pátio', 'Expedição da Rodoviária', 'Malote da Estação'],
    subject: ['Caixa sem frágil', 'Pacote do guichê', 'Volume identificado'],
    body: ['A caixa fez barulho na viagem. O papel de embrulho está firme.', 'Guarde o barbante. Vai que precisa fechar de novo.',
      'Sobrou uma ficha de bagagem no fundo.', 'Leve para a bancada antes de pôr preço.'],
  },
} as const

const chapters = [
  ['O mapa da rua', 'Se a planta da rua estiver certa, tem uma passagem por trás do armazém. Olhe o tijolo com o número três.'],
  ['O tijolo marcado', 'O tijolo saiu na mão. Tinha um papel com o horário do último ônibus e uma chave chata.'],
  ['A chave da porta baixa', 'A chave serviu numa porta que parecia armário. As prateleiras lá dentro estão cheias de caixas vazias.'],
  ['O inventário antigo', 'Achei a lista no fundo. As caixas foram todas para uma loja antes de fechar. O endereço da loja é o seu.'],
] as const

const parcelCategories: readonly Category[] = ['audio', 'video', 'games', 'phones', 'office', 'photo', 'home', 'music', 'computing', 'tools', 'car', 'toys']

// Compõe até quatro correspondências com sugestões de cobrança, pagamento ou item.
// A carta em série segue o dia da partida, mesmo quando a semente diária muda.
export function morningMail(seed: number, ctx: MailContext): Mail[] {
  const random = seededRandom(seed ^ Math.imul(ctx.day, 0x9e3779b1))
  const phase = (ctx.day - 1) % 28
  const chapter = chapters[phase - 8]
  const issue = Math.floor((ctx.day - 1) / 28)
  const kinds: Exclude<MailKind, 'mystery'>[] = ['personal', 'ad', 'uncle-note', 'parcel']
  if (ctx.heat > 0 || ctx.money < 100) kinds.push('collection')
  if (ctx.rentDueInDays <= 7) kinds.push('bill')
  if (ctx.lastSales.length > 0) kinds.push('order-payment')
  const count = Math.floor(random() * 5)
  const mail: Mail[] = chapter ? [{
    id: `morning-${ctx.day}-mystery`, kind: 'mystery', from: 'A. do Armazém',
    subject: chapter[0], body: chapter[1], chainId: `warehouse-${issue}`, chainStep: phase - 7,
  }] : []

  while (mail.length < Math.max(count, chapter ? 1 : 0)) {
    const [kind] = kinds.splice(Math.floor(random() * kinds.length), 1)
    const grammar = createGrammar(themes[kind], Math.floor(random() * 0x100000000))
    const letter: Mail = {
      id: `morning-${ctx.day}-${kind}`,
      kind,
      from: grammar.expand('#from#'),
      subject: grammar.expand('#subject#'),
      body: grammar.expand('#body#'),
    }
    if (kind === 'collection') letter.money = -(10 + Math.floor(random() * 21))
    if (kind === 'bill') letter.money = { garage: -35, shop: -95, gallery: -180 }[ctx.premises]
    if (kind === 'order-payment') letter.money = 20 + Math.floor(random() * 51)
    if (kind === 'parcel') {
      const roll = random()
      const rarity: Rarity = roll < (ctx.reputation >= 20 ? 0.07 : 0.03) ? 'epic' : 'common'
      letter.itemHint = {
        category: parcelCategories[Math.floor(random() * parcelCategories.length)],
        rarity,
        ...(roll >= 0.07 && roll < 0.19 ? { strange: true } : {}),
      }
    }
    mail.push(letter)
  }
  return mail
}
