// Play do quadro do enquadramento (etapa Upload): a linha do tempo das partes liga e desliga, o vídeo do quadro toca
// e conta onde está (id da parte e tempo dentro dela). Fora do Upload fica sempre parado.
import { create } from 'zustand'

interface TocaEnq {
  tocando: boolean
  /** Parte que está tocando e o tempo dentro dela (s). */
  id: number | null
  t: number
}

export const useTocaEnq = create<TocaEnq>(() => ({ tocando: false, id: null, t: 0 }))

export const pararEnq = () => useTocaEnq.setState({ tocando: false })

/** Começo de cada parte na sequência (s) e a duração total. */
export function inicioPartes(durs: number[]): { ini: number[]; total: number } {
  const ini: number[] = []
  let a = 0
  for (const d of durs) {
    ini.push(a)
    a += Math.max(0, d || 0)
  }
  return { ini, total: a }
}

/** A parte sob o tempo t da sequência e o tempo dentro dela (o fim de uma parte já é o começo da seguinte). */
export function parteNoTempo(durs: number[], t: number): { k: number; local: number } {
  const { ini, total } = inicioPartes(durs)
  if (!durs.length) return { k: -1, local: 0 }
  const x = Math.min(Math.max(0, t), total)
  let k = 0
  while (k < durs.length - 1 && x >= ini[k + 1]) k++
  return { k, local: Math.min(Math.max(0, x - ini[k]), Math.max(0, (durs[k] || 0) - 0.05)) }
}
