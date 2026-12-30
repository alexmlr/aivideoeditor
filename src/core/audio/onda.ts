// O desenho de um som (a trilha na aba Trilha e Efeitos Sonoros e na linha do tempo): a força dele a cada 20 ms.
import type { SomPronto } from './sons'

/** Quantos pontos o desenho tem por segundo. */
export const PONTOS = 50
const feitas = new WeakMap<Float32Array, Float32Array>()

/** A força do som em cada ponto, de 0 a 1 (1 = o mais forte dele). Guardada enquanto o som existir. */
export function ondaDo({ l, r }: Pick<SomPronto, 'l' | 'r'>, sr: number): Float32Array {
  const ja = feitas.get(l)
  if (ja) return ja
  const passo = Math.round(sr / PONTOS)
  const n = Math.max(1, Math.ceil(l.length / passo))
  const o = new Float32Array(n)
  let max = 1e-6
  for (let k = 0; k < n; k++) {
    // (uma amostra a cada 4 basta para o desenho)
    let s = 0
    let q = 0
    for (let i = k * passo; i < Math.min(l.length, (k + 1) * passo); i += 4, q++) s += l[i] * l[i] + r[i] * r[i]
    o[k] = Math.sqrt(s / Math.max(1, q))
    if (o[k] > max) max = o[k]
  }
  for (let k = 0; k < n; k++) o[k] /= max
  feitas.set(l, o)
  return o
}

/** A força mais alta entre dois instantes do som (s); fora dele, 0. */
export function forcaEntre(o: Float32Array, a: number, b: number): number {
  let m = 0
  for (let k = Math.max(0, Math.floor(a * PONTOS)); k < Math.min(o.length, Math.max(Math.floor(a * PONTOS) + 1, Math.ceil(b * PONTOS))); k++) if (o[k] > m) m = o[k]
  return m
}
