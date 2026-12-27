// Os motions no vídeo, prontos para desenhar: cada um com a hora em que as palavras dele são ditas (core/motionFala.ts) e os rostos de que
// ele desvia (rostos.ts). A prévia, os sons, as legendas que desviam deles e a exportação partem daqui, para todos mostrarem o mesmo.
import type { Campos, Motion } from '../core/motion'
import { ditoDoMotion, type Dito, type Falado } from '../core/motionFala'
import { trechosAgora } from './agora'
import type { Desenhavel } from './motionDesenho'
import { rostosDe, type Cena } from './rostos'

/** Um motion do vídeo ou o rascunho de um: ele tem lugar na fala. */
export type NoTempo = Desenhavel & Pick<Motion, 'srcT' | 'diz' | 'naFala'>

type Conta = Pick<NoTempo, 'tpl' | 'srcT' | 'dur' | 'diz' | 'naFala'> & Pick<Falado, 'items' | 'ranges'> & { dito: Dito | null }
/** As contas já feitas, pelos textos do motion. (A cópia de um motion tem os mesmos textos: por isso, mais de uma.) */
const feitas = new WeakMap<Campos, Conta[]>()

/** Quando cada palavra dele é dita. A conta só é refeita quando o motion, o roteiro ou os cortes mudam. */
function ditoDe({ tpl, campos, srcT, dur, diz, naFala }: NoTempo, f: Falado): Dito | null {
  let xs = feitas.get(campos)
  if (!xs) feitas.set(campos, (xs = []))
  const x = xs.find((y) => y.items === f.items && y.ranges === f.ranges && y.srcT === srcT && y.dur === dur && y.tpl === tpl && y.diz === diz && y.naFala === naFala)
  if (x) return x.dito
  const dito = ditoDoMotion({ tpl, campos, srcT, dur, diz, naFala }, f)
  xs.unshift({ tpl, srcT, dur, diz, naFala, items: f.items, ranges: f.ranges, dito })
  xs.length = Math.min(xs.length, 4)
  return dito
}
/** O motion como ele aparece no vídeo. */
export const situar = <M extends NoTempo>(m: M, f: Falado & Cena = trechosAgora()): M & Pick<Desenhavel, 'dito' | 'rostos'> => ({
  ...m,
  dito: ditoDe(m, f),
  rostos: rostosDe(m, f),
})
