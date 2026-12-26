// A etapa Inserts precisa dar exatamente o mesmo resultado das funções originais do protótipo
// (gabaritos gerados por scripts/gerar-gabaritos-inserts.mjs).
import { describe, expect, it } from 'vitest'
import gab from './__gabaritos__/inserts.json'
import {
  arrastarInsert, buscarPixabay, insFaixas, insRange, limitesInsert, selRange, selTexto, termoBusca, textoMantido,
  ytDurSeg, ytFmt, ytLerTempo, zoomEfeito, type HitPixabay,
} from './inserts'
import { calcRanges, ed2src } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'

type Caso = {
  fontes: Fonte[]
  items: ItemRoteiro[]
  vid: { fps: number }
  falas: { i: number; sel: number[] | null; ins: number[] | null; st: string; termo: string | null; tm: string }[]
  faixas: { i: number; a: number; b: number }[]
  edDur: number
  arrastes: { i: number; lado: 'm' | 'e' | 'd'; t0: number; t: number; ini: number; fim: number }[]
}
const casos = gab.casos as unknown as Caso[]

describe.each(casos.map((c, n) => ({ n, c })))('caso $n', ({ c }) => {
  const fps = c.vid.fps
  const { ranges, edDur } = calcRanges(c.items, c.fontes, fps, true)
  it('falas: seleção, trecho do insert, termo e texto mantido', () => {
    for (const f of c.falas) {
      const it = c.items[f.i] as Fala
      expect(selRange(it)).toEqual(f.sel)
      expect(insRange(it, c.fontes, fps)).toEqual(f.ins)
      expect(selTexto(it)).toBe(f.st)
      if (f.termo != null) expect(termoBusca(f.st)).toBe(f.termo)
      expect(textoMantido(it)).toBe(f.tm)
    }
  })
  it('faixa dos inserts', () => {
    expect(edDur).toBe(c.edDur)
    expect(insFaixas(c.items, c.fontes, ranges, edDur, fps)).toEqual(c.faixas)
  })
  it('arrastar na faixa', () => {
    const faixas = insFaixas(c.items, c.fontes, ranges, edDur, fps)
    for (const a of c.arrastes) {
      const f = faixas.find((x) => x.i === a.i)!
      const [lo, hi] = limitesInsert(faixas, a.i, f.a, f.b, edDur)
      const r = arrastarInsert(a.lado, f.a, f.b, a.t0, a.t, lo, hi)
      expect([ed2src(ranges, r.s), ed2src(ranges, r.e)]).toEqual([a.ini, a.fim])
    }
  })
})

type Pix = { v: { q: string; alts?: string[]; pt?: boolean }; respostas: Record<string, HitPixabay[]>; pedidos: string[]; hits: number[]; qUsada: string | null }
describe('Pixabay: tentativas e filtro pelas tags', () => {
  it.each((gab.pix as unknown as Pix[]).map((p, n) => ({ n, p })))('busca $n', async ({ p }) => {
    const pedidos: string[] = []
    const r = await buscarPixabay(p.v, async (q) => (pedidos.push(q), p.respostas[q] || []))
    expect(pedidos).toEqual(p.pedidos)
    expect(r.hits.map((h) => h.id)).toEqual(p.hits)
    expect(r.qUsada).toBe(p.qUsada)
  })
})

describe('YouTube', () => {
  it('duração ISO', () => gab.yt.dur.forEach(({ s, r }) => expect(ytDurSeg(s)).toBe(r)))
  it('formato m:ss', () => gab.yt.fmt.forEach(({ s, r }) => expect(ytFmt(s)).toBe(r)))
  it('ler m:ss', () => gab.yt.ler.forEach(({ s, r }) => expect(ytLerTempo(s)).toBe(r)))
})

describe('zoomEfeito', () => {
  it('zoom in vai de 1 a 1,12; zoom out de 1,12 a 1; sem efeito fica 1', () => {
    expect(zoomEfeito('zoomIn', 0)).toBe(1)
    expect(zoomEfeito('zoomIn', 1)).toBeCloseTo(1.12)
    expect(zoomEfeito('zoomOut', 0)).toBeCloseTo(1.12)
    expect(zoomEfeito('zoomOut', 1)).toBe(1)
    expect(zoomEfeito(undefined, 0.5)).toBe(1)
    expect(zoomEfeito('zoomIn', 2)).toBeCloseTo(1.12)
  })
})
