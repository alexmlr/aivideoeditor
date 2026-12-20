// A fala sob a agulha (a que fica acesa no roteiro).
import { emRange } from '../core/trechos'
import type { Fala, Intervalo, ItemRoteiro } from '../core/tipos'

/** Índice da fala no tempo T (-1 = nenhuma). O trecho mantido costuma começar um instante antes da fala dele (o respiro):
 *  ali vale essa fala, e não a cortada que vinha antes. */
export function falaNoTempo(items: ItemRoteiro[], ranges: Intervalo[], t: number): number {
  const f = items.findIndex((i) => i.type === 'row' && i.start != null && t >= i.start && t <= i.end)
  if (f >= 0 && !(items[f] as Fala).cut) return f
  const r = emRange(ranges, t)
  if (!r) return f
  // a 1ª fala mantida do trecho: só se ela ainda não começou
  const n = items.findIndex((i) => i.type === 'row' && !i.cut && i.start != null && i.end > r.s && i.start < r.e)
  return n >= 0 && (items[n] as Fala).start! > t ? n : f
}
