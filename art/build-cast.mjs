// Gera art/cast.json: o ELENCO do bairro (centenas de personagens com metadados ricos).
// Determinístico (semente fixa): rodar de novo dá o mesmo elenco. Os personagens à mão
// (HANDMADE) vêm primeiro; o resto sai da combinação de tabelas abaixo.
//
// Uso: node art/build-cast.mjs [quantidade]   (padrão 300; sobrescreve art/cast.json)
// Depois: npm run art:assets  (o elenco vira a fila "Elenco" no painel de arte)

import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SEED = 19990901
const COUNT = Number(process.argv[2]) || 300

// ------------------------------------------------------------------ RNG
let s = SEED >>> 0
const rnd = () => {
  s = (s + 0x6d2b79f5) >>> 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = (a) => a[Math.floor(rnd() * a.length)]
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const chance = (p) => rnd() < p
const round = (n, d = 2) => Number(n.toFixed(d))
const weighted = (table) => {
  const total = Object.values(table).reduce((x, y) => x + y.w, 0)
  let r = rnd() * total
  for (const [k, v] of Object.entries(table)) if ((r -= v.w) < 0) return k
  return Object.keys(table)[0]
}
const pickN = (a, n) => {
  const pool = [...a]
  const out = []
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0])
  return out
}
const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// ------------------------------------------------------------------ tabelas
const FIRST = {
  f: ['Ana', 'Bete', 'Cida', 'Dalva', 'Edna', 'Fátima', 'Graça', 'Helena', 'Iracema', 'Joana', 'Kátia', 'Lurdes', 'Márcia', 'Neide', 'Odete', 'Patrícia', 'Rosângela', 'Sônia', 'Tereza', 'Vera', 'Zilda', 'Aline', 'Camila', 'Daniela', 'Fernanda', 'Juliana', 'Luana', 'Priscila', 'Tatiane', 'Vanessa', 'Jéssica', 'Renata', 'Simone', 'Cláudia', 'Regina', 'Marlene', 'Eliane', 'Débora', 'Viviane', 'Raimunda'],
  m: ['Antônio', 'Beto', 'Carlão', 'Dirceu', 'Edson', 'Fábio', 'Gilmar', 'Hélio', 'Ivo', 'Jairo', 'Lauro', 'Mauro', 'Nelson', 'Osvaldo', 'Paulo', 'Reinaldo', 'Sebastião', 'Toninho', 'Valdir', 'Wagner', 'Alex', 'Bruno', 'Cristiano', 'Diego', 'Everton', 'Juninho', 'Leandro', 'Marcelo', 'Rodrigo', 'Thiago', 'Wellington', 'Josué', 'Adriano', 'Raimundo', 'Severino', 'Geraldo', 'Ronaldo', 'Cícero', 'Márcio', 'Zeca'],
}
const LAST = ['Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Lima', 'Carvalho', 'Ferreira', 'Rodrigues', 'Almeida', 'Costa', 'Gomes', 'Ribeiro', 'Martins', 'Araújo', 'Barbosa', 'Rocha', 'Dias', 'Nascimento', 'Moreira', 'Cardoso', 'Teixeira', 'Freitas', 'Mendes', 'Nunes', 'Batista', 'Campos', 'Vieira', 'Monteiro', 'Pinto']
const NICK_PREFIX = { f: ['Dona', 'Tia', 'Vó', ''], m: ['Seu', 'Tio', 'Vô', ''] }
const NICKS_F = ['Baixinha', 'Alemoa', 'Magrela', 'Neguinha', 'Ruiva', 'Loira', 'Japa', 'Pretinha', 'Galega', 'Professora', 'Doutora', 'Sorriso', 'Pimenta', 'Fumaça', 'Pirata', 'Faísca', 'Pipoca', 'Formiga', 'Tampinha', 'Girafa']
const NICKS = ['Baixinho', 'Alemão', 'Magrão', 'Neguinho', 'Ruivo', 'Careca', 'Japa', 'Barba', 'Galego', 'Professor', 'Doutor', 'Sorriso', 'Bigode', 'Fumaça', 'Pirata', 'Faísca', 'Pipoca', 'Formiga', 'Tampinha', 'Gigante']
/**
 * What is shown: nicknames that never describe a body, skin, hair or origin (place, trade or
 * habit instead). Same order as the legacy lists above, which only keep ids (and portrait file
 * names) stable.
 */
