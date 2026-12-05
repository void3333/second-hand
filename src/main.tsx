import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startAudio } from './audio'
import { startFullscreenWatch } from './ui/fullscreen'

startAudio()
startFullscreenWatch()

// Dev only: lets the headless screenshot script drive the real store (never in the build).
if (import.meta.env.DEV) {
  void Promise.all([import('./store/gameStore'), import('./sim'), import('./store/catalog')]).then(([store, sim, catalog]) => {
    ;(window as unknown as { __sh: unknown }).__sh = { store: store.useGameStore, sim, catalog }
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
