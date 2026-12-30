// Onde entra e sai uma mídia posta pela IA: longe dos cortes do vídeo. Mídia entrando ou saindo colada num corte dá
// dois cortes seguidos para quem assiste; afastada dele (de preferência depois), o vídeo fica mais fluido.
import type { Intervalo } from './tipos'
import { INSERT_MIN } from './inserts'
import { noEd } from './trechos'

/** Quanto a mídia fica depois (ou antes) do corte. */
export const FOLGA_CORTE = 1
/** A entrada ou a saída a menos disso de um corte conta como "no corte". */
export const PERTO_CORTE = 0.5
/** A imagem mais curta que a IA põe (fala muito curta: a imagem fica um pouco mais). */
export const IMAGEM_MIN = 2

/**
 * Os cortes do vídeo editado (em tempo editado): cada emenda entre trechos mantidos que pula um pedaço do original e
 * cada troca de parte (offs: o começo de cada parte no tempo do original).
 */
export function cortesEditados(ranges: Intervalo[], offs: number[]): number[] {
  const out: number[] = []
  for (let k = 1; k < ranges.length; k++) {
    const r = ranges[k]
    // (a abertura e o encerramento encostam na fala com um corte ou uma passagem)
    if (r.vazio) out.push(r.acc + (r.pre ?? 0))
    else if (Math.abs(r.s - ranges[k - 1].e) > 0.01) out.push(r.acc)
  }
  for (const o of offs) {
    if (!(o > 0)) continue
    const r = ranges.find((x) => o > x.s + 0.01 && o < x.e - 0.01)
    if (r) out.push(noEd(r, o))
  }
  return out.sort((p, q) => p - q)
}

const perto = (t: number, cortes: number[]) => cortes.find((c) => Math.abs(c - t) < PERTO_CORTE)

/**
 * Afasta a entrada [a] e a saída [b] dos cortes.
 * - Entrada no corte: entra FOLGA_CORTE depois dele.
 * - Saída no corte: sai FOLGA_CORTE depois dele; se não couber, FOLGA_CORTE antes.
 * lo/hi: o espaço livre (as outras mídias e o fim do vídeo); max: a duração mais longa da mídia (um vídeo não estica);
 * desloca: a saída anda junto com a entrada (vídeo, de duração fixa); sem ela, a saída fica onde estava (imagem na fala).
 */
export function longeDosCortes(
  a: number,
  b: number,
  o: { hi: number; cortes: number[]; max?: number; min?: number; desloca?: boolean },
): { a: number; b: number } {
  const { hi, cortes } = o
  const max = o.max ?? Infinity
  const min = o.min ?? INSERT_MIN
  // entrada: depois do corte (cortes próximos um do outro: passa de todos)
  for (let k = 0; k < 4; k++) {
    const c = perto(a, cortes)
    if (c == null) break
    const na = c + FOLGA_CORTE
    if (na > hi - min) break
    if (o.desloca) b += na - a
    a = na
  }
  b = Math.max(a + Math.min(min, hi - a), Math.min(b, hi, a + max))
  // saída: de preferência depois do corte, perto do fim da fala; senão, antes
  const c = perto(b, cortes)
  if (c != null) {
    const cabe = (t: number) => t >= a + min - 1e-6 && t <= Math.min(hi, a + max) + 1e-6
    const cands = [c + FOLGA_CORTE, c - FOLGA_CORTE].filter(cabe)
    const nb = cands.find((t) => perto(t, cortes) == null) ?? cands[0]
    if (nb != null) b = nb
  }
  return { a, b }
}
