// Desfazer e refazer: na linha do título das etapas (da Decupagem em diante), no meio da tela.
import { desfazer, refazer, usePodeDesfazer, usePodeRefazer } from './historico'

export function BotoesHistorico() {
  const podeD = usePodeDesfazer()
  const podeR = usePodeRefazer()
  return (
    <div className="hist" role="group" aria-label="Desfazer e refazer">
      <button type="button" disabled={!podeD} onClick={desfazer} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
        Desfazer
      </button>
      <button type="button" disabled={!podeR} onClick={refazer} title="Refazer (Ctrl+Shift+Z)" aria-label="Refazer">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 14l5-5-5-5" />
          <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
        </svg>
        Refazer
      </button>
    </div>
  )
}
