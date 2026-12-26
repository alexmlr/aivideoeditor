// Compara a lógica em TypeScript com os gabaritos gerados pelas funções originais do protótipo
// (scripts/gerar-gabaritos.mjs). Qualquer diferença, mesmo de arredondamento, falha o teste.
import { describe, expect, it } from 'vitest'
import segCasos from './__gabaritos__/segmentar.json'
import partesCasos from './__gabaritos__/partes.json'
import trechosCasos from './__gabaritos__/trechos.json'
import montarCasos from './__gabaritos__/montar.json'
import { montar, type Decupagem } from './montar'
import { segmentar } from './segmentar'
import { fimTotal, fonteDe, gapsEntre, limitesParte, ordemPartes, recalcOffsets } from './partes'
import { calcRanges, ed2src, emRange, keptGroups, rowKeepDur, src2ed } from './trechos'
import type { Fala, Fonte, ItemRoteiro, PalavraTranscrita, Trecho } from './tipos'

interface CasoMontar {
  fontes: Fonte[]
  segs: Trecho[]
  res: Decupagem | null
  blocosAuto: boolean
  saida: { items: Record<string, unknown>[]; titulo: string; comparacao: unknown[] | null; roteiroUsado: string }
}

describe('segmentar (igual ao protótipo)', () => {
  segCasos.forEach((c, i) => {
    it(`caso ${i} (versão ${c.ver}, ${c.words.length} palavras)`, () => {
      expect(segmentar(c.words as PalavraTranscrita[], c.ver)).toEqual(c.saida)
    })
  })
})

describe('partes (igual ao protótipo)', () => {
  partesCasos.forEach((c, i) => {
    it(`caso ${i} (${c.fontes.length} partes)`, () => {
      const fontes = c.fontes as Fonte[]
      const s = c.saida
      expect(c.tempos.map((T) => fonteDe(fontes, T))).toEqual(s.fonteDe)
      expect(ordemPartes(fontes)).toEqual(s.ordemPartes)
      expect(fimTotal(fontes, 123.4)).toEqual(s.fimTotal)
      expect(c.tempos.map((a, k) => {
        const b = c.tempos[(k + 1) % 12]
        return gapsEntre(fontes, Math.min(a, b), Math.max(a, b))
      })).toEqual(s.gapsEntre)
      const consultas = [null, { parte: null }, ...fontes.map((_, k) => ({ parte: k })), { parte: 9 }]
      expect(consultas.map((q) => {
        const L = limitesParte(q, fontes)
        return [L[0], L[1] === Infinity ? 'Infinity' : L[1]]
      })).toEqual(s.limites)
      const antes = JSON.stringify(fontes)
      expect(recalcOffsets(fontes, c.ordem).map((f) => f.off)).toEqual(s.offsets)
      expect(JSON.stringify(fontes)).toBe(antes)
    })
  })
})

describe('trechos mantidos e tempo editado (igual ao protótipo)', () => {
  trechosCasos.forEach((c, i) => {
    it(`caso ${i} (${c.items.length} itens, ${c.fontes.length} partes, fps ${c.fps ?? 'padrão'})`, () => {
      const items = c.items as ItemRoteiro[]
      const fontes = c.fontes as Fonte[]
      const s = c.saida
      expect(items.map((it) => (it.type === 'row' ? keptGroups(it as Fala, fontes, c.fps) : null))).toEqual(s.grupos)
      expect(items.map((it) => (it.type === 'row' ? rowKeepDur(it as Fala, fontes, c.fps) : null))).toEqual(s.durs)
      const { ranges, edDur } = calcRanges(items, fontes, c.fps, true)
      expect(ranges).toEqual(s.ranges)
      expect(edDur).toEqual(s.edDur)
      expect(s.tempos.map((t) => src2ed(ranges, edDur, t))).toEqual(s.src2ed)
      expect(s.tempos.map((t) => {
        const r = emRange(ranges, t)
        return r ? ranges.findIndex((x) => x.s === r.s) : -1
      })).toEqual(s.emRange)
      expect(s.tEd.map((x) => ed2src(ranges, x))).toEqual(s.ed2src)
    })
  })
})

describe('montar o roteiro (igual ao protótipo)', () => {
  // kw, sug, sl e ltDef só serviam às sugestões de insert da IA, que foram removidas de propósito
  const semSugestoes = (items: Record<string, unknown>[]) =>
    items.map(({ kw: _kw, sug: _sug, sl: _sl, ltDef: _lt, ...resto }) => resto)
  for (const [k, c] of (montarCasos as unknown as CasoMontar[]).entries()) {
    it(`caso ${k}`, () => {
      const m = montar(c.segs, c.res, { blocosAuto: c.blocosAuto, fontes: c.fontes })
      expect(m.items).toEqual(semSugestoes(c.saida.items))
      expect(m.titulo).toBe(c.saida.titulo || '')
      expect(m.comparacao).toEqual(c.saida.comparacao)
      expect(m.roteiroUsado).toBe(c.saida.roteiroUsado)
    })
  }
})
