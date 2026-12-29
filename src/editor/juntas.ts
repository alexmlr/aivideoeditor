// Transição entre mídias coladas (a que termina e a que começa no mesmo ponto, na mesma camada ou não): a mídia que sai
// continua por baixo (ou por cima) da que entra durante a transição, para não aparecer o vídeo do apresentador no meio.
// A transição da junção é a de entrada da mídia que começa (ou, se ela não tem, a de saída da que termina).
import { CAMADAS_MAX, insDe, insRange, quadrosEmS, type Transicao } from '../core/inserts'
import { src2ed } from '../core/trechos'
import type { Fonte, Intervalo, ItemRoteiro } from '../core/tipos'
import type { Insert } from './buscaInserts'

/** Uma mídia na prévia: rg = o trecho dela no vídeo editado (s). */
export type Ativo = { v: Insert; rg: [number, number]; uid: number }
/** O pedaço a mais da mídia que sai: ativo em [de, rg[1]) (antes de "ate" ela fica invisível, só carregando). */
export type Rabo = Ativo & { de: number; ate: number }

/** Distância máxima (s) para duas mídias contarem como coladas. */
export const JUNTA = 0.02
/** Quanto antes da junção o pedaço a mais começa a carregar (invisível), para não piscar. */
const PRE = 1.2

/** As mídias de cada camada (a 0 embaixo) no tempo do vídeo editado, como no XML e no MP4: a que passa por cima de um corte continua de onde estava. */
export function midiasPorCamada({ items, fontes, fps, ranges, edDur }: { items: ItemRoteiro[]; fontes: Fonte[]; fps: number; ranges: Intervalo[]; edDur: number }): Ativo[][] {
  return Array.from({ length: CAMADAS_MAX }, (_, c) =>
    items.flatMap((it) => {
      const rg = it.type === 'row' ? insRange(it, fontes, fps, c) : null
      return rg && it.type === 'row' ? [{ v: insDe(it, c) as Insert, rg: [src2ed(ranges, edDur, rg[0]), src2ed(ranges, edDur, rg[1])] as [number, number], uid: it.uid! }] : []
    }),
  )
}

const semLado = (v: Insert, lado: 'e' | 'd'): Insert => {
  if (!v.tr?.[lado]) return v
  const tr = { ...v.tr }
  delete tr[lado]
  const nv: Insert = { ...v, tr }
  if (!tr.e && !tr.d) delete nv.tr
  return nv
}
const comLado = (v: Insert, lado: 'e' | 'd', t: Transicao): Insert => ({ ...v, tr: { ...(v.tr || {}), [lado]: t } })

/**
 * Junções das listas da prévia (uma por camada): devolve as listas com as transições da junção acertadas e, por camada, os
 * pedaços a mais das mídias que saem (desenhados logo abaixo da camada delas).
 */
export function aplicarJuntas(camadas: Ativo[][]): { camadas: Ativo[][]; rabos: Rabo[][] } {
  const out = camadas.map((l) => l.slice())
  const rabos: Rabo[][] = camadas.map(() => [])
  camadas.forEach((lista, cb) =>
    lista.forEach((B, ib) => {
      // a que termina aqui (a de cima, se houver mais de uma)
      let ca = -1
      let ia = -1
      for (let c = camadas.length - 1; c >= 0 && ca < 0; c--)
        camadas[c].forEach((A, i) => {
          if (ca < 0 && !(c === cb && i === ib) && Math.abs(A.rg[1] - B.rg[0]) < JUNTA) {
            ca = c
            ia = i
          }
        })
      if (ca < 0) return
      const A = camadas[ca][ia]
      const tr = B.v.tr?.e ?? A.v.tr?.d
      if (!tr) return
      // quanto a mídia que sai continua (um vídeo enviado só até o fim do arquivo)
      let ext = quadrosEmS(tr.quadros)
      if (A.v.kind === 'up' && A.v.isVideo && A.v.dur) ext = Math.min(ext, A.v.dur - (A.v.mi || 0) - (A.rg[1] - A.rg[0]))
      if (ext < 0.03) return
      const q = Math.max(1, Math.round((ext * 30000) / 1001))
      const trJ: Transicao = { ...tr, quadros: Math.min(tr.quadros, q) }
      // a de cima faz a transição; a de baixo fica inteira (mesma camada: a que entra fica por cima)
      const entraPorCima = cb >= ca
      out[ca][ia] = { ...out[ca][ia], v: semLado(out[ca][ia].v, 'd') }
      out[cb][ib] = { ...out[cb][ib], v: entraPorCima ? comLado(out[cb][ib].v, 'e', trJ) : semLado(out[cb][ib].v, 'e') }
      const vr: Insert = { ...A.v, aud: false }
      delete vr.tr
      if (!entraPorCima) vr.tr = { d: trJ }
      rabos[ca].push({ v: vr, rg: [A.rg[0], A.rg[1] + ext], uid: A.uid, de: Math.max(A.rg[0], A.rg[1] - PRE), ate: A.rg[1] })
    }),
  )
  return { camadas: out, rabos }
}
