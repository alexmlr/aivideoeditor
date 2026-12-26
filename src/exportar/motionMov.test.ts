import { describe, expect, it } from 'vitest'
import { lotesDe } from './motionMov'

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
