// O que as partituras das vinhetas têm em comum: a nota, os acordes e os jeitos de repetir. Usado em vinhetaSintese.ts e vinhetaPartituras.ts.
import type { ModeloVinheta } from '../core/vinheta'
import type { SOM } from './vinhetaSintese'

export interface Jeito {
  /** Quanto dura, quanto leva para chegar (s) e até onde o filtro abre (Hz). */
  d?: number
  a?: number
  claro?: number
  /** A nota (MIDI) ou as notas do acorde. */
  n?: number
  ns?: number[]
  /** Acorde de metais: os graves também rasgam. */
  metal?: boolean
  /** Sopro: por onde a frequência passa, em que ponto dele é mais forte (0 a 1), e de que lado para que lado vai. */
  de?: number
  ate?: number
  k?: number
  pan?: number
  para?: number
}
/** Quando (s), o quê, com que força e de que jeito. */
export type Nota = [t: number, som: keyof typeof SOM, forca: number, jeito?: Jeito]

/** O que a partitura de um modelo precisa saber: a duração, a pressa das entradas (como no desenho) e os textos. */
export interface Tela {
  D: number
  k: number
  m: ModeloVinheta
  palavras: number
}
export type Partitura = (q: Tela) => (Nota | false)[]

/** Um número de 0 a 1 que parece sorteado, sempre o mesmo para o mesmo n: o som sai igual toda vez. */
export const acaso = (n: number) => {
  const x = Math.sin(n * 91.7 + 47.3) * 24634.6345
  return x - Math.floor(x)
}
export const cada = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => f(i))
/** Uma fila de sininhos subindo de um lado para o outro. */
export const brilhos = (t: number, d: number, n: number, v: number, notas: number[]): Nota[] =>
  cada(n, (i) => [t + (i / n) * d, 'sino', v * (0.7 + 0.3 * acaso(i)), { n: notas[i % notas.length] + 12 * Math.floor(i / notas.length), d: 1.1, pan: -0.7 + (1.4 * i) / n }])
/** O ritmo que segue embaixo, de `t` até o fim. */
export const ritmo = (t: number, D: number, passo: number, f: (i: number, t: number) => (Nota | false)[]): Nota[] => cada((D - 0.15 - t) / passo + 1, (i) => f(i, t + i * passo)).flat().filter((x): x is Nota => !!x)

export const RE = [38, 50, 57, 61, 66]
export const FA = [41, 53, 57, 60, 64]
export const SOL = [43, 50, 55, 59, 64]
export const LA_M = [45, 52, 57, 60, 67]
export const DO = [36, 48, 55, 62, 64]
export const MI_M = [40, 52, 59, 62, 67]
export const RE_M = [38, 50, 57, 60, 65]
export const DO_M = [36, 48, 55, 58, 63]
export const LA_B = [44, 51, 56, 60, 67]
export const SI_B = [46, 53, 58, 62, 65]

/** Uma base leve que se repete até o fim: um acorde a cada 1,2 s, com um dedilhado por cima. */
export function cama(t0: number, D: number, acordes: number[][], v: number): Nota[] {
  return [
    ...ritmo(t0, D, 1.2, (i, t) => [[t, 'acorde', v, { ns: acordes[i % acordes.length], d: Math.min(1.45, D - t), a: 0.12, claro: 1800 }]]),
    ...ritmo(t0, D, 0.3, (i, t) => {
      const ns = acordes[Math.floor(i / 4) % acordes.length]
      return [
        [t, 'nota', v * 1.6, { n: ns[[2, 4, 3, 4][i % 4]] + 12, pan: i % 2 ? 0.4 : -0.4 }],
        i % 4 === 0 && [t, 'bumbo', v * 2.6],
        i % 4 === 2 && [t, 'chiado', v],
      ]
    }),
  ]
}
