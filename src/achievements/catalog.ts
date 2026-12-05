import type { Rarity } from '../sim/types'
import type { AchEvent, AchInput, AchMeta, AchProgress, AchSnapshot } from './types'

export const ACHIEVEMENT_CATEGORIES = {
  balcao: 'Balcão',
  barganha: 'Barganha',
  vitrine: 'Vitrine',
  oficina: 'Oficina',
  garimpo: 'Garimpo',
  colecao: 'Coleção',
  calendario: 'Calendário',
  carreira: 'Carreira',
  vizinhanca: 'Vizinhança',
  lendas: 'Lendas',
} as const

export type AchCategory = keyof typeof ACHIEVEMENT_CATEGORIES
export type AchTier = 'pequena' | 'media' | 'grande' | 'secreta'

export interface Achievement {
  readonly id: string
  readonly name: string
  readonly description: string
  /** Relative to the game's base URL. */
  readonly icon: string
  readonly category: AchCategory
  readonly tier: AchTier
  readonly hidden?: boolean
  readonly vignette: string
}

type Counters = AchProgress['counters']
type Condition = (input: AchInput, counters: Counters) => boolean
type EventOf<T extends AchEvent['type']> = Extract<AchEvent, { type: T }>

interface AchRule {
  readonly achievement: Achievement
  readonly condition: Condition
}

function on<T extends AchEvent['type']>(
  type: T,
  match: (event: EventOf<T>, counters: Counters, snapshot: AchSnapshot, meta: AchMeta) => boolean = () => true,
): Condition {
  return (input, counters) => input.event.type === type &&
    match(input.event as EventOf<T>, counters, input.snapshot, input.meta)
}

function stat(key: keyof AchSnapshot['stats'], min: number): Condition {
  return ({ snapshot }) => snapshot.stats[key] >= min
}

function count(key: string, min: number): Condition {
  return (_input, counters) => (counters[key] ?? 0) >= min
}

function snap(match: (snapshot: AchSnapshot) => boolean): Condition {
  return ({ snapshot }) => match(snapshot)
}

function meta(match: (meta: AchMeta) => boolean): Condition {
  return ({ meta }) => match(meta)
}

const rarities: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

function isRare(rarity: Rarity | undefined): boolean {
  return rarity === 'rare' || rarity === 'epic' || rarity === 'legendary'
}

function badge(
  category: AchCategory,
  slug: string,
  tier: AchTier,
  name: string,
  description: string,
  vignette: string,
  condition: Condition,
): AchRule {
  const id = `${category}-${slug}`
  const icon = `assets/achievements/${id}.png`
  return { achievement: { id, name, description, icon, category, tier, ...(tier === 'secreta' ? { hidden: true } : {}), vignette }, condition }
}

