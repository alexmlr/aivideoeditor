// O que a comparação com o roteiro apontou, no meio das falas: dentro da fala que mudou ou, no que faltou gravar, entre duas
// falas (`fora`). O sinal é o mesmo do cartão em "Comparar com o roteiro".
import type { PontoComparacao } from '../core/validacao'
import { Traco } from './ControleVoz'

const TIPO: Record<PontoComparacao['tipo'], [nome: string, sinal: string]> = {
  faltou: ['Faltou gravar', 'M6 12h12'],
  diverge: ['Diferente do roteiro', 'M6.5 9.2h11M6.5 14.8h11M15.2 5.4L8.8 18.6'],
  a_mais: ['Não está no roteiro', 'M6 12h12M12 6v12'],
}

export function Apontamento({ c, fora }: { c: PontoComparacao; fora?: boolean }) {
  const [nome, sinal] = TIPO[c.tipo]
  return (
    <div className={'apont' + (fora ? ' fora' : '')}>
      <i>
        <Traco d={sinal} />
      </i>
      <div>
        <b>{nome}</b>
        {!fora && c.tipo === 'diverge' && 'Roteiro: '}
        {fora ? c.roteiro || c.gravado : <q>{c.tipo === 'diverge' ? c.roteiro : c.gravado}</q>}
        <small>{c.explicacao}</small>
      </div>
    </div>
  )
}
