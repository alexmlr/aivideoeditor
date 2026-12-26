// A etapa Motion precisa dar exatamente o mesmo resultado das funções originais do protótipo
// (gabaritos gerados por scripts/gerar-gabaritos-motion.mjs, com os textos genéricos do app novo).
import { describe, expect, it } from 'vitest'
import gab from './__gabaritos__/motion.json'
import {
  moAcharTrecho, moAplicarAuto, moAplicarPedidos, moArrastaDur, moCalcSugs, moCamposDeTexto, moCamposPadrao, moPedDur, moPedInfo,
  moPedidosIA, moTextoPedidos, moTextoRoteiro, moTplAuto, moUmaPalavra, type Motion, type Pedido, type RespostaMotion, type TplId,
} from './motion'
import { calcRanges, src2ed } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'

type Lote = { lst: Motion[]; resposta: { motions: RespostaMotion[] } | null; enviado: string | null; novos: Motion[] }
type Caso = {
  fontes: Fonte[]
  items: ItemRoteiro[]
  vid: { fps: number }
  edDur: number
  padrao: { i: number; wi: number; r: Record<TplId, Record<string, string>> }[]
  novos: { i: number; txt: string; r: Record<TplId, Record<string, string>> }[]
  marcas: { i: number; sel: number[]; dur: number | null; inf: unknown; tpl: TplId | null; pedDur: number; campos: unknown }[]
  trechos: { i: number; tr: string; r: number[] }[]
  lst0: Motion[]
  sugs: unknown[]
  pedidos: (Lote & { peds: Pedido[] })[]
  autos: Lote[]
  arrastes: { m: Motion; lado: 'e' | 'd'; t: number; srcT: number; dur: number }[]
}
const casos = gab.casos as unknown as Caso[]
const TPLS = Object.keys(casos.find((c) => c.padrao.length)!.padrao[0].r) as TplId[]

/** O protótipo numera os motions novos com m1, m2… a cada ação. */
const contador = () => {
  let n = 0
  return () => 'm' + ++n
}
/** Os motions do protótipo trazem xf: undefined (o JSON não guarda). */
const semXf = (ms: Motion[]) => ms.map((m) => ({ ...m }))

it('Lettering: uma palavra só', () => {
  for (const u of gab.uma) expect(moUmaPalavra(u.s)).toBe(u.r)
})

describe.each(casos.map((c, n) => ({ n, c })))('caso $n', ({ c }) => {
  const fps = c.vid.fps
  const { ranges, edDur } = calcRanges(c.items, c.fontes, fps, true)
  const fala = (i: number) => c.items[i] as Fala

  it('campos padrão e a partir do texto', () => {
    expect(edDur).toBe(c.edDur)
    for (const x of c.padrao) for (const t of TPLS) expect(moCamposPadrao(t, c.items, fala(x.i), x.wi)).toEqual(x.r[t])
    for (const x of c.novos) for (const t of TPLS) expect(moCamposDeTexto(t, x.txt, c.items, fala(x.i))).toEqual(x.r[t])
  })

  it('palavras marcadas: duração, template automático e rascunho', () => {
    for (const x of c.marcas) {
      const inf = moPedInfo(fala(x.i), x.sel, ranges, edDur)
      expect(inf).toEqual(x.inf)
      expect(moPedDur(inf, x.dur)).toBe(x.pedDur)
      if (inf) {
        expect(moTplAuto(inf)).toBe(x.tpl)
        expect(moCamposDeTexto(x.tpl!, inf.texto, c.items, fala(x.i))).toEqual(x.campos)
      }
    }
  })

  it('trecho citado pela IA', () => {
    for (const x of c.trechos) expect(moAcharTrecho(fala(x.i), x.tr)).toEqual(x.r)
  })

  it('sugestões por regras', () => {
    expect(moCalcSugs(c.items, c.lst0)).toEqual(c.sugs)
  })

  it('IA com falas marcadas', () => {
    for (const x of c.pedidos) {
      const peds = moPedidosIA(c.items, x.peds, ranges, edDur)
      let novos: Motion[]
      if (!peds.length) {
        // sem nenhuma palavra mantida marcada, o protótipo cai no roteiro inteiro
        expect(moTextoRoteiro(c.items, x.lst, ranges, edDur)).toBe(x.enviado)
        novos = moAplicarAuto(c.items, x.lst, x.resposta ? x.resposta.motions : null, ranges, edDur, contador())
      } else {
        expect(moTextoPedidos(c.items, peds)).toBe(x.enviado)
        novos = moAplicarPedidos(c.items, peds, x.resposta ? x.resposta.motions : [], contador())
      }
      expect(semXf(novos)).toEqual(x.novos)
    }
  })

  it('IA no roteiro inteiro', () => {
    for (const x of c.autos) {
      if (x.enviado != null) expect(moTextoRoteiro(c.items, x.lst, ranges, edDur)).toBe(x.enviado)
      const novos = moAplicarAuto(c.items, x.lst, x.resposta ? x.resposta.motions : null, ranges, edDur, contador())
      expect(semXf(novos)).toEqual(x.novos)
    }
  })

  it('alças da faixa', () => {
    for (const x of c.arrastes) {
      const r = moArrastaDur(x.lado, src2ed(ranges, edDur, x.m.srcT), x.m.dur, x.t, ranges)
      expect(r.srcT ?? x.m.srcT).toBe(x.srcT)
      expect(r.dur).toBe(x.dur)
    }
  })
})
