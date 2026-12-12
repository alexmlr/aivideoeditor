// Falas mantidas (não cortadas) com o trecho de cada uma: a base da coluna de mídias do roteiro na visão Pool.
import { keptGroups } from '../core/trechos'
import type { Fala, Fonte, ItemRoteiro } from '../core/tipos'

/** Trecho mantido de cada fala (tempo T), na ordem do roteiro. */
export function falasMantidas(items: ItemRoteiro[], fontes: Fonte[], fps?: number): { i: number; uid: number; a: number; b: number }[] {
  const falas: { i: number; uid: number; a: number; b: number }[] = []
  items.forEach((it, i) => {
    if (it.type !== 'row' || it.cut || it.start == null || it.uid == null) return
    const g = keptGroups(it as Fala, fontes, fps)
    if (g.length) falas.push({ i, uid: it.uid, a: g[0].s, b: g[g.length - 1].e })
  })
  return falas
}
