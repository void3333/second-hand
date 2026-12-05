/** Opening sequence shown once after "Novo jogo". Text is pt-BR; {meta} is filled with the year goal. */
export interface IntroSlide {
  /** Scene file under public/assets/scenes (without .png). */
  readonly scene: string
  /** Who talks. Without a speaker it is the narrator. */
  readonly speaker?: string
  /** Character file under public/assets/characters (without .png). */
  readonly portrait?: string
  readonly text: string
}

export const INTRO: readonly IntroSlide[] = [
  {
    scene: 'title-key-art',
    text: 'Setembro de 1999. Em cada casa do bairro tem um aparelho velho guardado no fundo do armário. Alguns valem dinheiro. Outros só parecem valer.',
  },
  {
    scene: 'garage-day',
    speaker: 'Tio Zé',
    portrait: 'tio-ze-neutral',
    text: 'Fala, chefe! Essa garagem é minha, mas o movimento anda fraco. Te cedo o espaço: você compra barato, confere, vende caro e me paga o aluguel.',
  },
  {
    scene: 'garage-day',
    speaker: 'Tio Zé',
    portrait: 'tio-ze-worried',
    text: 'Mas abre o olho. Tem aparelho com defeito escondido, falsificação bem-feita e tem vendedor que jura que o troço é dele... e provavelmente não é. Se a polícia der as caras, eu nunca vi você.',
  },
  {
    scene: 'garage-day',
    speaker: 'Tio Zé',
    portrait: 'tio-ze-happy',
    text: 'Você começa com R$ 500. Até 31 de dezembro, junte {meta} entre caixa e estoque numa loja de verdade. Ficar parado na garagem não basta. Aluguel toda semana, e eu só perdoo um atraso.',
  },
  {
    scene: 'title-key-art',
    text: 'A porta de aço sobe. O primeiro vendedor já está esperando no balcão.',
  },
]