const SHOWN_NICKS_F = ['da Feira', 'do Salão', 'da Costura', 'do Bolo', 'da Banca', 'da Novela', 'do Pastel', 'da Igreja', 'do Bar', 'Professora', 'Doutora', 'Sorriso', 'Pimenta', 'da Padaria', 'do Disco', 'Faísca', 'Pipoca', 'do Bingo', 'da Locadora', 'do Correio']
const SHOWN_NICKS = ['da Feira', 'do Rádio', 'da Oficina', 'do Som', 'da Banca', 'do Gás', 'do Pastel', 'da Kombi', 'do Bar', 'Professor', 'Doutor', 'Sorriso', 'do Bingo', 'da Padaria', 'do Disco', 'Faísca', 'Pipoca', 'do Futebol', 'da Locadora', 'do Ônibus']

/** Papel no jogo: diz como o personagem entra no balcão ou na fila de clientes. */
const ROLES = {
  'seller-honest': { w: 14, label: 'Vendedor honesto', side: 'seller' },
  'seller-desperate': { w: 7, label: 'Vendedor apertado', side: 'seller' },
  'seller-shady': { w: 6, label: 'Vendedor esquisito', side: 'seller' },
  'buyer-haggler': { w: 10, label: 'Cliente pechinchador', side: 'buyer' },
  'buyer-collector': { w: 7, label: 'Cliente colecionador', side: 'buyer' },
  'buyer-hurried': { w: 7, label: 'Cliente apressado', side: 'buyer' },
  'buyer-regular': { w: 9, label: 'Freguês do bairro', side: 'buyer' },
  'buyer-reseller': { w: 4, label: 'Revendedor', side: 'buyer' },
  'trader': { w: 5, label: 'Troca-troca (compra e vende)', side: 'both' },
  'visitor': { w: 4, label: 'Visita (conversa, dica, fofoca)', side: 'none' },
}
const OCCUPATIONS = [
  ['motorista de ônibus', 'bus driver uniform shirt'], ['feirante', 'apron over a striped polo'], ['professora de escola estadual', 'cardigan over a blouse'],
  ['eletricista', 'work shirt with a pocket full of pens'], ['manicure', 'pastel salon smock'], ['estudante de cursinho', 'school-style t-shirt'],
  ['porteiro de prédio', 'doorman jacket'], ['caminhoneiro', 'unbuttoned flannel shirt'], ['costureira', 'blouse with a measuring tape around the neck'],
  ['camelô da praça', 'sleeveless shirt and a fanny pack'], ['bancário', 'short-sleeve dress shirt and a cheap tie'], ['aposentado da Light', 'old company jacket'],
  ['dona de casa', 'house dress'], ['técnico de TV', 'grey work coat'], ['vigia noturno', 'security guard sweater'],
  ['cabeleireiro', 'black t-shirt with a comb in the pocket'], ['office-boy', 'cheap dress shirt and a backpack'], ['pastor de igreja pequena', 'pressed white shirt'],
  ['DJ de baile', 'oversized sports jersey'], ['pedreiro', 'cement-stained tank top'], ['enfermeira', 'white nurse uniform'],
  ['taxista', 'polo shirt with sweat marks'], ['vendedor de seguros', 'shiny suit a size too big'], ['dono de lanchonete', 'apron with grease stains'],
  ['músico de barzinho', 'denim jacket'], ['radioamador', 'vest full of pockets'], ['gerente de locadora', 'polo shirt with a name tag (blank)'],
  ['mecânico', 'oil-stained coverall'], ['carteiro', 'postal worker shirt'], ['estudante de engenharia', 'university hoodie'],
  ['cozinheira de restaurante', 'chef jacket'], ['fotógrafo de casamento', 'photographer vest'], ['ambulante de praia', 'tank top and a cap'],
  ['funcionário público', 'beige short-sleeve shirt'], ['jogador de várzea', 'football jersey'], ['vendedora de cosméticos', 'blazer with shoulder pads'],
  ['desempregado', 'faded t-shirt'], ['padeiro', 'white t-shirt dusted with flour'], ['contador', 'dress shirt and suspenders'],
  ['artesã', 'hand-knitted poncho'],
]
const NEIGHBORHOODS = ['Vila Esperança', 'Jardim das Flores', 'Parque São Jorge', 'Morro do Cruzeiro', 'Vila Operária', 'Centro', 'Conjunto Habitacional', 'Rua 7', 'Beira-Rio', 'Jardim Primavera', 'Vila Nova', 'Cohab II']
const ORIGINS = ['SP', 'MG', 'BA', 'PE', 'CE', 'PR', 'RJ', 'GO', 'PB', 'RS', 'MA', 'PI', 'AL']
const TRAITS = ['desconfiado', 'falante', 'tímido', 'mão de vaca', 'generoso', 'nostálgico', 'ansioso', 'brincalhão', 'orgulhoso', 'educado', 'grosso', 'fofoqueiro', 'teimoso', 'sonhador', 'supersticioso', 'metódico', 'distraído', 'competitivo', 'paciente', 'esquentado', 'sentimental', 'esperto', 'ingênuo', 'religioso', 'vaidoso']
const HAGGLE = {
  'firme': { w: 4, opening: [0.95, 1.0], floor: [0.88, 0.95], rounds: [2, 3] },
  'chorão': { w: 4, opening: [0.7, 0.85], floor: [0.6, 0.75], rounds: [4, 6] },
  'joga alto': { w: 3, opening: [1.15, 1.35], floor: [0.85, 0.95], rounds: [3, 5] },
  'blefador': { w: 3, opening: [0.6, 0.75], floor: [0.75, 0.9], rounds: [3, 4] },
  'tudo ou nada': { w: 2, opening: [0.8, 0.9], floor: [0.8, 0.9], rounds: [1, 1] },
  'amigável': { w: 4, opening: [0.85, 0.95], floor: [0.7, 0.85], rounds: [3, 5] },
}
const CATEGORIES = ['audio', 'video', 'games', 'phones', 'computing', 'toys', 'office', 'home', 'photo', 'tools', 'music', 'car']
const CAT_PT = { audio: 'som', video: 'vídeo', games: 'videogame', phones: 'telefone', computing: 'informática', toys: 'brinquedo', office: 'escritório', home: 'casa', photo: 'foto', tools: 'ferramenta', music: 'música', car: 'carro' }
const WANTS = ['funcionando', 'com caixa', 'com manual', 'raridade', 'barato', 'importado', 'nacional', 'cor diferente', 'edição limitada', 'para consertar', 'presente de aniversário', 'para revender']
const TIMES = ['manhã', 'tarde', 'fim de tarde', 'qualquer hora']
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

