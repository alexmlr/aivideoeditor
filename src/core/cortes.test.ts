// Compara as edições da etapa Cortes com os gabaritos das funções originais do protótipo
// (scripts/gerar-gabaritos-cortes.mjs).
import { describe, expect, it } from 'vitest'
import casos from './__gabaritos__/cortes.json'
import { aplicarOrdem, inicioFala, juntarFalas, marcasRemovidas, quebrarFala, removidoEntre, resumoCortes, setWord, textoDe } from './cortes'
import { calcRanges } from './trechos'
import type { Fala, Fonte, Intervalo, ItemRoteiro } from './tipos'

interface Op {
  op: 'w' | 'q' | 'j'
  i: number
  a?: number
  ws?: number[]
  v?: boolean
  wi?: number
  depois?: unknown[]
}
interface Caso {
  fontes: Fonte[]
  fps?: number
  inicial: ItemRoteiro[]
  ops: Op[]
  final: unknown[]
  ranges: Intervalo[]
  janelas: [number, number][]
  removidos: string[]
  inicios: (number | null)[]
  ordem: number[] | null
  ordemSaida: { fontes: number[]; items: unknown[] } | null
}

const json = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

describe('edições dos cortes (iguais ao protótipo)', () => {
  for (const [k, c] of (casos as unknown as Caso[]).entries()) {
    it(`caso ${k} (${c.ops.length} edições, ${c.fontes.length} partes)`, () => {
      let items = c.inicial
      const antes = JSON.stringify(items)
      for (const op of c.ops) {
        if (op.op === 'w') for (const wi of op.ws!) items = setWord(items, op.i, wi, op.v!)
        else if (op.op === 'q') items = quebrarFala(items, op.i, op.wi!)
        else items = juntarFalas(items, op.a!, op.i)
        if (op.depois) expect(json(items)).toEqual(op.depois)
      }
      expect(json(items)).toEqual(c.final)
      // as funções não alteram a lista recebida
      expect(JSON.stringify(c.inicial)).toBe(antes)
      const { ranges } = calcRanges(items, c.fontes, c.fps, true)
      expect(ranges).toEqual(c.ranges)
      expect(c.janelas.map(([a, b]) => removidoEntre(items, a, b))).toEqual(c.removidos)
      expect(items.map((it) => (it.type === 'row' ? inicioFala(it, c.fontes, ranges, c.fps) : null))).toEqual(c.inicios)
      if (c.ordem) {
        const r = aplicarOrdem(c.fontes, items, c.ordem)
        expect(r.fontes.map((f) => f.off)).toEqual(c.ordemSaida!.fontes)
        expect(json(r.items)).toEqual(c.ordemSaida!.items)
      }
    })
  }
})

describe('resumo e marcas da linha do tempo', () => {
  const w = (t: string, s: number, e: number, cut = false) => ({ t, s, e, cut })
  const fala = (o: Partial<Fala>): Fala => ({ type: 'row', end: 0, cut: false, ...o }) as Fala

  it('textoDe junta a pontuação', () => {
    expect(textoDe([w('Olá', 0, 1), w(',', 1, 1), w('tudo', 1, 2), w('bem', 2, 3), w('?', 3, 3)])).toBe('Olá, tudo bem?')
  })

  it('resumo conta falas, pausas e palavras cortadas (só em falas mantidas)', () => {
    const items: ItemRoteiro[] = [
      { type: 'band', name: 'Início' },
      fala({ cut: true, silencio: true, start: 0, end: 2 }),
      fala({ cut: true, start: 2, end: 3, words: [w('a', 2, 3, true)] }),
      fala({ start: 3, end: 5, words: [w('b', 3, 4, true), w('c', 4, 5)] }),
    ]
    expect(resumoCortes(items)).toEqual({ falas: 1, pausas: 1, palavras: 1 })
  })

  it('marca o que saiu no começo, entre os trechos e no fim, sem contar o intervalo entre partes', () => {
    const items: ItemRoteiro[] = [
      fala({ start: 1, end: 2, words: [w('um', 1, 2)] }),
      fala({ start: 2.2, end: 4, words: [w('dois', 2.2, 3), w('três', 3, 4, true)] }),
      fala({ start: 5, end: 6, words: [w('quatro', 5, 6)] }),
    ]
    const fontes = [{ off: 0, dur: 10 }]
    const { ranges, edDur } = calcRanges(items, fontes)
    const m = marcasRemovidas(items, fontes, ranges, edDur)
    expect(m.map((x) => x.txt)).toEqual(['', 'três', ''])
    expect(m[0].x).toBe(0)
    expect(m[2].x).toBeCloseTo(edDur)
  })
})
