import { useEffect, useState } from 'react'
import { LATE_FEE, letterAction, pendingLetters } from '../sim'
import type { Letter } from '../sim'
import { play } from '../audio'
import { useGameStore } from '../store/gameStore'
import { formatMoney } from './format'

const KIND: Readonly<Record<Letter['kind'], { readonly icon: string; readonly label: string }>> = {
  personal: { icon: '✉️', label: 'Carta' },
  collection: { icon: '🧾', label: 'Cobrança' },
  bill: { icon: '📄', label: 'Boleto' },
  'order-payment': { icon: '💵', label: 'Pagamento' },
  ad: { icon: '📰', label: 'Propaganda' },
  'uncle-note': { icon: '📝', label: 'Recado do Tio Zé' },
  parcel: { icon: '📦', label: 'Pacote' },
  mystery: { icon: '🕯', label: 'Carta misteriosa' },
  chain: { icon: '🔖', label: 'História' },
}

const PER_PAGE = 6
/** Stable empty list (a new [] in a selector would re-render forever). */
const NO_LETTERS: readonly Letter[] = []

/** The button for the bottom bar: a mailbox with a ringing bell while letters wait. */
export function MailButton({ className = 'btn btn--small' }: { readonly className?: string }) {
  const waiting = useGameStore((s) => pendingLetters(s.game))
  const setModal = useGameStore((s) => s.setModal)
  return (
    <button type="button" className={`${className} mailbtn${waiting > 0 ? ' mailbtn--new' : ''}`} onClick={() => setModal('mail')} data-tip={waiting > 0 ? `${waiting} carta(s) esperando` : 'Correio'}>
      📬 Correio
      {waiting > 0 && <span className="mailbtn__new"><span className="bell" aria-hidden="true">🔔</span>{waiting}</span>}
    </button>
  )
}

function actionLabel(l: Letter): string {
  const a = letterAction(l)
  if (a === 'pay') return `Pagar ${formatMoney(-(l.money ?? 0))}`
  if (a === 'collect') return `Receber ${formatMoney(l.money ?? 0)}`
  if (a === 'open') return l.item?.strange ? 'Abrir o pacote estranho' : 'Abrir o pacote'
  if (l.reward) return 'Ler o fim da história'
  return 'Lido'
}

/**
 * The mailbox: envelopes on the left (a page at a time, never a scrollbar), the open letter on
 * paper on the right, with what it asks of you. Unpaid bills cost 50% more tomorrow.
 */
export function MailModal() {
  const modal = useGameStore((s) => s.modal)
  const setModal = useGameStore((s) => s.setModal)
  const inbox = useGameStore((s) => s.game.inbox) ?? NO_LETTERS
  const day = useGameStore((s) => s.game.day)
  const openLetter = useGameStore((s) => s.openLetter)
  const [pick, setPick] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const open = modal === 'mail'

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModal(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setModal])

  if (!open) return null
  // Waiting letters first, then the ones already handled; newest first inside each group.
  const list = [...inbox].sort((a, b) => Number(a.done) - Number(b.done) || b.day - a.day)
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE))
  const pg = Math.min(page, pages - 1)
  const shown = list.slice(pg * PER_PAGE, pg * PER_PAGE + PER_PAGE)
  const current = list.find((l) => l.id === pick) ?? list.find((l) => !l.done) ?? list[0]
  const unpaid = list.filter((l) => !l.done && letterAction(l) === 'pay')

  return (
    <div className="mailbox" role="dialog" aria-modal="true" aria-label="Correio">
      <section className="mailbox__desk">
        <header className="mailbox__head">
          <h2>📬 Correio · dia {day}</h2>
          {unpaid.length > 0 && <span className="mailbox__warn">⚠ {unpaid.length} conta(s) para pagar: amanhã vem com {Math.round(LATE_FEE * 100)}% de multa</span>}
          <button type="button" className="btn btn--small mailbox__close" onClick={() => setModal(null)}>Fechar (Esc)</button>
        </header>
        {list.length === 0 ? (
          <p className="mailbox__empty">Caixa vazia. O carteiro passa toda manhã.</p>
        ) : (
          <div className="mailbox__body">
            <ul className="mailbox__list">
              {shown.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    className={`envelope envelope--${l.kind}${l.done ? ' envelope--done' : ''}${current?.id === l.id ? ' envelope--on' : ''}`}
                    onClick={() => {
                      setPick(l.id)
                      play('page')
                    }}
                    data-nosfx
                  >
                    <span className="envelope__icon" aria-hidden="true">{KIND[l.kind].icon}</span>
                    <span className="envelope__text">
                      <b>{l.subject}</b>
                      <small>{KIND[l.kind].label} · {l.from}{l.day < day ? ' · ontem' : ''}</small>
                    </span>
                    {!l.done && <span className="envelope__dot" aria-label="não lida" />}
                  </button>
                </li>
              ))}
              {pages > 1 && (
                <li className="mailbox__pager">
                  <button type="button" className="btn btn--small" disabled={pg === 0} onClick={() => setPage(pg - 1)}>◀</button>
                  <span>{pg + 1}/{pages}</span>
                  <button type="button" className="btn btn--small" disabled={pg >= pages - 1} onClick={() => setPage(pg + 1)}>▶</button>
                </li>
              )}
            </ul>
            {current && (
              <article key={current.id} className={`letter letter--${current.kind}${current.done ? ' letter--done' : ''}`}>
                <p className="letter__from">{KIND[current.kind].icon} {KIND[current.kind].label} · de <b>{current.from}</b></p>
                {current.chainTitle && (
                  <p className="letter__chain">“{current.chainTitle}” · capítulo {current.chainStep} de {current.chainLength}</p>
                )}
                <h3 className="letter__subject">{current.subject}</h3>
                <p className="letter__body">{current.body}</p>
                {current.money !== undefined && (
                  <p className={`letter__money letter__money--${current.money < 0 ? 'out' : 'in'}`}>{current.money < 0 ? 'Valor a pagar' : 'Valor a receber'}: <b>{formatMoney(Math.abs(current.money))}</b></p>
                )}
                {current.item && !current.done && <p className="letter__parcel">Tem algo dentro… {current.item.strange ? 'e faz um barulho estranho.' : 'bem embalado.'}</p>}
                <div className="letter__actions">
                  {current.done ? (
                    <span className="letter__stamp">{letterAction(current) === 'pay' ? 'PAGO' : letterAction(current) === 'collect' ? 'RECEBIDO' : letterAction(current) === 'open' ? 'ABERTO' : 'LIDO'}</span>
                  ) : (
                    <button type="button" className={`btn${letterAction(current) === 'read' ? '' : ' btn--primary'}`} onClick={() => openLetter(current.id)}>
                      {actionLabel(current)}
                    </button>
                  )}
                </div>
              </article>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
