import { useState } from 'react'

/** Page state that stays valid when the list shrinks (a buyer leaves, an order is delivered). */
export function usePage(count: number, perPage: number): { page: number; pages: number; setPage: (p: number) => void; slice: <T>(list: readonly T[]) => readonly T[] } {
  const pages = Math.max(1, Math.ceil(count / perPage))
  const [raw, setPage] = useState(0)
  const page = Math.min(raw, pages - 1)
  return { page, pages, setPage, slice: (list) => list.slice(page * perPage, page * perPage + perPage) }
}