const BUILD = ['skinny', 'stocky', 'tall and lanky', 'chubby', 'broad-shouldered', 'petite', 'average build', 'wiry']
const SKIN = ['light', 'olive', 'tan', 'medium brown', 'dark brown', 'deep brown', 'freckled light', 'warm golden']
const HAIR = {
  f: ['long straight hair', 'curly shoulder-length hair', 'a big 90s perm', 'a tight bun', 'short pixie cut', 'braids', 'a high ponytail', 'wavy hair with a scrunchie', 'a headscarf', 'grey hair in a neat set'],
  m: ['a buzz cut', 'a side part', 'a mullet', 'curly hair', 'a receding hairline', 'bald head', 'slicked-back hair', 'messy bed hair', 'short dreadlocks', 'a flat-top'],
}
const HAIR_COLOR = ['black', 'dark brown', 'brown', 'auburn', 'dyed blonde', 'salt-and-pepper', 'grey', 'white', 'dyed red']
const FACIAL = ['a thick mustache', 'a goatee', 'stubble', 'a full beard', 'sideburns', 'a thin pencil mustache']
const GLASSES = ['thick-rimmed glasses', 'small round glasses', 'tinted aviator glasses', 'reading glasses on a cord', 'cheap sunglasses pushed up on the head']
const ACCESSORY = ['a wristwatch with a calculator', 'a gold chain', 'a rosary', 'a portable cassette player on the belt', 'a pager clipped to the collar', 'a cigarette behind the ear', 'a pencil behind the ear', 'a football team scarf', 'big hoop earrings', 'a straw hat', 'a baseball cap', 'a bandana', 'a backpack strap', 'a plastic shopping bag', 'a leather briefcase strap', 'a small shoulder purse', 'a toothpick in the mouth', 'a bandage on the cheek', 'a tattoo on the neck', 'a wristband']
const PALETTE = ['teal and beige', 'mustard and brown', 'faded red and grey', 'navy and white', 'olive and khaki', 'lilac and cream', 'orange and denim', 'forest green and tan']
const VIBE = {
  'seller-honest': 'an open, hopeful face',
  'seller-desperate': 'tired eyes and a worried brow',
  'seller-shady': 'a sideways glance and a guarded posture',
  'buyer-haggler': 'a suspicious squint',
  'buyer-collector': 'a curious, attentive look',
  'buyer-hurried': 'an impatient, restless look',
  'buyer-regular': 'a relaxed, friendly look',
  'buyer-reseller': 'a calculating smirk',
  trader: 'a lively salesman grin',
  visitor: 'a chatty, expressive face',
}

