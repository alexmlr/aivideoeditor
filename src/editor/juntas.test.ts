import { describe, expect, it } from 'vitest'
import { juntarColados } from '../core/plano'
import type { Insert as InsXml } from '../xml/gerarXml'
import type { ItemRoteiro } from '../core/tipos'
import { aplicarJuntas, midiasPorCamada, type Ativo } from './juntas'
import type { Insert } from './buscaInserts'

const DIS = { tipo: 'dissolve' as const, quadros: 12 }
const at = (uid: number, a: number, b: number, v: Partial<Insert> = {}): Ativo => ({ uid, rg: [a, b], v: { kind: 'up', ...v } as Insert })

describe('aplicarJuntas (prévia)', () => {
  it('mesma camada: a que sai continua por baixo, opaca; a que entra faz a transição', () => {
    const r = aplicarJuntas([[at(1, 0, 5, { tr: { d: DIS } }), at(2, 5, 9)]])
    expect(r.camadas[0][0].v.tr).toBeUndefined()
    expect(r.camadas[0][1].v.tr?.e).toEqual(DIS)
    expect(r.rabos[0]).toHaveLength(1)
    const rb = r.rabos[0][0]
    expect(rb.uid).toBe(1)
    expect(rb.ate).toBe(5)
    expect(rb.rg[1]).toBeCloseTo(5 + (12 * 1001) / 30000)
    expect(rb.v.tr).toBeUndefined()
  })
  it('a de cima sai: ela some sobre a de baixo, que entra sem transição', () => {
    const r = aplicarJuntas([[at(2, 5, 9, { tr: { e: DIS } })], [at(1, 0, 5)]])
    expect(r.camadas[0][0].v.tr).toBeUndefined()
    expect(r.rabos[1][0].v.tr?.d).toEqual(DIS)
  })
  it('sem transição ou sem junção: nada muda', () => {
    const r = aplicarJuntas([[at(1, 0, 5), at(2, 5, 9)], [at(3, 0, 4, { tr: { d: DIS } })]])
    expect(r.rabos.flat()).toHaveLength(0)
    expect(r.camadas[1][0].v.tr?.d).toEqual(DIS)
  })
  it('vídeo sem sobra no arquivo: sem pedaço a mais', () => {
    const r = aplicarJuntas([[at(1, 0, 5, { isVideo: true, dur: 5 }), at(2, 5, 9, { tr: { e: DIS } })]])
    expect(r.rabos[0]).toHaveLength(0)
  })
})

const ix = (inicio: number, fim: number, x: Partial<InsXml> = {}): InsXml => ({
  nome: 'a.png', caminho: 'a.png', largura: 1920, altura: 1080, inicio, fim, transicoes: { entrada: null, saida: null }, ...x,
})

describe('juntarColados (XML e MP4)', () => {
  it('mesma faixa: alem na que sai, cruzada na que entra', () => {
    const a = ix(0, 5, { transicoes: { entrada: null, saida: DIS } })
    const b = ix(5, 9)
    juntarColados([[a, b]])
    expect(a.alem).toBeCloseTo(0.4)
    expect(a.transicoes?.saida).toBeNull()
    expect(b.cruzada).toBe(true)
    expect(b.transicoes?.entrada).toEqual(DIS)
  })
  it('faixas diferentes: a que sai fica mais longa', () => {
    const a = ix(0, 5)
    const b = ix(5, 9, { transicoes: { entrada: DIS, saida: null } })
    juntarColados([[a], [b]])
    expect(a.fim).toBeCloseTo(5.4)
    expect(a.alem).toBeUndefined()
    expect(b.transicoes?.entrada).toEqual(DIS)
  })
  it('a de cima sai: ela some na sobra e a de baixo entra sem transição', () => {
    const a = ix(0, 5)
    const b = ix(5, 9, { transicoes: { entrada: DIS, saida: null } })
    juntarColados([[b], [a]])
    expect(a.fim).toBeCloseTo(5.4)
    expect(a.transicoes?.saida).toEqual(DIS)
    expect(b.transicoes?.entrada).toBeNull()
  })
  it('vídeo: a transição fica do tamanho da sobra do arquivo', () => {
    const a = ix(0, 5, { nome: 'a.mp4', duracao: 5.2 })
    const b = ix(5, 9, { transicoes: { entrada: DIS, saida: null } })
    juntarColados([[a, b]])
    expect(b.transicoes?.entrada?.quadros).toBe(5)
  })
  it('mídias do protótipo (sem transicoes): nada muda', () => {
    const a = ix(0, 5, { transicoes: undefined })
    const b = ix(5, 9, { transicoes: undefined })
    juntarColados([[a, b]])
    expect(a).toEqual(ix(0, 5, { transicoes: undefined }))
    expect(b.cruzada).toBeUndefined()
  })
})

describe('midiasPorCamada', () => {
  // o vídeo editado: de 0 a 10 s e de 20 a 30 s do original
  const ranges = [{ s: 0, e: 10, acc: 0 }, { s: 20, e: 30, acc: 10 }] as never
  const fala = (uid: number, start: number, end: number, x: object = {}) => ({ type: 'row', uid, start, end, cut: false, t: 'oi', words: [{ t: 'oi', s: start, e: end, type: 'word' }], ...x }) as unknown as ItemRoteiro
  const camadas = (items: ItemRoteiro[]) => midiasPorCamada({ items, fontes: [{ id: 1, off: 0, dur: 60, fps: 30 } as never], fps: 30, ranges, edDur: 20 })
  const onde = (l: Ativo[]) => l.map((a) => [a.uid, ...a.rg])

  it('cada mídia vai para a camada dela, no tempo do vídeo editado', () => {
    const c = camadas([fala(1, 2, 6, { v: { kind: 'up', ini: 2, fim: 5 }, v1: { kind: 'up', ini: 3, fim: 4 } }), fala(2, 22, 26, { v: { kind: 'up', ini: 22, fim: 25 } })])
    expect(c).toHaveLength(15)
    expect(onde(c[0])).toEqual([[1, 2, 5], [2, 12, 15]])
    expect(onde(c[1])).toEqual([[1, 3, 4]])
    expect(c.slice(2).flat()).toEqual([])
  })
  it('a que passa por cima de um corte continua inteira, sem o pedaço cortado', () => {
    expect(onde(camadas([fala(1, 6, 10, { v: { kind: 'up', ini: 8, fim: 23 } })])[0])).toEqual([[1, 8, 13]])
  })
  it('fala cortada, fala sem mídia e "só o apresentador" não entram', () => {
    expect(camadas([fala(1, 2, 6, { cut: true, v: { kind: 'up', ini: 2, fim: 5 } }), fala(2, 22, 26), fala(3, 27, 29, { v: { kind: 'ap' } })]).flat()).toEqual([])
  })
})
