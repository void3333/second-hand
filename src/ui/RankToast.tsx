import { useEffect, useState } from 'react'
import { RANKS } from '../sim'
import { onGameEvent } from '../store/events'

/** "Novo posto!" card with what the new rank gives. Shows for a few seconds, never blocks clicks. */
export function RankToast() {
  const [rank, setRank] = useState<number | null>(null)
  useEffect(
    () =>
      onGameEvent((e) => {
        if (e.type !== 'rankup') return
        setRank(e.rank)
        window.setTimeout(() => setRank((r) => (r === e.rank ? null : r)), 4800)
      }),
    [],
  )
  const info = rank === null ? null : RANKS[rank]
  if (!info) return null
  return (
    <div className="rankup" role="status">
      <small>Novo posto!</small>
      <b>{info.name}</b>
      <span>{info.perk}</span>
    </div>
  )
}
