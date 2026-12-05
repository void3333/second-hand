import { DETECTED_TIER, useSettings } from '../store/settings'
import type { QualitySetting, Tier } from '../store/settings'
import { Modal } from './Modals'
import { AppModeOptions } from './AppModeOptions'

const TIER_LABEL: Record<Tier, string> = { low: 'baixa', medium: 'média', high: 'alta' }

const QUALITY_OPTIONS: readonly { readonly value: QualitySetting; readonly label: string; readonly hint: string }[] = [
  { value: 'auto', label: 'Automática', hint: 'Escolhe pelo aparelho e baixa sozinha se ficar lento.' },
  { value: 'high', label: 'Alta', hint: 'Shader no cenário, partículas e animações.' },
  { value: 'medium', label: 'Média', hint: 'Cenário estático com efeito leve e menos partículas.' },
  { value: 'low', label: 'Baixa', hint: 'Sem shader, sem partículas, sem animações. Para tablets antigos.' },
]

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="opt__row">
      <span className="opt__label">{label}</span>
      <input
        className="dial__range opt__range"
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(value * 100)}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
      />
      <span className="opt__value">{Math.round(value * 100)}%</span>
    </label>
  )
}

/** Sound and quality options. Reachable from the title and from the game. */
export function OptionsModal() {
  const open = useSettings((s) => s.open)
  const setOpen = useSettings((s) => s.setOpen)
  const music = useSettings((s) => s.music)
  const sfx = useSettings((s) => s.sfx)
  const ambient = useSettings((s) => s.ambient)
  const setAmbient = useSettings((s) => s.setAmbient)
  const quality = useSettings((s) => s.quality)
  const tier = useSettings((s) => s.tier)
  const setMusic = useSettings((s) => s.setMusic)
  const setSfx = useSettings((s) => s.setSfx)
  const setQuality = useSettings((s) => s.setQuality)
  const crt = useSettings((s) => s.crt)
  const setCrt = useSettings((s) => s.setCrt)
  const boot = useSettings((s) => s.boot)
  const setBoot = useSettings((s) => s.setBoot)
  if (!open) return null

  return (
    <Modal title="Opções" onClose={() => setOpen(false)}>
      <h3>Som</h3>
      <Slider label="Música" value={music} onChange={setMusic} />
      <Slider label="Efeitos" value={sfx} onChange={setSfx} />
      <Slider label="Ambiente" value={ambient} onChange={setAmbient} />
      <h3>Qualidade gráfica</h3>
      <div className="opt__choices" role="radiogroup" aria-label="Qualidade gráfica">
        {QUALITY_OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={quality === o.value}
            className={`btn btn--small${quality === o.value ? ' btn--primary' : ''}`}
            onClick={() => setQuality(o.value)}
            title={o.hint}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="small">
        {QUALITY_OPTIONS.find((o) => o.value === quality)?.hint} Agora: <b>{TIER_LABEL[tier]}</b>
        {quality === 'auto' ? ` (aparelho: ${TIER_LABEL[DETECTED_TIER]})` : ''}.
      </p>
      <h3>Tela</h3>
      <div className="opt__choices" role="radiogroup" aria-label="Filtro CRT">
        {([true, false] as const).map((on) => (
          <button key={String(on)} type="button" role="radio" aria-checked={crt === on} className={`btn btn--small${crt === on ? ' btn--primary' : ''}`} onClick={() => setCrt(on)}>
            {on ? 'Ligado' : 'Desligado'}
          </button>
        ))}
      </div>
      <p className="small">Filtro CRT: linhas de varredura e cantos escuros de TV de tubo.</p>
      <div className="opt__choices" role="radiogroup" aria-label="Abertura">
        {([true, false] as const).map((on) => (
          <button key={String(on)} type="button" role="radio" aria-checked={boot === on} className={`btn btn--small${boot === on ? ' btn--primary' : ''}`} onClick={() => setBoot(on)}>
            {on ? 'Mostrar abertura' : 'Pular abertura'}
          </button>
        ))}
      </div>
      <p className="small">Abertura: marca registrada, VOID STUDIOS e avisos, a cada vez que o jogo carrega.</p>
      <AppModeOptions />
      <div className="button-row">
        <button type="button" className="btn btn--primary" onClick={() => setOpen(false)}>
          Fechar
        </button>
      </div>
    </Modal>
  )
}
