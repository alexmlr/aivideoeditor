import type { Fala, Fonte } from './tipos'

/** Intervalo entre duas partes na linha de tempo T (segundos). */
export const GAP_PARTES = 2

/** Índices das partes na ordem em que aparecem na linha de tempo. */
export function ordemPartes(fontes: Fonte[]): number[] {
  return fontes.map((_, i) => i).sort((a, b) => fontes[a].off - fontes[b].off)
}

/**
 * Parte de um tempo T: a primeira (na ordem) que ainda não terminou em T. Um T no intervalo entre duas partes
 * (ex.: respiro antes da 1ª fala de uma parte que começa no 0 do arquivo) pertence à parte SEGUINTE.
 */
export function fonteDe(fontes: Fonte[], T: number): number {
  const o = ordemPartes(fontes)
  for (const i of o) {
    const f = fontes[i]
    if (T < f.off + (f.dur || 0) - 0.03) return i
  }
  return o[o.length - 1] || 0
}

/** Novos offsets para a ordem dada (devolve cópias; não altera as fontes recebidas). */
export function recalcOffsets<F extends Fonte>(fontes: F[], ordem: number[]): F[] {
  const novas = fontes.map((f) => ({ ...f }))
  let acc = 0
  for (const i of ordem) {
    novas[i].off = acc
    acc += (novas[i].dur || 0) + GAP_PARTES
  }
  return novas
}

/** O respiro de uma fala nunca sai do arquivo dela (nem antes do começo, nem depois do fim). */
export function limitesParte(fala: Pick<Fala, 'parte'> | null | undefined, fontes: Fonte[]): [number, number] {
  const f = fala && fala.parte != null ? fontes[fala.parte] : undefined
  return f ? [f.off, f.off + (f.dur || 1e9)] : [0, Infinity]
}

export function fimTotal(fontes: Fonte[], durVideo = 0): number {
  return fontes.length ? Math.max(...fontes.map((f) => f.off + (f.dur || 0))) : durVideo || 0
}

/** Soma dos intervalos entre partes dentro de [a, b] (não contam como algo removido). */
export function gapsEntre(fontes: Fonte[], a: number, b: number): number {
  let g = 0
  const o = ordemPartes(fontes)
  for (let k = 0; k < o.length - 1; k++) {
    const f = fontes[o[k]]
    const ini = f.off + (f.dur || 0)
    const fim = fontes[o[k + 1]].off
    g += Math.max(0, Math.min(b, fim) - Math.max(a, ini))
  }
  return g
}
