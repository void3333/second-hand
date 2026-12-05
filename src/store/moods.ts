import type { Weather } from '../sim'

/**
 * The neighborhood waking up: one line for the morning card. By weather, by weekday and a
 * big pool of everyday Brazil 1999 (funny, tender, and now and then something is off).
 * Pick is deterministic per day, so a reload shows the same morning.
 */
const BY_WEATHER: Readonly<Record<Weather, readonly string[]>> = {
  clear: [
    'Sol de rachar. O asfalto da rua cheira a piche e a pastel da feira.',
    'Céu azul de propaganda de margarina. Hoje o povo sai de casa.',
    'O vizinho lava o Chevette pela terceira vez na semana. Bom sinal: tem dinheiro na rua.',
    'Dia bonito. O sorveteiro passou buzinando antes das oito.',
    'Calor. O ventilador da garagem faz mais barulho que vento.',
  ],
  cloudy: [
    'Céu cinza de domingo, mesmo não sendo domingo.',
    'Nublado. A rádio AM chia mais do que fala.',
    'O tempo fechou. Dona Marta saiu de guarda-chuva "por via das dúvidas".',
    'Nuvem baixa. A antena do vizinho pega dois canais e meio.',
    'Mormaço. Ninguém tem pressa, nem o relógio.',
  ],
  rain: [
    'Chuva. A calha da garagem pinga no mesmo balde de sempre.',
    'Chove de lado. Quem entra na loja hoje entra para ficar.',
    'Toró. A rua virou rio e o ônibus passou fazendo onda.',
    'Garoa fina. O cheiro de terra molhada entra pela porta.',
    'Chuva forte. A luz piscou duas vezes. Ninguém comentou.',
  ],
}

const BY_WEEKDAY: readonly (readonly string[])[] = [
  ['Domingo: o bairro inteiro com cheiro de churrasco e jogo no rádio.', 'Domingo. Missa às nove, feira às dez, fofoca o dia todo.'],
  ['Segunda-feira. O povo chega de mau humor e com conta para pagar.', 'Segunda. Até o galo cantou atrasado.'],
  ['Terça. Dia de feira na rua de baixo.', 'Terça-feira comum. Nada acontece, e isso já é alguma coisa.'],
  ['Quarta. Meio da semana, meio do salário.', 'Quarta-feira. Tem futebol à noite e todo mundo quer uma TV que funcione.'],
  ['Quinta. Véspera de véspera do fim de semana.', 'Quinta-feira. O carteiro trouxe três contas e nenhuma carta.'],
  ['Sexta-feira! Dia de pagamento para quem tem carteira assinada.', 'Sexta. O bar da esquina já abriu às dez da manhã.'],
  ['Sábado. Dia de rolo: troca-se tudo por tudo.', 'Sábado. As crianças querem videogame e os pais querem desconto.'],
]

const EVERYDAY: readonly string[] = [
  'O padeiro jura que o pão de hoje é de hoje. O de ontem também era.',
  'Um moleque passou gritando que o mundo acaba em 2000. Depois voltou para comprar figurinha.',
  'O orelhão da esquina engoliu mais uma ficha.',
  'A vizinha pediu para gravar a novela. "Se der, grava também o Jornal."',
  'Alguém pendurou um tênis no fio do poste. Ninguém sabe quando.',
  'O carro do ovo passou: "olha o ovo, olha o ovo..."',
  'Tio Zé deixou um bilhete: "não liga a TV de cima, ela morde".',
  'O cachorro do bar latiu para o nada por quinze minutos.',
  'Faltou água no bairro. Sobrou paciência? Não.',
  'O rapaz da locadora jura que rebobinou todas as fitas.',
  'A rádio tocou a mesma música três vezes seguidas. O locutor não percebeu.',
  'Tem um homem parado do outro lado da rua desde as sete. Ele não olha para a loja. Ele olha para a loja.',
  'Você acordou às 3:33 com o telefone tocando. Ninguém do outro lado. Só chiado.',
  'A TV de demonstração ligou sozinha durante a noite. Estava no canal 3. Não existe canal 3 aqui.',
  'Alguém deixou uma caixa na porta. Dentro: um rádio de pilha e um bilhete escrito "devolvo".',
  'O relógio da garagem atrasou exatamente uma hora. De novo.',
]

function hash(n: number): number {
  let h = Math.imul(n ^ 0x5bd1e995, 2654435761)
  h ^= h >>> 15
  return h >>> 0
}

/** The morning line for a day: weather most of the time, the weekday some days, the street others. */
export function moodLine(day: number, weather: Weather, weekday: number): string {
  const h = hash(day)
  const pool = h % 5 < 2 ? BY_WEATHER[weather] : h % 5 < 3 ? (BY_WEEKDAY[weekday] ?? EVERYDAY) : EVERYDAY
  return pool[(h >>> 8) % pool.length] ?? EVERYDAY[0]!
}

export const WEEKDAY_FULL = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'] as const
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'] as const

/** "2 de setembro de 1999" for a game day (day 1 = 1 Sep 1999). */
export function longDate(day: number): string {
  const d = new Date(Date.UTC(1999, 8, day))
  return `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`
}
