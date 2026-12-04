import { BUILD, BUILD_DATE, CHANNEL, PRODUCT_ID, VERSION } from './buildInfo'

/** Corner marks of a pre-release build: product id, version, build and date. */
export function BuildStamp() {
  return (
    <div className="stamp" aria-hidden="true">
      <span className="stamp__corner stamp__corner--tl">ALPHA · VERSÃO NÃO FINAL</span>
      <span className="stamp__corner stamp__corner--bl">
        {PRODUCT_ID} · pt-BR · canal {CHANNEL}
      </span>
      <span className="stamp__corner stamp__corner--br">
        Second Hand v{VERSION} · build {BUILD} · {BUILD_DATE}
      </span>
    </div>
  )
}