const GREET = ['Bom dia, patrão!', 'Opa, tudo certo aí?', 'Licença, posso entrar?', 'E aí, campeão!', 'Ô de casa!', 'Boa tarde, moço.', 'Fala, chefia!', 'Oi, meu bem.']
const HAPPY = ['Fechado! Negócio bom é assim.', 'Gostei de você, viu?', 'Volto semana que vem!', 'Ah, que beleza!', 'Isso que é atendimento!', 'Vou contar pra todo mundo da rua.']
const ANGRY = ['Tá de brincadeira comigo?', 'Assim não dá, moço.', 'Na Tigrão Eletro é mais barato!', 'Nunca mais piso aqui.', 'Isso é um roubo!', 'Vou embora antes que eu me irrite.']
const CATCH = {
  'seller-honest': ['Tá funcionando, juro. Pode testar.', 'Era do meu pai, cuida bem.', 'Só quero um preço justo.'],
  'seller-desperate': ['Preciso pagar a luz até sexta.', 'Faz qualquer preço, moço.', 'Não é fácil vender isso, sabe?'],
  'seller-shady': ['Não pergunta de onde veio.', 'Nota? Que nota?', 'Rapidinho que eu tô com pressa.'],
  'buyer-haggler': ['Faz por menos que eu levo dois.', 'Tá caro, hein?', 'Ali na feira tem mais barato.'],
  'buyer-collector': ['Tem com caixa original?', 'Esse modelo é de qual ano?', 'Eu pago bem se for raro.'],
  'buyer-hurried': ['Embrulha rápido, por favor.', 'Tô em horário de almoço.', 'Aceita cheque pré?'],
  'buyer-regular': ['Só passando pra dar uma olhada.', 'Chegou coisa nova?', 'Separa pra mim que eu volto.'],
  'buyer-reseller': ['Quanto sai no atacado?', 'Levo tudo se fizer preço.', 'Tenho uma banca no centro.'],
  trader: ['Troco por qualquer coisa que toque fita.', 'Faço rolo, volto troco, faço tudo.', 'Olha o que eu trouxe hoje!'],
  visitor: ['Sabia que a padaria fechou?', 'Ouvi dizer que o fiscal vem amanhã.', 'Tô só esperando o ônibus.'],
}
const BACKSTORY = [
  (n, o) => `${n} é ${o} e junta dinheiro para a festa de 15 anos da filha.`,
  (n, o) => `${n} trabalha como ${o} e sonha em abrir o próprio negócio.`,
  (n, o) => `${n} largou o emprego de ${o} depois de uma briga com o chefe e vive de rolo.`,
  (n, o) => `${n} é ${o} há vinte anos e conhece o bairro inteiro pelo nome.`,
  (n, o) => `${n} veio do interior, virou ${o} e manda dinheiro para a mãe todo mês.`,
  (n, o) => `${n} é ${o} de dia e radialista pirata de madrugada.`,
  (n, o) => `${n} perdeu tudo numa enchente e recomeçou como ${o}.`,
  (n, o) => `${n} é ${o} e coleciona qualquer coisa que tenha botão.`,
  (n, o) => `${n} é ${o} e jura que já viu o bug do milênio acontecer antes da hora.`,
  (n, o) => `${n} é ${o} e está montando um som para o carro, peça por peça.`,
  (n, o) => `${n} é ${o} e está sempre devendo alguém na rua.`,
  (n, o) => `${n} é ${o}, viúvo(a), e vem à loja mais pela conversa do que pelas compras.`,
]
const SECRETS = [
  'Deve dinheiro para o Tigrão.', 'Já foi preso por receptação, mas ninguém sabe.', 'É primo de segundo grau do Fiscal Moura.',
  'Ganhou na loteria e ninguém sabe.', 'Escreve cartas de amor para a Dona Marta.', 'Guarda um protótipo de videogame que nunca foi lançado.',
  'Vende para a Tigrão Eletro também.', 'Trabalhou com o Tio Zé na oficina antiga.', 'Está fugindo de um agiota.', 'Tem medo de aparelho com tela.',
]
const NPCS = ['tio-ze', 'dona-marta', 'fiscal-moura', 'rival-tigrao']
const BOND = ['vizinho de', 'compadre de', 'ex-sócio de', 'deve favor a', 'não suporta', 'é fã de', 'joga dominó com', 'é cliente antigo de']

