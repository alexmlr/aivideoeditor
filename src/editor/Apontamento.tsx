// O que a comparação com o roteiro apontou, no meio das falas: dentro da fala que mudou ou, no que faltou gravar, entre duas
// falas (`fora`). O sinal é o mesmo do parecer, em "Comparar com o seu roteiro". Se o roteiro eram só os tópicos, o ponto é sobre um assunto.
import { useMemo } from 'react'
import { topicosDo } from '../core/roteiroTopicos'
import type { PontoComparacao } from '../core/validacao'
import { Traco } from './ControleVoz'
import { useEditor } from './store'

export const SINAL_PONTO: Record<PontoComparacao['tipo'], string> = {
  faltou: 'M6 12h12',
  diverge: 'M6.5 9.2h11M6.5 14.8h11M15.2 5.4L8.8 18.6',
  a_mais: 'M6 12h12M12 6v12',
}
const NOME: Record<PontoComparacao['tipo'], [texto: string, topicos: string]> = {
  faltou: ['Faltou gravar', 'Assunto que faltou'],
  diverge: ['Diferente do roteiro', 'Assunto pela metade'],
  a_mais: ['Não está no roteiro', 'Fora dos tópicos'],
}

export function Apontamento({ c, fora }: { c: PontoComparacao; fora?: boolean }) {
  const usado = useEditor((s) => s.roteiroUsado)
  const topicos = useMemo(() => !!topicosDo(usado), [usado])
  return (
    <div className={'apont' + (fora ? ' fora' : '')}>
      <i>
        <Traco d={SINAL_PONTO[c.tipo]} />
      </i>
      <div>
        <b>{NOME[c.tipo][topicos ? 1 : 0]}</b>
        {!fora && c.tipo === 'diverge' && !topicos && 'Roteiro: '}
        {fora ? c.roteiro || c.gravado : <q>{c.tipo === 'diverge' ? c.roteiro : c.gravado}</q>}
        <small>{c.explicacao}</small>
      </div>
    </div>
  )
}
