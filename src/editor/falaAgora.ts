// A fala sob a agulha (a que fica acesa no roteiro).
import { emRange, FPS_PADRAO, RESPIRO_BASE_INI_F } from '../core/trechos'
import type { Fala, Intervalo, ItemRoteiro } from '../core/tipos'

/** A folga depois da última palavra (s), com uma sobra para o quadro em que a prévia para. */
const FOLGA_FIM = 0.24

/** Índice da fala no tempo T (-1 = nenhuma). O trecho mantido começa um instante antes da fala dele e acaba um instante depois
 *  (a folga do corte): ali vale essa fala, e não a cortada ao lado. */
export function falaNoTempo(items: ItemRoteiro[], ranges: Intervalo[], t: number, fps: number = FPS_PADRAO): number {
  const f = items.findIndex((i) => i.type === 'row' && i.start != null && t >= i.start && t <= i.end)
  if (f >= 0 && !(items[f] as Fala).cut) return f
  const r = emRange(ranges, t)
  // no respiro logo antes de uma fala mantida (onde o clique na fala deixa a agulha), já vale ela
  const prox = r ? items.findIndex((i) => i.type === 'row' && !i.cut && i.start != null && i.start > t && i.start < r.e) : -1
  if (prox >= 0) {
    const p = items[prox] as Fala
    if (p.start! - t <= (RESPIRO_BASE_INI_F + (p.padIniF || 0)) / (fps || FPS_PADRAO) + 0.07) return prox
  }
  // e na folga logo depois dela (onde "só esta fala" para), ainda vale ela
  const ant = items.findIndex((i) => i.type === 'row' && !i.cut && i.start != null && i.end < t && t - i.end <= FOLGA_FIM + Math.max(0, i.padFimF || 0) / (fps || FPS_PADRAO))
  if (ant >= 0) return ant
  if (!r) return f
  // a 1ª fala mantida do trecho: só se ela ainda não começou
  const n = items.findIndex((i) => i.type === 'row' && !i.cut && i.start != null && i.end > r.s && i.start < r.e)
  return n >= 0 && (items[n] as Fala).start! > t ? n : f
}
