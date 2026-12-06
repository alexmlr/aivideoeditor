// A Validação e a legenda precisam dar exatamente o mesmo resultado das funções originais do protótipo
// (gabaritos gerados por scripts/gerar-gabaritos-validacao.mjs).
import { describe, expect, it } from 'vitest'
import gab from './__gabaritos__/validacao.json'
import type { ItemRoteiro } from './tipos'
import { acharTrecho, avaliarComparacao, legendaBlocos, linhasLegenda, normTok, type PontoComparacao } from './validacao'

type Caso = {
  items: (ItemRoteiro & { el?: boolean })[]
  comparacao: PontoComparacao[] | null
  avaliado: { k: number; row: number; st: string; idx: number[] | null | 'ausente' }[]
  achados: { fala: number; txt: string; r: number[] | null }[]
  legenda: { s: number; e: number; l: string[] }[]
}
const casos = gab.casos as unknown as Caso[]

describe('normTok', () => {
  it.each(gab.toks)('$s', ({ s, r }) => expect(normTok(s)).toBe(r))
})

describe('linhasLegenda', () => {
  it('quebra igual ao protótipo', () => {
    for (const c of gab.linhas) expect(linhasLegenda(c.ws)).toEqual(c.l)
  })
})

describe.each(casos.map((c, n) => ({ n, c })))('caso $n', ({ c }) => {
  it('avaliarComparacao', () => {
    const r = avaliarComparacao(c.comparacao, c.items).map((x) => ({
      k: c.comparacao!.indexOf(x.c),
      row: x.fala,
      st: x.st,
      idx: x.idx === undefined ? 'ausente' : x.idx,
    }))
    expect(r).toEqual(c.avaliado)
  })
  it('acharTrecho', () => {
    for (const a of c.achados) expect(acharTrecho(c.items[a.fala] as never, a.txt)).toEqual(a.r)
  })
  it('legenda', () => {
    // a legenda do protótipo só usa as falas que estão na tela (it.el)
    const naTela = c.items.filter((x) => x.type !== 'row' || x.el)
    expect(legendaBlocos(naTela)).toEqual(c.legenda)
  })
})
