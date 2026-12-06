// O que está tocando agora na prévia: a fala (índice no roteiro) e a palavra sob a agulha.
// Fica num estado separado para só a fala que muda ser redesenhada.
import { useMemo } from 'react'
import { create } from 'zustand'
import { calcRanges, FPS_PADRAO } from '../core/trechos'
import { useEditor } from './store'

export const useAgora = create<{ fala: number; palavra: number }>(() => ({ fala: -1, palavra: -1 }))

/** Roteiro, partes e os trechos mantidos (recalculados a cada edição). */
export function useTrechos() {
  const items = useEditor((s) => s.items)
  const fontes = useEditor((s) => s.fontes)
  const fps = fontes[0]?.fps || FPS_PADRAO
  const { ranges, edDur } = useMemo(() => calcRanges(items, fontes, fps), [items, fontes, fps])
  return { items, fontes, fps, ranges, edDur }
}

/** Os mesmos dados, fora do React (handlers que rodam depois de uma edição e o laço do Motion, a cada quadro). */
let ult: { items: unknown; fontes: unknown; r: ReturnType<typeof calcRanges> } | null = null
export function trechosAgora() {
  const { items, fontes } = useEditor.getState()
  const fps = fontes[0]?.fps || FPS_PADRAO
  // o roteiro e as partes são imutáveis: enquanto forem os mesmos, os trechos também são
  if (!ult || ult.items !== items || ult.fontes !== fontes) ult = { items, fontes, r: calcRanges(items, fontes, fps) }
  return { items, fontes, fps, ...ult.r }
}
