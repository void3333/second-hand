import type { Category } from '../sim/types'
import type { Weather } from '../sim/weather'
import { seededRandom } from './random'

export interface RadioContext {
  day: number
  weather: Weather
  hour: number
}

export interface RadioEffect {
  kind: 'demand' | 'supply' | 'heat'
  category?: Category
  days: number
}

export interface RadioNews {
  text: string
  effect?: RadioEffect
}

export interface RadioBulletin {
  jingle: string
  news: RadioNews[]
}

const jingles = [
  'Rádio Curva AM. Se pegou, já é notícia.',
  'Aqui é a Rádio do Pátio, no chiado certo.',
  'Rádio Viela AM. Do pátio direto para o seu aparelho.',
  'Rádio Dobra AM. A sintonia mais perto do balcão.',
  'Rádio da Caixa. O boletim cabe na hora do café.',
  'Canal do Largo AM. Deixe o volume que a rua escuta.',
  'Aqui é o Giro da Garagem. Mexa devagar na antena.',
  'Rádio Poste AM. Notícias do lado de cá da ponte.',
]

const local: readonly RadioNews[] = [
  { text: 'A feira do pátio ganhou duas mesas de eletrônicos. Os primeiros lotes chegam antes das oito.', effect: { kind: 'supply', category: 'audio', days: 2 } },
  { text: 'A oficina do terminal compra telefone que ainda toca. Deixaram o número no mural da praça.', effect: { kind: 'demand', category: 'phones', days: 2 } },
  { text: 'O clube do largo quer fotografar o campeonato. A diretoria procura câmera que aceite rolo comum.', effect: { kind: 'demand', category: 'photo', days: 2 } },
  { text: 'A biblioteca recebeu caixas de disquetes e vai separar os repetidos na garagem.', effect: { kind: 'supply', category: 'computing', days: 3 } },
  { text: 'O mercado do fim da linha vai conferir recibos nesta semana. O aviso foi afixado perto da balança.', effect: { kind: 'heat', days: 2 } },
  { text: 'O clube da Rua Baixa ensaia para o baile e procura amplificador que aguente a noite.', effect: { kind: 'demand', category: 'music', days: 3 } },
  { text: 'O eletricista da associação pediu que tirem o freezer da tomada às duas. A concessionária vai revisar o transformador.' },
  { text: 'O Pátio venceu o União da Viela por um a zero. O mesário dividiu o prêmio com quem trouxe a rede.' },
  { text: 'A semifinal da várzea recomeça domingo no minuto em que caiu o alambrado.' },
  { text: 'O comerciante do largo oferece uma ficha de telefone em troca do apito perdido no campo.' },
  { text: 'O ponto final mudou para perto do coreto. A placa antiga fica lá até sobrar tinta.' },
  { text: 'A mercearia da praça anota fiado no caderno azul. O vermelho ficou reservado para as entregas.' },
]

const city: readonly RadioNews[] = [
  { text: 'O centro de informática testa a virada do milênio com o relógio desligado da rede.' },
  { text: 'O dólar do boletim fictício fechou a um real e setenta e quatro. Na feira, ainda tem gente fazendo a conta na moeda antiga.' },
  { text: 'O capítulo de A Janela da Fundição atrasou ontem. A emissora promete repetir a cena do bilhete.' },
  { text: 'A companhia de ônibus publica horário reduzido para os domingos. A folha está no vidro da rodoviária.' },
  { text: 'O câmbio da coluna de sábado ficou a um real e oitenta e dois por dólar. Importador já pede sinal em dinheiro.' },
  { text: 'O cinema do centro trocou a sessão da tarde por manutenção. Quem tem ingresso pode voltar na sessão das oito.' },
  { text: 'A feira de informática promete uma demonstração de computador com o calendário virado para dois mil.' },
  { text: 'O capítulo de Depois do Último Bonde termina hoje. A personagem da pensão vai abrir a caixa do pai.' },
  { text: 'A biblioteca municipal aceita pilhas para a campanha de coleta. O galão está ao lado dos jornais.' },
]

const weatherNews: Record<Weather, RadioNews> = {
  clear: { text: 'O sol levantou cedo e a barraca de reparos já abriu no pátio.' },
  cloudy: { text: 'O tempo fechou no alto da ponte. O pessoal da feira separou lona para as caixas.' },
  rain: { text: 'A chuva encheu a sarjeta da travessa. O ônibus está desviando pelo mercado.' },
}

// Monta uma vinheta e um boletim AM fictício a partir do dia, do tempo e da hora.
// Alguns avisos trazem efeitos temporários para a integração aplicar no jogo.
export function radioBulletin(seed: number, { day, weather, hour }: RadioContext): RadioBulletin {
  const random = seededRandom(seed ^ Math.imul(day, 0x9e3779b1) ^ Math.imul(Math.floor(hour), 0x85ebca6b))
  const jingle = jingles[Math.floor(random() * jingles.length)]
  const count = 1 + Math.floor(random() * 3)
  const opportunities = random() < 0.23
  const localPool = local.filter(entry => opportunities ? entry.effect : !entry.effect)
  const first = localPool[Math.floor(random() * localPool.length)]
  const news: RadioNews[] = [{ ...first, ...(first.effect ? { effect: { ...first.effect } } : {}) }]
  if (count >= 2) news.push({ ...city[Math.floor(random() * city.length)] })
  if (count >= 3) {
    const third = local.filter(entry => !entry.effect && entry !== first)
    news.push(random() < 0.5 ? { ...weatherNews[weather] } : { ...third[Math.floor(random() * third.length)] })
  }
  return { jingle, news }
}
