import { useEffect, useState } from 'react'
import { onGameEvent } from '../store/events'

type Note = { readonly id: number; readonly text: string; readonly kind: 'manual' | 'auto' | 'load' }

/** Small cozy note in the corner: "Jogo salvo", a quiet "salvando" on autosave, "Carregando". */
export function SaveIndicator() {
  const [note, setNote] = useState<Note | null>(null)
  useEffect(
    () =>
      onGameEvent((e) => {
        let n: Note | null = null
        const id = Date.now()
        if (e.type === 'save') n = e.manual ? { id, text: 'Jogo salvo ✓', kind: 'manual' } : { id, text: 'salvando…', kind: 'auto' }
        else if (e.type === 'load') n = { id, text: 'Carregando seu jogo…', kind: 'load' }
        if (!n) return
        setNote(n)
        const ms = n.kind === 'auto' ? 1400 : 2400
        window.setTimeout(() => setNote((cur) => (cur?.id === id ? null : cur)), ms)
      }),
    [],
  )
  if (!note) return null
  return (
    <div className={`saveind saveind--${note.kind}`} role="status">
      <span className="saveind__dot" aria-hidden="true" />
      {note.text}
    </div>
  )
}
