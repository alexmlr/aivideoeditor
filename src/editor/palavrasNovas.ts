// As palavras regravadas com IA que estão no vídeo, na ordem em que aparecem: a linha do tempo do áudio marca cada uma.
import { correcaoDe } from '../core/regravar'
import type { ItemRoteiro, PalavraFala } from '../core/tipos'

export interface PalavraNova {
  /** A correção de onde ela veio. */
  id: string
  /** O que é dito agora. */
  txt: string
  /** Do começo da primeira ao fim da última (tempo T). */
  s: number
  e: number
}

const guardadas = new WeakMap<ItemRoteiro[], PalavraNova[]>()
/** (a mesma lista enquanto o roteiro for o mesmo) */
export function palavrasNovas(items: ItemRoteiro[]): PalavraNova[] {
  let out = guardadas.get(items)
  if (out) return out
  out = []
  for (const it of items) {
    if (it.type !== 'row' || it.cut || !it.words) continue
    let ant: PalavraFala | null = null
    for (const w of it.words) {
      const nova = w.nova && !w.cut
      const ult = out[out.length - 1]
      // seguidas e da mesma correção: um pedaço só
      if (nova && ant && correcaoDe(ant) === correcaoDe(w)) {
        ult.txt += ' ' + w.t.trim()
        ult.e = w.e
      } else if (nova) out.push({ id: correcaoDe(w), txt: w.t.trim(), s: w.s, e: w.e })
      ant = nova ? w : null
    }
  }
  out.sort((a, b) => a.s - b.s)
  guardadas.set(items, out)
  return out
}
