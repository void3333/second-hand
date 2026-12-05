import { useGameStore } from '../store/gameStore'
import type { TalkTarget } from '../store/gameStore'

/**
 * "Conversar": opens a conversation with this resident (once a day each). What they say can
 * change the deal on the table, bring a gift or come back days later.
 */
export function TalkButton({ target, residentId }: { readonly target: TalkTarget; readonly residentId?: string }) {
  const talked = useGameStore((s) => (residentId ? s.story.talked?.[residentId] === s.game.day : false))
  const chatWith = useGameStore((s) => s.chatWith)
  return (
    <button
      type="button"
      className="btn btn--small talk-btn"
      disabled={talked}
      title={talked ? 'Vocês já conversaram hoje.' : 'Puxar conversa: o que ele contar pode mudar o negócio.'}
      onClick={(e) => {
        e.stopPropagation()
        e.preventDefault()
        chatWith(target)
      }}
    >
      {talked ? 'Já conversaram' : 'Conversar'}
    </button>
  )
}