const RARITY = {
  comum: { w: 60, appear: [0.6, 1] },
  incomum: { w: 25, appear: [0.3, 0.6] },
  raro: { w: 11, appear: [0.1, 0.3] },
  lendário: { w: 4, appear: [0.02, 0.08] },
}
const EXPR3 = ['neutral', 'happy', 'angry']
const EXPR5 = ['neutral', 'happy', 'angry', 'worried', 'surprised']

// ------------------------------------------------------------------ personagens à mão
const HANDMADE = [
  { name: 'Seu Nonato', gender: 'm', age: 71, role: 'trader', occupation: ['radioamador aposentado', 'knitted vest full of pockets'], rarity: 'lendário', look: 'an old man with huge headphones around the neck, thick glasses and a white mustache', story: 'Fala com o mundo pelo rádio PX desde 1968. Troca válvula por fofoca.', catch: ['Câmbio, desligo.', 'Isso aqui pega a Rússia, rapaz!'] },
  { name: 'Kelly Turbo', gender: 'f', age: 19, role: 'buyer-collector', occupation: ['campeã de fliperama', 'arcade jacket with patches (no text)'], rarity: 'raro', look: 'a teen girl with a high ponytail, a scrunchie and a chewing gum bubble', story: 'Recorde de todas as máquinas do shopping. Procura cartuchos raros.', catch: ['Tem cartucho japonês?', 'Isso é fácil, zerei com 9 anos.'] },
  { name: 'Padre Olavo', gender: 'm', age: 58, role: 'buyer-haggler', occupation: ['padre da paróquia', 'black clerical shirt with a white collar'], rarity: 'incomum', look: 'a round-faced priest with a kind smile and small round glasses', story: 'Precisa de um som para a quermesse e de um milagre no preço.', catch: ['É para a igreja, meu filho.', 'Deus vê esse desconto.'] },
  { name: 'Dr. Arnaldo', gender: 'm', age: 63, role: 'buyer-collector', occupation: ['dentista da Rua 7', 'white lab coat over a tie'], rarity: 'raro', look: 'a tall man with slicked-back grey hair and a gold watch', story: 'Coleciona câmeras e paga qualquer preço por uma que tenha caixa.', catch: ['Abre a boca... digo, a caixa.', 'Tem lente original?'] },
  { name: 'Gil do Pagode', gender: 'm', age: 34, role: 'trader', occupation: ['cavaquinista de pagode', 'flowery shirt'], rarity: 'incomum', look: 'a smiling man with a thin mustache, a gold tooth and a cavaquinho case strap', story: 'Toca todo sábado no bar do Bigode e vive trocando aparelho de som.', catch: ['Bota um pagodinho aí!', 'Isso aqui é grave de verdade.'] },
  { name: 'Irmã Dulcineia', gender: 'f', age: 66, role: 'visitor', occupation: ['freira do colégio', 'grey nun habit'], rarity: 'raro', look: 'an elderly nun with sharp eyes and a tiny smile', story: 'Sabe tudo o que acontece no bairro antes de acontecer.', catch: ['Os anjos me contaram.', 'Cuidado com o moço de boné.'] },
  { name: 'Marcinho Disquete', gender: 'm', age: 22, role: 'seller-shady', occupation: ['pirata de software', 'oversized hacker hoodie'], rarity: 'raro', look: 'a pale young man with a bowl cut, dark circles and a stack of floppy disks', story: 'Vende CD-R com 500 jogos e jura que é tudo original.', catch: ['Original, mano. Confia.', 'Tem o Windows 2000 já, quer?'] },
  { name: 'Dona Celeste', gender: 'f', age: 77, role: 'seller-honest', occupation: ['viúva de um relojoeiro', 'black dress with a brooch'], rarity: 'lendário', look: 'a tiny old lady with a white bun, pearl earrings and a velvet box', story: 'Está esvaziando a oficina do marido. Cada peça tem uma história.', catch: ['Ele consertava tudo, sabe?', 'Só vendo para quem cuidar.'] },
  { name: 'Capitão Ferraz', gender: 'm', age: 55, role: 'buyer-hurried', occupation: ['segurança de banco', 'navy security uniform'], rarity: 'incomum', look: 'a square-jawed man with a flat-top and a walkie-talkie', story: 'Ex-militar, compra pilha e lanterna como quem estoca para a guerra.', catch: ['Positivo. Embrulha.', 'Em cinco minutos eu volto.'] },
  { name: 'Babi Fofoca', gender: 'f', age: 41, role: 'visitor', occupation: ['manicure do salão da esquina', 'pink salon smock'], rarity: 'incomum', look: 'a woman with a huge permed hairdo, big hoop earrings and red nails', story: 'Faz a unha do bairro inteiro e espalha notícia mais rápido que o rádio.', catch: ['Menina, você não sabe da última!', 'Não fui eu que te contei, hein.'] },
  { name: 'Jacaré', gender: 'm', age: 38, role: 'seller-shady', occupation: ['dono de ferro-velho', 'grease-stained tank top'], rarity: 'raro', look: 'a burly man with a shaved head, a scar on the eyebrow and a crocodile tooth necklace', story: 'Fornece metade do bairro. A outra metade tem medo dele.', catch: ['Achei no lixo. Juro.', 'Paga em dinheiro vivo.'] },
  { name: 'Professor Tadeu', gender: 'm', age: 49, role: 'buyer-regular', occupation: ['professor de física', 'corduroy blazer with elbow patches'], rarity: 'incomum', look: 'a balding man with a messy beard and chalk dust on the sleeves', story: 'Usa aparelho velho para ensinar circuito aos alunos do noturno.', catch: ['Isso aqui é física pura!', 'Quanto custa o capacitor?'] },
]

