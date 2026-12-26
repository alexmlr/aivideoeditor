// O "fechar" das janelas flutuantes.
import { Traco } from './ControleVoz'

export function BotaoFechar({ aoClicar, dica = 'Fechar' }: { aoClicar: () => void; dica?: string }) {
  return (
    <button type="button" className="trx" aria-label={dica} title={dica} onClick={aoClicar}>
      <Traco d="M7 7l10 10M17 7L7 17" />
    </button>
  )
}
