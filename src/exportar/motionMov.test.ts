import { describe, expect, it } from 'vitest'
import { lotesDe, moNomeArq } from './motionMov'

describe('o nome do arquivo', () => {
  const Q = { w: 1920, h: 1080 }
  const m = { tpl: 'ls', campos: { titulo: 'Antes', itens: 'Um\nDois' }, dur: 6, xf: { x: 0, y: 0, s: 1 } } as const
  it('muda com a hora das palavras; sem ela, é o de sempre', () => {
    const a = moNomeArq(m, Q)
    expect(a).toMatch(/^lista_de_topicos_[a-z0-9]+$/)
    expect(moNomeArq({ ...m, dito: null }, Q)).toBe(a)
    const b = moNomeArq({ ...m, dito: { Um: [1], Dois: [2] } }, Q)
    expect(b).not.toBe(a)
    expect(moNomeArq({ ...m, dito: { Um: [1], Dois: [2.5] } }, Q)).not.toBe(b)
  })
})

const FPS = 30000 / 1001
describe('lotesDe', () => {
  it('sem quadro parado, de dez em dez', () => {
    expect(lotesDe(24)).toEqual([{ f: 0, n: 10, vezes: 1 }, { f: 10, n: 10, vezes: 1 }, { f: 20, n: 4, vezes: 1 }])
  })
  it('o trecho parado vira um quadro só, repetido', () => {
    // entra até o quadro 12, fica parado até o 100 e sai
    const igual = (t: number, antes: number) => antes >= 12 / FPS - 1e-9 && t <= 100 / FPS + 1e-9
    const l = lotesDe(120, igual)
    expect(l).toEqual([
      { f: 0, n: 10, vezes: 1 }, { f: 10, n: 2, vezes: 1 }, { f: 12, n: 1, vezes: 89 },
      { f: 101, n: 10, vezes: 1 }, { f: 111, n: 9, vezes: 1 },
    ])
  })
  it('um desenho a 24 por segundo, com um quadro repetido a cada cinco, não pica os lotes', () => {
    const passo = (t: number) => Math.floor(t * 24 + 1e-6)
    const l = lotesDe(235, (t, antes) => passo(t) === passo(antes))
    expect(l).toHaveLength(24)
    expect(l.every((x) => x.vezes === 1)).toBe(true)
    expect(l.reduce((s, x) => s + x.n, 0)).toBe(235)
  })
  it('parado por pouco tempo segue no lote; por oito quadros, vira um pedaço à parte', () => {
    const parado = (a: number, b: number) => (t: number, antes: number) => antes >= a / FPS - 1e-9 && t < b / FPS - 1e-9
    expect(lotesDe(20, parado(5, 12))).toEqual([{ f: 0, n: 10, vezes: 1 }, { f: 10, n: 10, vezes: 1 }])
    expect(lotesDe(20, parado(5, 13))).toEqual([{ f: 0, n: 5, vezes: 1 }, { f: 5, n: 1, vezes: 8 }, { f: 13, n: 7, vezes: 1 }])
  })
  it('conta todos os quadros, em ordem', () => {
    for (const [n, a, b] of [[1, 0, 9], [30, 0, 30], [181, 47, 181], [90, 20, 21], [90, 89, 90]]) {
      const l = lotesDe(n, (t, antes) => antes >= a / FPS - 1e-9 && t < b / FPS - 1e-9)
      let f = 0
      for (const x of l) {
        expect(x.f).toBe(f)
        f += x.n * x.vezes
        if (x.vezes > 1) expect(x.n).toBe(1)
      }
      expect(f).toBe(n)
    }
  })
})