// ------------------------------------------------------------------ gerador
function appearanceFor(gender, age, role) {
  const old = age >= 60
  const hairColor = old ? pick(['grey', 'white', 'salt-and-pepper', 'dyed blonde', 'dyed red']) : pick(HAIR_COLOR.filter((c) => c !== 'white'))
  const a = {
    build: pick(BUILD),
    skin: pick(SKIN),
    hair: pick(HAIR[gender]),
    hairColor,
    facialHair: gender === 'm' && chance(0.45) ? pick(FACIAL) : null,
    glasses: chance(old ? 0.55 : 0.22) ? pick(GLASSES) : null,
    accessories: pickN(ACCESSORY, int(1, 2)),
    palette: pick(PALETTE),
    vibe: VIBE[role],
    scar: chance(role === 'seller-shady' ? 0.3 : 0.05),
  }
  return a
}

function describe(c) {
  const a = c.appearance
  const who = `${c.age}-year-old ${c.gender === 'f' ? 'woman' : 'man'}`
  const parts = [
    `${a.build} ${who} with ${a.skin} skin`,
    a.hair === 'bald head' ? 'a bald head' : `${a.hairColor} ${a.hair.replace(/^a /, '')}`,
    a.facialHair,
    a.glasses,
    `wearing a ${c.outfit}`,
    ...a.accessories,
    a.scar ? 'a small scar on the cheek' : null,
    `clothes in ${a.palette}`,
    a.vibe,
  ].filter(Boolean)
  return parts.join(', ')
}

function voiceFor(role, extra = []) {
  return {
    greeting: pick(GREET),
    happy: pick(HAPPY),
    angry: pick(ANGRY),
    catchphrases: [...extra, ...pickN(CATCH[role], 2)].slice(0, 3),
  }
}

