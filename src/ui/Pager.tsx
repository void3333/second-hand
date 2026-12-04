/** "◀ 1 de 3 ▶": the game never scrolls, long lists turn pages instead. */
export function PagerBar({ page, pages, onPage, label }: { readonly page: number; readonly pages: number; readonly onPage: (p: number) => void; readonly label: string }) {
  if (pages <= 1) return null
  return (
    <div className="pager" role="navigation" aria-label={label}>
      <button type="button" className="btn btn--small pager__btn" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Anterior">
        ◀
      </button>
      <span className="pager__text">
        {label} {page + 1} de {pages}
      </span>
      <button type="button" className="btn btn--small pager__btn" disabled={page >= pages - 1} onClick={() => onPage(page + 1)} aria-label="Próximo">
        ▶
      </button>
    </div>
  )
}
