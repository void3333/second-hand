import type { Category, Rarity } from '../sim/types'
import { seededRandom } from './random'

export interface NightOutcome {
  chance: number
  text: string
  money?: number
  item?: { category: Category; rarity: Rarity }
  heat?: number
  rep?: number
}

export interface NightChoice {
  label: string
  risk: number
  outcomes: NightOutcome[]
}

export interface NightEvent {
  id: string
  title: string
  text: string
  choices: NightChoice[]
}

type Outcome = Omit<NightOutcome, 'chance'>
interface Choice {
  label: string
  risk: number
  good: Outcome
  bad?: Outcome
}
interface Situation {
  id: string
  title: string
  scenes: readonly string[]
  choices: readonly Choice[]
}

const situations: readonly Situation[] = [
  {
    id: 'scrapyard',
    title: 'Garimpo no ferro-velho',
    scenes: [
      'O vigia reservou uma caixa de peças da última mudança. Cobrou só o valor do metal.',
      'Uma caixa de sucata chegou antes do portão fechar. A etiqueta tem o desenho de um rádio.',
      'O dono do ferro-velho separou os cabos por cor. Os aparelhos ficaram numa caixa à parte.',
      'Sobrou um caixote de aparelhos da feira. Amanhã o ferro-velho pesa o lote inteiro.',
    ],
    choices: [
      {
        label: 'Levar a caixa de aparelhos', risk: 0.35,
        good: { text: 'Uma peça de áudio sobreviveu ao caminho. O resto fica para tirar parafuso.', money: -16, item: { category: 'audio', rarity: 'uncommon' } },
        bad: { text: 'Até os botões estavam quebrados. Sobrou metal e a despesa da caixa.', money: -16 },
      },
      {
        label: 'Trocar por cabos separados', risk: 0.12,
        good: { text: 'Entre os cabos, havia um acessório de oficina em bom estado.', item: { category: 'tools', rarity: 'common' }, money: -6 },
        bad: { text: 'Os cabos estavam cortados na ponta. Serviram só para sucata.', money: -6 },
      },
      { label: 'Deixar para outro dia', risk: 0, good: { text: 'O vigia fechou o portão e guardou o jornal para a próxima ronda.' } },
    ],
  },
  {
    id: 'bench',
    title: 'Luz na bancada',
    scenes: [
      'Um lote barato vem com uma caixa de componentes e uma peça parada. Dá para passar a madrugada na bancada.',
      'O vizinho trouxe peças de reposição no fim do turno. Topa dividir o custo do teste.',
      'O técnico da outra rua vai fechar o mês. Sobrou material para restaurar um aparelho.',
      'A lâmpada da bancada voltou a funcionar. A loja de peças aceita pedido até de madrugada.',
    ],
    choices: [
      {
        label: 'Comprar peças e tentar o conserto', risk: 0.28,
        good: { text: 'O aparelho ligou sem chiado. Ficou pronto para passar pelo balcão.', money: -28, item: { category: 'home', rarity: 'uncommon' } },
        bad: { text: 'A peça nova funcionou. O resto do aparelho também precisava de troca.', money: -28 },
      },
      {
        label: 'Separar peças aproveitáveis', risk: 0.1,
        good: { text: 'A oficina do bairro pagou pelos componentes que faltavam na gaveta.', money: 12 },
        bad: { text: 'A gaveta ficou mais arrumada. As peças recuperadas ficaram com a oficina.' },
      },
      { label: 'Apagar a luz da bancada', risk: 0, good: { text: 'O serviço pode esperar pelo café de amanhã.' } },
    ],
  },
  {
    id: 'midnight-radio',
    title: 'Rádio pirata',
    scenes: [
      'Uma voz apareceu entre duas estações. Era alguém pedindo relatos do comércio para um programa de madrugada.',
      'O locutor que fala depois da meia-noite abriu espaço para recado de vizinho.',
      'Uma rádio sem nome chamou quem ainda estivesse no balcão. Queria montar uma lista dos lugares que consertam aparelhos.',
      'O rádio pegou um estúdio improvisado perto da ponte. A locutora perguntou se a rua tinha recado.',
    ],
    choices: [
      {
        label: 'Dar um recado sobre a loja', risk: 0.25,
        good: { text: 'O recado saiu claro. De manhã, dois vizinhos já sabiam onde ficava a loja.', rep: 3 },
        bad: { text: 'O recado saiu no meio de uma discussão. O bairro só ouviu o endereço.', heat: 2 },
      },
      {
        label: 'Pedir uma história do bairro', risk: 0.14,
        good: { text: 'A locutora contou de uma feira antiga. Quem ouviu veio conversar na manhã seguinte.', rep: 1 },
        bad: { text: 'A voz sumiu no meio da história. Ficou só o chiado.' },
      },
    ],
  },
  {
    id: 'backroom-fair',
    title: 'Feira sem placa',
    scenes: [
      'Uma banca improvisada apareceu no pátio vazio. Quase tudo veio em caixa fechada.',
      'A feira clandestina mudou de galpão pela segunda vez. Uma pessoa conhecida mostrou a banca de usados.',
      'O pátio da feira já estava escuro quando chegou um caixote da mudança. Ninguém sabia de quem era.',
      'O vendedor da banca de trás trouxe uma maleta com etiqueta raspada. Pediu uma resposta antes de ir embora.',
    ],
    choices: [
      {
        label: 'Comprar um lote fechado', risk: 0.42,
        good: { text: 'Dentro da maleta havia uma peça de vídeo em bom estado.', money: -45, item: { category: 'video', rarity: 'rare' } },
        bad: { text: 'A caixa estava cheia de carcaça. A discussão atraiu atenção no pátio.', money: -45, heat: 3 },
      },
      {
        label: 'Procurar uma banca conhecida', risk: 0.15,
        good: { text: 'Uma banca conhecida tinha controle sobrando. Veio com recibo.', money: -14, item: { category: 'games', rarity: 'common' } },
        bad: { text: 'A banca fechou antes de você chegar. Sobrou conversa na porta.' },
      },
      { label: 'Voltar pela praça', risk: 0, good: { text: 'A praça já estava vazia. Só a luz do coreto ficou acesa.' } },
    ],
  },
  {
    id: 'neighbor',
    title: 'Batida no portão',
    scenes: [
      'A vizinha precisa levar umas caixas para dentro antes da chuva. Uma delas tem a cor de um rádio antigo.',
      'Alguém da casa da esquina está descarregando uma mudança. Falta uma mão para tirar a última estante.',
      'O vizinho juntou os cabos em sacos de pão. Pediu ajuda para separar o que ainda funciona.',
      'O pessoal do andar de cima vai pintar cedo. A mesa da garagem precisa sair da passagem.',
    ],
    choices: [
      {
        label: 'Ajudar até terminar', risk: 0.18,
        good: { text: 'O vizinho agradeceu com um estojo de câmera que já ia doar.', item: { category: 'photo', rarity: 'common' }, rep: 2 },
        bad: { text: 'As caixas ficaram no seco. Uma alça arrebentou e foi preciso buscar fita.', money: -4, rep: 1 },
      },
      { label: 'Emprestar um carrinho', risk: 0, good: { text: 'O carrinho voltou encostado no portão e com um bilhete de agradecimento.', rep: 1 } },
    ],
  },
]

// Gera a tabela de situações de madrugada com cenas escolhidas por semente.
// Cada escolha expõe o risco e os pesos dos resultados para a futura integração.
export function nightEvents(seed: number): NightEvent[] {
  const random = seededRandom(seed)
  return situations.map(situation => ({
    id: situation.id,
    title: situation.title,
    text: situation.scenes[Math.floor(random() * situation.scenes.length)],
    choices: situation.choices.map(({ label, risk, good, bad }) => ({
      label,
      risk,
      outcomes: [
        { ...good, ...(good.item ? { item: { ...good.item } } : {}), chance: 1 - risk },
        ...(bad ? [{ ...bad, chance: risk }] : []),
      ],
    })),
  }))
}
