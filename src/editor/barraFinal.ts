// A IA trabalhando na Finalização: o que a barra do alto mostra, e como está cada aba de "Prepare a publicação".
import type { AbaPublicar } from './abaPublicar'
import { useClipes } from './clipes'
import { useDublagens } from './dubEstado'
import { useDublar } from './dublagem'
import { useBarraLeg } from './legendasIA'
import { useTraducoes } from './legendasIdiomas'
import { useMiniaturas } from './miniatura'
import { usePublicar } from './publicar'

export function useBarraFinal(): { txt: string; pct: number } | null {
  const dub = useDublar((s) => s.indo)
  const cortes = useClipes((s) => s.indo)
  const textos = usePublicar((s) => s.indo)
  const capa = useMiniaturas((s) => (s.indo?.como === 'ia' ? s.indo.pct : null))
  const leg = useBarraLeg()
  if (dub) return dub
  if (cortes != null) return { txt: 'A Zivo IA está escolhendo os melhores momentos…', pct: cortes }
  if (textos != null) return { txt: 'A Zivo IA está escrevendo os textos…', pct: textos }
  if (capa != null) return { txt: 'A Zivo IA está criando a miniatura…', pct: capa }
  return leg
}

/** O andamento de cada aba (0 a 1; null = parada) e se já há algo pronto nela. */
export function useEstadoPublicar(): Record<AbaPublicar, { pct: number | null; tem: boolean }> {
  const capas = useMiniaturas()
  const clipes = useClipes()
  const textos = usePublicar()
  const dub = useDublar((s) => s.indo)
  const dubs = useDublagens((s) => s.lista.length)
  const trads = useTraducoes((s) => s.lista.length)
  const leg = useBarraLeg()
  return {
    miniatura: { pct: capas.indo?.pct ?? null, tem: capas.lista.length > 0 },
    cortes: { pct: clipes.indo, tem: clipes.lista.length > 0 },
    textos: { pct: textos.indo, tem: !!textos.r },
    idiomas: { pct: (dub ?? leg)?.pct ?? null, tem: dubs + trads > 0 },
  }
}