export const achievementRules: readonly AchRule[] = [
  // Balcão
  badge('balcao', 'primeira-via', 'pequena',
    'Primeira via', 'Faça uma compra de valor positivo.',
    'O recibo guardou a data.', on('buy', e => e.price > 0)),
  badge('balcao', 'campainha', 'pequena',
    'A campainha tocou', 'Faça uma venda.',
    'O balcão ganhou freguês.', on('sale')),
  badge('balcao', 'gaveta-verde', 'pequena',
    'Gaveta no verde', 'Lucre R$ 50 numa venda.',
    'Dá para contar sem tirar da gaveta.', on('sale', e => e.profit >= 50)),
  badge('balcao', 'venda-do-mes', 'media',
    'A venda do mês', 'Faça uma venda de R$ 500 ou mais.',
    'O preço mal coube no papel.', on('sale', e => e.price >= 500)),
  badge('balcao', 'dobra-papel', 'media',
    'Dobra de papel', 'Venda pelo dobro do preço pago, tendo pago pelo menos R$ 20.',
    'Dobrou o papel e a conta.', on('sale', e => (e.paid ?? 0) >= 20 && e.price >= 2 * (e.paid ?? 0))),
  badge('balcao', 'canhoto-azul', 'pequena',
    'Canhoto azul', 'Faça 10 vendas numa partida.',
    'A segunda via já pede pasta.', stat('sold', 10)),
  badge('balcao', 'fim-da-bobina', 'media',
    'Fim da bobina', 'Faça 50 vendas numa partida.',
    'O papel acabou antes do movimento.', stat('sold', 50)),
  badge('balcao', 'cem-balcao', 'grande',
    'Cem no balcão', 'Faça 100 vendas somando todas as partidas.',
    'O caderno precisou de lombada nova.', meta(m => m.totalSold >= 100)),
  badge('balcao', 'separado', 'pequena',
    'Separado no balcão', 'Entregue uma encomenda.',
    'Dessa vez buscaram mesmo.', on('orderDelivered')),
  badge('balcao', 'guiche', 'media',
    'Guichê de retiradas', 'Entregue 5 encomendas numa partida.',
    'Já dá para separar por sobrenome.', stat('ordersDone', 5)),

  // Barganha
  badge('barganha', 'regua', 'pequena',
    'Régua aberta', 'Faça uma contraproposta.',
    'A primeira pedida ficou no ar.', on('haggle', e => e.outcome === 'counter')),
  badge('barganha', 'passo-atras', 'pequena',
    'Um passo atrás', 'Veja uma negociação terminar com a outra pessoa indo embora.',
    'Até o silêncio fez contraproposta.', on('haggle', e => e.outcome === 'walked')),
  badge('barganha', 'fala-troco', 'media',
    'Fala e troco', 'Faça 10 contrapropostas.',
    'O café esfriou no meio da conversa.', count('counteroffers', 10)),
  badge('barganha', 'tres-cifras', 'media',
    'Três cifras de margem', 'Lucre R$ 150 numa venda.',
    'A fila ouviu a gaveta fechar.', on('sale', e => e.profit >= 150)),
  badge('barganha', 'precinho', 'pequena',
    'Do fundo do bolso', 'Compre por até R$ 30, com pagamento acima de zero.',
    'Sobrou troco para a passagem.', on('buy', e => e.price > 0 && e.price <= 30)),
  badge('barganha', 'margem-carimbada', 'media',
    'Margem carimbada', 'Faça 15 vendas com lucro.',
    'O carimbo deixou de ficar parado.', count('profitableSales', 15)),
  badge('barganha', 'centavos', 'pequena',
    'Briga de centavos', 'Alcance o nível 3 em barganha.',
    'A pedida agora vem com conversa.', on('skillup', e => e.skill === 'haggle' && e.level >= 3)),
  badge('barganha', 'areguado', 'grande',
    'Areguado', 'Alcance o nível 6 em barganha.',
    'Já dá para medir a distância até o sim.', on('skillup', e => e.skill === 'haggle' && e.level >= 6)),
  badge('barganha', 'pe-de-meia', 'grande',
    'Pé de meia', 'Acumule R$ 5.000 de lucro entre partidas.',
    'O pote já pesa mais que a chave.', meta(m => m.totalProfit >= 5000)),
  badge('barganha', 'prejuizo', 'secreta',
    'Recibo virado', 'Venda por menos do que você pagou.',
    'O recibo ficou virado para baixo.', on('sale', e => (e.paid ?? 0) > 0 && e.profit < 0)),

  // Vitrine
  badge('vitrine', 'atras-do-vidro', 'pequena',
    'Atrás do vidro', 'Venda um item exposto na vitrine.',
    'Um bom pano fez diferença.', on('sale', e => e.window === true)),
  badge('vitrine', 'holofote', 'media',
    'Deu na vitrine', 'Faça 10 vendas de vitrine.',
    'Já param antes de tocar a campainha.', count('windowSales', 10)),
  badge('vitrine', 'reflexo-caro', 'grande',
    'Reflexo caro', 'Venda por R$ 400 ou mais um item da vitrine.',
    'O vidro ganhou lugar na contabilidade.', on('sale', e => e.window === true && e.price >= 400)),
  badge('vitrine', 'dupla', 'pequena',
    'Par de prateleira', 'Monte um combo de pelo menos 2 artigos.',
    'Um chama o outro.', on('combo', e => e.size >= 2)),
  badge('vitrine', 'trio', 'media',
    'Trio ligado', 'Monte um combo de pelo menos 3 artigos.',
    'Dava para vender com um único embrulho.', on('combo', e => e.size >= 3)),
  badge('vitrine', 'saiu-casado', 'pequena',
    'Saiu casado', 'Faça uma venda com bônus de combo.',
    'O conjunto pagou a conversa.', on('sale', e => (e.combo ?? 0) > 0)),
  badge('vitrine', 'companhia', 'media',
    'Em boa companhia', 'Faça 5 vendas com bônus de combo.',
    'Até os cabos começaram a combinar.', count('comboSales', 5)),
  badge('vitrine', 'madeira', 'pequena',
    'Madeira de mais', 'Compre Prateleiras extras.',
    'Tem lugar até para a caixa que sobrou.', on('upgradeBought', e => e.id === 'shelves')),
  badge('vitrine', 'ima-calcada', 'grande',
    'Ímã de calçada', 'Venda na vitrine um item raro ou melhor.',
    'Alguém faltou ao ônibus para olhar.', on('sale', e => e.window === true && isRare(e.rarity))),
  badge('vitrine', 'mini-loja', 'media',
    'Uma loja em miniatura', 'Tenha 5 categorias no estoque ao mesmo tempo.',
    'O balcão virou um pequeno catálogo.', snap(s => new Set(s.stock.map(i => i.category)).size >= 5)),

  // Oficina
  badge('oficina', 'lupa', 'pequena',
    'Lupa no balcão', 'Faça uma inspeção.',
    'A mesa virou laboratório.', stat('inspections', 1)),
  badge('oficina', 'numero', 'media',
    'Número por número', 'Faça 15 inspeções numa partida.',
    'Até etiqueta torta aprende a ficar reta.', stat('inspections', 15)),
  badge('oficina', 'chiado', 'pequena',
    'O primeiro chiado', 'Receba o aviso de problema numa inspeção.',
    'O aparelho respondeu do jeito dele.', on('inspect', e => e.bad)),
  badge('oficina', 'solda', 'pequena',
    'Voltou a ligar', 'Faça um reparo.',
    'A luz verde era pequena e bastou.', stat('repairs', 1)),
  badge('oficina', 'plantao', 'media',
    'Plantão da bancada', 'Faça 3 reparos numa partida.',
    'O ferro nem precisou esfriar.', stat('repairs', 3)),
  badge('oficina', 'maleta', 'grande',
    'Mão de oficina', 'Faça 12 reparos numa partida.',
    'A gaveta de peças começou a ficar vazia.', stat('repairs', 12)),
  badge('oficina', 'etiqueta', 'secreta',
    'Ranhura fora do lugar', 'Descubra uma falsificação pela inspeção.',
    'A etiqueta contou outra história.', on('fakeFound')),
  badge('oficina', 'plaqueta', 'secreta',
    'A plaqueta tem história', 'Descubra pela inspeção que um item foi roubado.',
    'O número voltou a aparecer na luz.', on('stolenFound')),
  badge('oficina', 'resto', 'pequena',
    'O resto dá peça', 'Mande um item para a sucata.',
    'Pelo menos o parafuso prestava.', on('scrap')),
  badge('oficina', 'manual', 'grande',
    'Manual de oficina', 'Alcance o nível 5 em reparo.',
    'O manual ficou aberto na página certa.', on('skillup', e => e.skill === 'repair' && e.level >= 5)),

  // Garimpo
  badge('garimpo', 'lamparina', 'pequena',
    'Luz de caçamba', 'Encontre um item no garimpo.',
    'O saco quase ficou para trás.', on('scavenged', e => e.outcome === 'found')),
  badge('garimpo', 'chapa', 'pequena',
    'Só deu lata', 'Encontre sucata numa saída de garimpo.',
    'Barulho tinha. Valor, nem tanto.', on('scavenged', e => e.outcome === 'junk')),
  badge('garimpo', 'luva', 'secreta',
    'Luva de guerra', 'Saia machucado de um garimpo.',
    'Uma luva ficou com a história toda.', on('scavenged', e => e.outcome === 'hurt')),
  badge('garimpo', 'sacos', 'media',
    'Cinco sacos depois', 'Encontre 5 itens no garimpo numa partida.',
    'Separar o lixo já virou rotina.', stat('scavenged', 5)),
  badge('garimpo', 'carrinho', 'grande',
    'Volta carregada', 'Encontre 15 itens no garimpo numa partida.',
    'Já dá para ouvir o carrinho de longe.', stat('scavenged', 15)),
  badge('garimpo', 'ambar', 'grande',
    'Um brilho na pilha', 'Encontre um item raro ou melhor no garimpo.',
    'Dava para ver a etiqueta antes de limpar.', on('scavenged', e => e.outcome === 'found' && isRare(e.rarity))),
  badge('garimpo', 'fundo', 'media',
    'Olho no fundo', 'Alcance o nível 3 em garimpo.',
    'O fundo da caixa costuma compensar.', on('skillup', e => e.skill === 'scavenge' && e.level >= 3)),
  badge('garimpo', 'armario', 'media',
    'Patrimônio recuperado', 'Tenha 2 unidades reparadas no estoque.',
    'Já estavam dando por perdido.', snap(s => s.stock.filter(i => i.repaired).length >= 2)),
  badge('garimpo', 'estojo', 'media',
    'Uma gaveta, dez vidas', 'Mande 10 itens para a sucata.',
    'A gaveta de peças abriu filial.', count('scraps', 10)),
  badge('garimpo', 'fechadura', 'grande',
    'Beleza sob a poeira', 'Tenha um item raro ou melhor reparado no estoque.',
    'A mancha saiu. O bom achado ficou.', snap(s => s.stock.some(i => i.repaired && isRare(i.rarity)))),

  // Coleção
  badge('colecao', 'ficha', 'pequena',
    'Ficha número um', 'Registre um modelo na coleção.',
    'Toda coleção começa com um lugar ocupado.', meta(m => m.itemsOwned.length >= 1)),
  badge('colecao', 'dez-etiquetas', 'media',
    'Dez etiquetas', 'Registre 10 modelos diferentes.',
    'Já dá para trocar a caixa de sapato.', meta(m => m.itemsOwned.length >= 10)),
  badge('colecao', 'catalogo', 'media',
    'Catálogo de balcão', 'Registre 35 modelos diferentes.',
    'A folha acabou antes da lista.', meta(m => m.itemsOwned.length >= 35)),
  badge('colecao', 'cem-modelos', 'grande',
    'Cem modelos', 'Registre 100 modelos diferentes.',
    'Pediram emprestado para tirar cópia.', meta(m => m.itemsOwned.length >= 100)),
  badge('colecao', 'arquivo', 'grande',
    'Arquivo do bairro', 'Registre 200 modelos diferentes.',
    'O bairro pediu uma chave da sala.', meta(m => m.itemsOwned.length >= 200)),
  badge('colecao', 'veludo', 'grande',
    'Caixa de veludo', 'Registre um item épico na coleção.',
    'Guardaram o papel, a fita e o barbante.', meta(m => (m.raritiesFound.epic ?? 0) >= 1)),
  badge('colecao', 'selo', 'secreta',
    'Todo mundo já ouviu falar', 'Registre um item lendário na coleção.',
    'Cada vizinho contou uma versão.', meta(m => (m.raritiesFound.legendary ?? 0) >= 1)),
  badge('colecao', 'amostras', 'grande',
    'Mostruário completo', 'Registre ao menos um item de cada raridade.',
    'Até o comum ganhou espaço na foto.', meta(m => rarities.every(r => (m.raritiesFound[r] ?? 0) >= 1))),
  badge('colecao', 'leilao', 'media',
    'O raro da semana', 'Venda um item raro.',
    'A ficha saiu da gaveta de especiais.', on('sale', e => e.rarity === 'rare')),
  badge('colecao', 'embrulho', 'grande',
    'O recibo foi junto', 'Venda um item épico ou lendário.',
    'Quem levou pediu até o embrulho.', on('sale', e => e.rarity === 'epic' || e.rarity === 'legendary')),

  // Calendário
  badge('calendario', 'primeiro-dia', 'pequena',
    'Fechou o primeiro', 'Encerre um dia.',
    'A chave girou uma vez só.', on('dayEnd')),
  badge('calendario', 'sete-folhas', 'pequena',
    'Sete folhas', 'Chegue ao dia 7 numa partida.',
    'Já dá para prender a semana com um clipe.', on('newDay', e => e.day >= 7)),
  badge('calendario', 'virou-mes', 'media',
    'Virou o mês', 'Chegue ao dia 31 numa partida.',
    'Outro calendário na mesma parede.', on('newDay', e => e.day >= 31)),
  badge('calendario', 'vespera', 'grande',
    'Véspera na garagem', 'Chegue ao dia 122 numa partida.',
    'Guardaram o último dia numa caixinha.', on('newDay', e => e.day >= 122)),
  badge('calendario', 'um-brilho', 'pequena',
    'Um brilho no relatório', 'Feche um dia com pelo menos uma estrela.',
    'Já tem o que contar no café.', on('dayEnd', e => e.stars >= 1)),
  badge('calendario', 'tres-marcas', 'media',
    'Três marcas no papel', 'Feche um dia com três estrelas.',
    'Nem a caneta quis falhar.', on('dayEnd', e => e.stars === 3)),
  badge('calendario', 'tres-dias', 'grande',
    'Carimbo de três dias', 'Feche três dias seguidos com três estrelas.',
    'O mural ficou sem espaço no alto.', on('dayEnd', (_e, p) => (p.perfectStreak ?? 0) >= 3)),
  badge('calendario', 'fecha-conta', 'media',
    'Fecha a conta', 'Feche um dia com R$ 300 de lucro nas vendas.',
    'O total ficou escrito no rodapé.', on('dayEnd', e => e.profitToday >= 300)),
  badge('calendario', 'aluguel', 'pequena',
    'Canhoto em dia', 'Pague um aluguel no prazo.',
    'O envelope dormiu pronto no balcão.', on('rentPaid', e => !e.late)),
  badge('calendario', 'segundo-aviso', 'secreta',
    'Mais uma semana', 'Receba a carência do primeiro aluguel que faltar.',
    'O envelope ficou fechado por mais uma semana.', snap(s => s.graceUsed)),

  // Carreira
  badge('carreira', 'placa', 'pequena',
    'A placa acendeu', 'Abra a loja.',
    'Quem passava já sabia onde perguntar.', on('shop', e => e.open)),
  badge('carreira', 'subiu', 'pequena',
    'Subiu na firma', 'Alcance o primeiro posto acima do inicial.',
    'O carimbo da mesa mudou de lugar.', on('rankup', e => e.rank >= 1)),
  badge('carreira', 'praca', 'media',
    'Nome no mural da praça', 'Alcance 70 de reputação numa partida.',
    'Alguém indicou sem dar o endereço.', snap(s => s.reputation >= 70)),
  badge('carreira', 'cofrezinho', 'media',
    'Chave do cofrezinho', 'Junte R$ 2.000 em caixa numa partida.',
    'Dessa vez a chave tem cópia.', snap(s => s.money >= 2000)),
  badge('carreira', 'rua-sete', 'media',
    'Chave da Rua 7', 'Mude para a loja da Rua 7.',
    'A campainha mudou de endereço.', on('moved', e => e.premises === 'shop')),
  badge('carreira', 'galeria', 'grande',
    'Porta da galeria', 'Mude para a Galeria Central.',
    'O barulho da porta virou anúncio.', on('moved', e => e.premises === 'gallery')),
  badge('carreira', 'reforma', 'grande',
    'Reforma de verdade', 'Tenha 5 melhorias numa partida.',
    'Já trocaram até o parafuso de enfeite.', snap(s => s.upgrades.length >= 5)),
  badge('carreira', 'lista', 'pequena',
    'Na lista do dia', 'Conclua uma meta.',
    'Riscou com a caneta boa.', on('goal')),
  badge('carreira', 'caderno', 'media',
    'O caderno não fecha', 'Conclua 7 metas numa partida.',
    'O caderno começou a abrir sozinho.', snap(s => s.goalsDone.length >= 7)),
  badge('carreira', 'esquina', 'media',
    'Passou sem alarde', 'Chegue ao dia 30 com atenção da polícia abaixo de 10.',
    'Na esquina só perguntaram pelo horário.', snap(s => s.day >= 30 && s.heat < 10)),

  // Vizinhança
  badge('vizinhanca', 'cadeira', 'pequena',
    'Senta um minuto', 'Converse com um morador.',
    'O balcão ganhou uma história.', on('chat')),
  badge('vizinhanca', 'cinco-copos', 'pequena',
    'Cinco cadeiras puxadas', 'Converse com 5 moradores diferentes.',
    'Já dá para dividir a mesa.', meta(m => m.residentsMet.length >= 5)),
  badge('vizinhanca', 'diario', 'media',
    'Conversa de calçada', 'Converse com 20 moradores diferentes.',
    'Tem história até no caminho da feira.', meta(m => m.residentsMet.length >= 20)),
  badge('vizinhanca', 'varal', 'grande',
    'Uma rua de vozes', 'Converse com 50 moradores diferentes.',
    'O bairro agora sabe onde bater.', meta(m => m.residentsMet.length >= 50)),
  badge('vizinhanca', 'batida', 'pequena',
    'O bairro bateu na porta', 'Veja um acontecimento bizarro chegar ao balcão.',
    'A campainha tocou fora do ritmo.', on('oddity')),
  badge('vizinhanca', 'historia-boa', 'media',
    'Acabou em história boa', 'Tenha um resultado bom num acontecimento bizarro.',
    'Deu história para a próxima roda.', on('oddityResult', e => e.tone === 'good')),
  badge('vizinhanca', 'gelo', 'secreta',
    'Acontece com todo mundo', 'Tenha um resultado ruim num acontecimento bizarro.',
    'A rua já viu quarta-feira pior.', on('oddityResult', e => e.tone === 'bad')),
  badge('vizinhanca', 'recortes', 'media',
    'Matéria de três jornais', 'Registre 3 tipos de acontecimento bizarro.',
    'Assunto para mais de um domingo.', meta(m => m.odditiesSeen.length >= 3)),
  badge('vizinhanca', 'corrida', 'media',
    'Balcão em corrida', 'Atenda 3 fregueses num rush.',
    'O balcão correu sem sair do lugar.', on('rush', e => e.served >= 3)),
  badge('vizinhanca', 'fila', 'grande',
    'Fila que virou história', 'Atenda 3 ou mais fregueses num rush sem perder nenhum.',
    'Todo mundo saiu pela porta da frente.', on('rush', e => e.served >= 3 && e.lost === 0)),

  // Lendas
  badge('lendas', 'outro-lado', 'pequena',
    'O outro lado do balcão', 'Conclua uma partida.',
    'A chave voltou para sua mão.', on('ending')),
  badge('lendas', 'bonde', 'media',
    'Ainda tem comércio', 'Vença uma partida.',
    'Apagaram as luzes depois dos aplausos.', on('ending', e => e.win)),
  badge('lendas', 'chaveiro', 'grande',
    'Três endereços na carteira', 'Vença 3 partidas.',
    'O chaveiro pediu argola maior.', meta(m => m.wins >= 3)),
  badge('lendas', 'lados', 'grande',
    'Lados A, B e C', 'Registre 3 finais diferentes.',
    'A história trocou de lado sem avisar.', meta(m => m.endingsSeen.length >= 3)),
  badge('lendas', 'escritura', 'secreta',
    'Papel passado', 'Chegue ao final de compra do imóvel.',
    'O endereço virou seu até no papel.', on('ending', (e, _p, s) => (e.id ?? s.ending) === 'buyout')),
  badge('lendas', 'prosperidade', 'secreta',
    'Deu certo por aqui', 'Chegue ao final de prosperidade.',
    'A loja ficou para a próxima virada.', on('ending', (e, _p, s) => (e.id ?? s.ending) === 'prosper')),
  badge('lendas', 'resistencia', 'secreta',
    'Ainda de pé', 'Chegue ao final de sobrevivência.',
    'A porta ainda fecha. Amanhã se vê.', on('ending', (e, _p, s) => (e.id ?? s.ending) === 'survivor')),
  badge('lendas', 'apreensao', 'secreta',
    'Dois canhotos, três carimbos', 'Receba uma apreensão de pelo menos 2 itens com multa.',
    'O papel chegou antes da gaveta fechar.', on('seized', e => e.count >= 2 && e.fine > 0)),
  badge('lendas', 'rebobina', 'media',
    'Rebobina e começa', 'Comece a terceira partida.',
    'A fita chegou ao começo outra vez.', on('start', (_e, _p, _s, m) => m.runs >= 3)),
  badge('lendas', 'mil-vendas', 'grande',
    'O balcão fez escola', 'Faça 1.000 vendas somando todas as partidas.',
    'Tem freguês que aprendeu a contar aqui.', meta(m => m.totalSold >= 1000)),
]

/** In mural order, grouped by category and in the order of its icon sheets. */
export const ACHIEVEMENTS: readonly Achievement[] = achievementRules.map(({ achievement }) => achievement)
