import { limitesParte } from './partes'
import type { Fala, Fonte, Grupo, Intervalo, ItemRoteiro } from './tipos'

/**
 * Respiro padrão (em quadros) antes da primeira palavra mantida de toda fala, para o corte não ficar seco.
 * O "Respiro antes" de cada fala (padIniF) soma a partir daqui.
 */
export const RESPIRO_BASE_INI_F = 3
export const FPS_PADRAO = 29.97

/** Pedaços mantidos de uma fala, considerando as palavras cortadas. */
export function keptGroups(it: Fala, fontes: Fonte[], fps: number = FPS_PADRAO): Grupo[] {
  if (it.cut || it.start == null) return []
  const fr = 1 / (fps || FPS_PADRAO)
  if (!it.words || !it.words.length) {
    const L = limitesParte(it, fontes)
    return [{
      s: Math.max(L[0], it.start - (RESPIRO_BASE_INI_F + (it.padIniF || 0)) * fr),
      e: Math.min(L[1], it.end + (it.padFimF || 0) * fr),
      hs: !!it.padIniF,
      he: !!it.padFimF,
    }]
  }
  const words = it.words
  const g: Grupo[] = []
  let cur: Grupo | null = null
  words.forEach((w, i) => {
    if (w.cut) {
      if (cur) {
        cur.he = true
        g.push(cur)
        cur = null
      }
      return
    }
    if (!cur) cur = { s: w.s, e: w.e, hs: i > 0 && words[i - 1].cut, he: false }
    else cur.e = w.e
  })
  if (cur) g.push(cur)
  if (g.length) {
    const L = limitesParte(it, fontes)
    const ult = g[g.length - 1]
    g[0].s = Math.max(L[0], g[0].s - (RESPIRO_BASE_INI_F + (it.padIniF || 0)) * fr)
    ult.e = Math.min(L[1], ult.e + (it.padFimF || 0) * fr)
    if (it.padIniF) g[0].hs = true
    if (it.padFimF) ult.he = true
  }
  return g
}

export function rowKeepDur(it: Fala, fontes: Fonte[], fps?: number): number {
  return keptGroups(it, fontes, fps).reduce((a, g) => a + (g.e - g.s), 0)
}

/**
 * Trechos que tocam no vídeo editado. Cada pedaço mantido ganha margem (−0,05/+0,12 s; −0,02/+0,04 s encostado
 * numa palavra cortada). Pedaços com menos de 0,35 s entre si se juntam, exceto encostados num corte ou numa quebra manual.
 */
export function calcRanges(items: ItemRoteiro[], fontes: Fonte[], fps?: number): { ranges: Intervalo[]; edDur: number } {
  const rows = items
    .filter((i): i is Fala => i.type === 'row' && i.start != null)
    .sort((a, b) => a.start! - b.start!)
  const out: Omit<Intervalo, 'acc'>[] = []
  for (const it of rows) {
    keptGroups(it, fontes, fps).forEach((g, gi) => {
      let s = Math.max(0, g.hs ? g.s - 0.02 : g.s - 0.05)
      const e = g.he ? g.e + 0.04 : g.e + 0.12
      const l = out[out.length - 1]
      const quebra = gi === 0 && it.quebra
      if (l && s - l.e < 0.35 && !l.he && !g.hs && !quebra) l.e = Math.max(l.e, e)
      else {
        if (l && s < l.e) s = l.e
        out.push({ s, e, he: g.he })
      }
      if (out.length) out[out.length - 1].he = g.he
    })
  }
  let acc = 0
  const ranges = out.map((r) => {
    const comAcc = { ...r, acc }
    acc += r.e - r.s
    return comAcc
  })
  return { ranges, edDur: acc }
}

export function emRange(ranges: Intervalo[], t: number): Intervalo | undefined {
  return ranges.find((r) => t >= r.s - 0.03 && t < r.e)
}

/** Tempo do original (T) → tempo no vídeo editado. */
export function src2ed(ranges: Intervalo[], edDur: number, t: number): number {
  for (const r of ranges) {
    if (t < r.s) return r.acc
    if (t <= r.e) return r.acc + (t - r.s)
  }
  return edDur
}

/** Tempo no vídeo editado → tempo do original (T). */
export function ed2src(ranges: Intervalo[], x: number): number {
  for (const r of ranges) {
    if (x <= r.acc + (r.e - r.s)) return r.s + (x - r.acc)
  }
  return ranges.length ? ranges[ranges.length - 1].e : 0
}