function economyFor(role, rarity) {
  const style = weighted(HAGGLE)
  const h = HAGGLE[style]
  const r = (range) => round(range[0] + rnd() * (range[1] - range[0]))
  const rich = { comum: 1, incomum: 1.4, raro: 2.2, 'lendário': 3.5 }[rarity]
  const side = ROLES[role].side
  return {
    haggleStyle: style,
    openingFactor: r(h.opening),
    floorFactor: r(h.floor),
    maxRounds: int(h.rounds[0], h.rounds[1]),
    patience: int(1, 10),
    honesty: role === 'seller-shady' ? round(rnd() * 0.35) : role === 'seller-desperate' ? round(0.5 + rnd() * 0.4) : round(0.7 + rnd() * 0.3),
    stolenChance: role === 'seller-shady' ? round(0.3 + rnd() * 0.5) : role === 'seller-desperate' ? round(rnd() * 0.08) : 0,
    budget: side === 'buyer' || side === 'both' ? { min: Math.round(int(10, 60) * rich), max: Math.round(int(120, 900) * rich) } : null,
    tipsOnHappy: chance(0.2),
    bringsFriend: chance(0.12),
  }
}

function scheduleFor() {
  const days = pickN([0, 1, 2, 3, 4, 5, 6], int(1, 3)).sort((a, b) => a - b)
  return { weekdays: days.map((d) => WEEKDAYS[d]), time: pick(TIMES), firstDay: int(1, 90), minReputation: pick([0, 0, 0, 10, 20, 35, 50, 70]) }
}

function relationshipsFor() {
  return pickN(NPCS, int(0, 2)).map((npc) => ({ with: npc, bond: pick(BOND), strength: int(1, 5) }))
}

function interestsFor(role) {
  const cats = pickN(CATEGORIES, int(1, 3))
  return {
    categories: cats,
    categoriesPt: cats.map((c) => CAT_PT[c]),
    wants: pickN(WANTS, int(1, 3)),
    avoids: chance(0.3) ? pickN(CATEGORIES.filter((c) => !cats.includes(c)), 1) : [],
    favoriteDecade: pick(['60', '70', '80', '90']),
    ...(role === 'buyer-collector' ? { collection: `Coleção de ${CAT_PT[cats[0]]} dos anos ${pick(['60', '70', '80'])}` } : {}),
  }
}

function questFor(c) {
  if (!chance(c.rarity === 'comum' ? 0.15 : 0.6)) return null
  const cat = c.interests.categories[0]
  return {
    id: `${c.id}-quest`,
    ask: `Procura ${CAT_PT[cat]} (${pick(c.interests.wants)}).`,
    category: cat,
    minRarity: pick(['common', 'uncommon', 'rare']),
    rewardMultiplier: round(1.2 + rnd() * 0.8),
    deadlineDays: int(5, 21),
    unlocksAffinity: int(5, 20),
  }
}

const used = new Set()
function uniqueId(base) {
  let id = base
  let n = 2
  while (used.has(id)) id = `${base}-${n++}`
  used.add(id)
  return id
}

function makeHandmade(h, i) {
  const id = uniqueId(`cast-${slug(h.name)}`)
  const c = {
    id,
    index: i + 1,
    handmade: true,
    name: h.name,
    nickname: null,
    gender: h.gender,
    age: h.age,
    role: h.role,
    roleLabel: ROLES[h.role].label,
    side: ROLES[h.role].side,
    rarity: h.rarity,
    occupation: h.occupation[0],
    outfit: h.occupation[1],
    neighborhood: pick(NEIGHBORHOODS),
    origin: pick(ORIGINS),
    traits: pickN(TRAITS, 3),
    appearance: { ...appearanceFor(h.gender, h.age, h.role), custom: h.look },
    economy: economyFor(h.role, h.rarity),
    interests: interestsFor(h.role),
    schedule: scheduleFor(),
    appearChance: round(RARITY[h.rarity].appear[0] + rnd() * (RARITY[h.rarity].appear[1] - RARITY[h.rarity].appear[0])),
    voice: voiceFor(h.role, h.catch),
    backstory: h.story,
    secret: chance(0.5) ? pick(SECRETS) : null,
    relationships: relationshipsFor(),
  }
  c.quest = questFor(c)
  c.expressions = c.rarity === 'lendário' ? EXPR5 : EXPR3
  c.portrait = `${h.look}, wearing a ${h.occupation[1]}, ${VIBE[h.role]}`
  return c
}

/**
 * Two people on screen can never share a name: a repeated name becomes the full name, then
 * the first name with another place nickname, then another surname. Ids never change (portraits).
 * Texts that quote the old name follow the new one.
 */
