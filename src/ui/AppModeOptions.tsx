import { useSettings } from '../store/settings'
import { canFullscreen, enterFullscreen, exitFullscreen, installApp, isAppMode, isIos, useApp } from './fullscreen'

/** Options > Tela: full screen on/off and "Instalar app" (or the iPad hint). */
export function AppModeOptions() {
  const auto = useSettings((s) => s.fullscreen)
  const setAuto = useSettings((s) => s.setFullscreen)
  const canInstall = useApp((s) => s.canInstall)
  const full = useApp((s) => s.fullscreen)
  const app = isAppMode()
  const haptics = useSettings((s) => s.haptics)
  const setHaptics = useSettings((s) => s.setHaptics)
  return (
    <>
      <div className="opt__choices" role="radiogroup" aria-label="Tela cheia">
        {([true, false] as const).map((on) => (
          <button
            key={String(on)}
            type="button"
            role="radio"
            aria-checked={auto === on}
            className={`btn btn--small${auto === on ? ' btn--primary' : ''}`}
            onClick={() => {
              setAuto(on)
              void (on ? enterFullscreen() : exitFullscreen())
            }}
          >
            {on ? 'Tela cheia sempre' : 'Janela'}
          </button>
        ))}
      </div>
      <p className="small">
        {app ? 'Rodando como app instalado.' : full ? 'Em tela cheia agora.' : canFullscreen() ? 'Entra em tela cheia no próximo toque.' : 'Este navegador não deixa usar tela cheia; instale como app.'}
      </p>
      <InstallButton />
      <div className="opt__choices" role="radiogroup" aria-label="Vibração">
        {([true, false] as const).map((on) => (
          <button key={String(on)} type="button" role="radio" aria-checked={haptics === on} className={`btn btn--small${haptics === on ? ' btn--primary' : ''}`} onClick={() => setHaptics(on)}>
            {on ? 'Vibração ligada' : 'Sem vibração'}
          </button>
        ))}
      </div>
      <p className="small">Vibra nos grandes momentos (venda, achado), em celulares e tablets que suportam.</p>
      {!app && !canInstall && isIos() && <p className="small">No iPad: toque em Compartilhar ⬆ e depois em "Adicionar à Tela de Início". O jogo abre como app, sem barras.</p>}
    </>
  )
}

/** "Instalar app" when the browser offers it (Chrome, Edge, Android). */
export function InstallButton({ className = 'btn btn--small' }: { readonly className?: string }) {
  const canInstall = useApp((s) => s.canInstall)
  if (!canInstall || isAppMode()) return null
  return (
    <button type="button" className={className} onClick={() => void installApp()}>
      ⬇ Instalar app
    </button>
  )
}
