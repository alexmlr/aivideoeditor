import { describe, expect, it } from 'vitest'
import { juntarColados } from '../core/plano'
import type { Insert as InsXml } from '../xml/gerarXml'
import { aplicarJuntas, type Ativo } from './juntas'
import type { Insert } from './buscaInserts'

const id = (x: number) => x
const DIS = { tipo: 'dissolve' as const, quadros: 12 }
const at = (uid: number, a: number, b: number, v: Partial<Insert> = {}): Ativo => ({ uid, rg: [a, b], v: { kind: 'up', ...v } as Insert })

describe('aplicarJuntas (prévia)', () => {
  it('mesma camada: a que sai continua por baixo, opaca; a que entra faz a transição', () => {
    const r = aplicarJuntas([[at(1, 0, 5, { tr: { d: DIS } }), at(2, 5, 9)]], id, id)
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
    const r = aplicarJuntas([[at(2, 5, 9, { tr: { e: DIS } })], [at(1, 0, 5)]], id, id)
    expect(r.camadas[0][0].v.tr).toBeUndefined()
    expect(r.rabos[1][0].v.tr?.d).toEqual(DIS)
  })
  it('sem transição ou sem junção: nada muda', () => {
    const r = aplicarJuntas([[at(1, 0, 5), at(2, 5, 9)], [at(3, 0, 4, { tr: { d: DIS } })]], id, id)
    expect(r.rabos.flat()).toHaveLength(0)
    expect(r.camadas[1][0].v.tr?.d).toEqual(DIS)
  })
  it('vídeo sem sobra no arquivo: sem pedaço a mais', () => {
    const r = aplicarJuntas([[at(1, 0, 5, { isVideo: true, dur: 5 }), at(2, 5, 9, { tr: { e: DIS } })]], id, id)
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