function uniqueNames(cast) {
  const used = new Set()
  for (const c of cast) {
    if (!used.has(c.name)) {
      used.add(c.name)
      continue
    }
    const first = c.fullName ? c.fullName.split(' ')[0] : c.name.split(' ')[0]
    const nicks = c.gender === 'f' ? SHOWN_NICKS_F : SHOWN_NICKS
    const options = [c.fullName, ...nicks.map((n) => `${first} ${n}`), ...LAST.map((l) => `${first} ${l}`)].filter(Boolean)
    const name = options.find((n) => !used.has(n))
    const old = c.name
    const swap = (v) => (typeof v === 'string' ? v.split(old).join(name) : Array.isArray(v) ? v.map(swap) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)])) : v)
    for (const k of Object.keys(c)) if (k !== 'id' && k !== 'fullName') c[k] = swap(c[k])
    c.name = name
    used.add(name)
  }
}

function makeGenerated(i) {
  const gender = chance(0.5) ? 'f' : 'm'
  const role = weighted(ROLES)
  const age = int(16, 82)
  const first = pick(FIRST[gender])
  const last = pick(LAST)
  const prefix = age >= 50 ? pick(NICK_PREFIX[gender]) : ''
  const legacyNick = chance(0.35) ? pick(gender === 'f' ? NICKS_F : NICKS) : null
  const nickname = legacyNick ? (gender === 'f' ? SHOWN_NICKS_F : SHOWN_NICKS)[(gender === 'f' ? NICKS_F : NICKS).indexOf(legacyNick)] : null
  const legacyName = legacyNick ? `${first} ${legacyNick}` : prefix ? `${prefix} ${first}` : `${first} ${last}`
  const name = nickname ? `${first} ${nickname}` : legacyName
  const [occupation, outfit] = pick(OCCUPATIONS)
  const rarity = weighted(RARITY)
  // The id keeps the legacy name so portraits already made keep their file names.
  const id = uniqueId(`cast-${slug(legacyName)}`)
  const c = {
    id,
    index: i + 1,
    handmade: false,
    name,
    fullName: `${first} ${last}`,
    nickname,
    gender,
    age,
    role,
    roleLabel: ROLES[role].label,
    side: ROLES[role].side,
    rarity,
    occupation,
    outfit,
    neighborhood: pick(NEIGHBORHOODS),
    origin: pick(ORIGINS),
    traits: pickN(TRAITS, int(2, 3)),
    appearance: appearanceFor(gender, age, role),
    economy: economyFor(role, rarity),
    interests: interestsFor(role),
    schedule: scheduleFor(),
    appearChance: round(RARITY[rarity].appear[0] + rnd() * (RARITY[rarity].appear[1] - RARITY[rarity].appear[0])),
    voice: voiceFor(role),
    backstory: pick(BACKSTORY)(name, occupation),
    secret: chance(rarity === 'comum' ? 0.1 : 0.4) ? pick(SECRETS) : null,
    relationships: relationshipsFor(),
  }
  c.quest = questFor(c)
  c.expressions = rarity === 'lendário' ? EXPR5 : EXPR3
  c.portrait = describe(c)
  return c
}

export function buildCast(count = COUNT) {
  s = SEED >>> 0
  used.clear()
  const cast = HANDMADE.map(makeHandmade)
  for (let i = cast.length; i < count; i++) cast.push(makeGenerated(i))
  return cast
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const cast = buildCast()
  uniqueNames(cast)
  const stats = (k) => cast.reduce((m, c) => ((m[c[k]] = (m[c[k]] ?? 0) + 1), m), {})
  const out = {
    version: 1,
    seed: SEED,
    generated: 'node art/build-cast.mjs',
    count: cast.length,
    stats: { roles: stats('role'), rarity: stats('rarity'), gender: stats('gender') },
    cast,
  }
  await writeFile(path.join(ROOT, 'art', 'cast.json'), `${JSON.stringify(out, null, 2)}\n`, 'utf8')
  // Versão enxuta para o jogo (só o que a interface mostra).
  const game = cast.map((c) => ({
    id: c.id, name: c.name, gender: c.gender, age: c.age, role: c.role, rarity: c.rarity, occupation: c.occupation,
    neighborhood: c.neighborhood, traits: c.traits, voice: c.voice, backstory: c.backstory, expressions: c.expressions,
  }))
  await writeFile(path.join(ROOT, 'src', 'data', 'cast.json'), `${JSON.stringify(game)}\n`, 'utf8')
  console.log(`cast.json: ${cast.length} personagens`, out.stats)
}
