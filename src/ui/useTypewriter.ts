import { useEffect, useState } from 'react'
import { play } from '../audio/engine'

/** Reveals `text` letter by letter with a soft tick. `skip()` shows everything at once. */
export function useTypewriter(text: string, speed = 2): { shown: string; done: boolean; skip: () => void } {
  const [state, setState] = useState({ text: '', count: 0 })
  // A new text starts again from zero without needing a reset effect.
  const count = state.text === text ? state.count : 0
  useEffect(() => {
    const id = window.setInterval(() => {
      setState((prev) => {
        const c = prev.text === text ? prev.count : 0
        if (c >= text.length) return prev
        if (c % 2 === 0) play('type')
        return { text, count: Math.min(text.length, c + speed) }
      })
    }, 32)
    return () => clearInterval(id)
  }, [text, speed])
  return { shown: text.slice(0, count), done: count >= text.length, skip: () => setState({ text, count: text.length }) }
}
