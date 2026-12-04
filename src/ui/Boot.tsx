import { useCallback, useEffect, useState } from 'react'
import { play, setBooting } from '../audio'
import { useSettings } from '../store/settings'

/**
 * Console-style boot, before the title: legal small print, the studio logo, the health warning
 * and the save notice. Tap/click/key goes to the next card, Esc skips all. Every page load.
 */
const STEPS = ['legal', 'studio', 'health', 'save'] as const
type Step = (typeof STEPS)[number]
const DURATION: Record<Step, number> = { legal: 4600, studio: 4400, health: 6000, save: 4400 }
function Card({ step }: { readonly step: Step }) {
  if (step === 'legal')
    return (
      <div className="boot__card boot__legal">
        <p className="boot__tm">SECOND HAND™</p>
        <p>SECOND HAND e o logotipo SECOND HAND são marcas registradas® de VOID STUDIOS.</p>
        <p>© 1999 VOID STUDIOS. Todos os direitos reservados.</p>
        <p>Distribuído sob licença por GARAGEM DO TIO ZÉ COMÉRCIO DE ELETRÔNICOS LTDA.™</p>
        <p>Todos os personagens, lojas, aparelhos e marcas deste jogo são fictícios. Qualquer semelhança com pessoas ou produtos reais é mera coincidência.</p>
        <p>Fontes licenciadas sob a SIL Open Font License 1.1.</p>
        <p>Uso exclusivo na região NTSC-BR. A cópia, locação ou exibição pública não autorizada deste software é proibida por lei.</p>
      </div>
    )
  if (step === 'studio')
    return (
      <div className="boot__card boot__studio" aria-label="VOID STUDIOS">
        <span className="void__ring" aria-hidden="true">
          <i />
        </span>
        <p className="void__name">VOID</p>
        <p className="void__sub">S T U D I O S</p>
        <p className="void__presents">apresenta</p>
      </div>
    )
  if (step === 'health')
    return (
      <div className="boot__card boot__warn">
        <p className="boot__head">⚠ AVISO DE SAÚDE ⚠</p>
        <p>
          Algumas pessoas podem ter crises epilépticas ao ver luzes piscando ou certos padrões de imagem, mesmo sem nunca ter tido uma crise antes.
        </p>
        <p>Se sentir tontura, visão alterada, espasmos ou desorientação, pare de jogar na hora e procure um médico.</p>
        <p>Jogue em lugar iluminado, a uma distância confortável da tela, e descanse 15 minutos a cada hora.</p>
      </div>
    )
  return (
    <div className="boot__card boot__warn">
      <span className="boot__card-icon" aria-hidden="true" />
      <p className="boot__head">GRAVAÇÃO AUTOMÁTICA</p>
      <p>Este jogo grava o progresso sozinho, no próprio navegador.</p>
      <p>Não feche a página enquanto o indicador de gravação estiver piscando no canto da tela.</p>
    </div>
  )
}

export function BootScreens({ onDone }: { readonly onDone: () => void }) {
  const [i, setI] = useState(0)
  const next = useCallback(() => setI((n) => n + 1), [])
  const step = STEPS[i]
  const setBoot = useSettings((s) => s.setBoot)

  useEffect(() => {
    setBooting(true)
    return () => setBooting(false)
  }, [])

  useEffect(() => {
    if (!step) {
      onDone()
      return
    }
    // A little later, so the tap that got here has already unlocked the audio.
    const chime = step === 'studio' ? setTimeout(() => play('boot'), 150) : undefined
    const t = setTimeout(next, DURATION[step])
    return () => {
      clearTimeout(t)
      if (chime) clearTimeout(chime)
    }
  }, [step, next, onDone])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => (e.key === 'Escape' ? setI(STEPS.length) : next())
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next])

  if (!step) return null
  return (
    <div className="boot" onPointerDown={next} role="presentation">
      <div key={step} className={`boot__screen boot--${step}`}>
        <Card step={step} />
      </div>
      <p className="boot__skip">
        toque para avançar · Esc pula tudo ·{' '}
        <button
          type="button"
          className="boot__never"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            setBoot(false)
            setI(STEPS.length)
          }}
        >
          não mostrar mais
        </button>
      </p>
    </div>
  )
}
