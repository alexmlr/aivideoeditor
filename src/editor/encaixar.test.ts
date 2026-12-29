import { describe, expect, it } from 'vitest'
import { encaixar, encaixarOuApertar, type Encaixe } from './encaixar'

const base: Encaixe = { n: 6, W: 304, H: 300, razao: 16 / 9, pe: 24, vao: 9, max: 240, min: 80 }
const altura = (o: Encaixe, r: { cols: number; w: number }) => {
  const l = Math.ceil(o.n / r.cols)
  return l * ((r.w - (o.lado ?? 0)) / o.razao + (o.pe ?? 0)) + o.vao * (l - 1)
}

describe('encaixar', () => {
  it('sempre cabe na largura e na altura quando diz que cabe', () => {
    for (let n = 1; n <= 20; n++)
      for (const [W, H] of [[304, 300], [304, 180], [856, 330], [640, 240], [420, 500]])
        for (const razao of [16 / 9, 9 / 16]) {
          const o = { ...base, n, W, H, razao }
          const r = encaixar(o)
          expect(r.cols * r.w + o.vao * (r.cols - 1)).toBeLessThanOrEqual(W + 1)
          if (r.cabe) expect(altura(o, r)).toBeLessThanOrEqual(H + 1)
        }
  })
  it('um cartão só usa a largura que pode', () => {
    expect(encaixar({ ...base, n: 1 })).toMatchObject({ cols: 1, w: 240, cabe: true })
  })
  it('em pé, numa área larga, ficam todos numa linha', () => {
    expect(encaixar({ ...base, W: 856, H: 330, razao: 9 / 16, max: 180 }).cols).toBe(6)
  })
  it('do mesmo tamanho, com mais colunas: menos linhas', () => {
    expect(encaixar({ ...base, n: 5, W: 1000, H: 1e5, max: 150 })).toMatchObject({ cols: 5, w: 150 })
  })
  describe('enchendo as linhas', () => {
    const cheio = { ...base, cheio: true, vao: 8, pe: 28 }
    it('as linhas vão de uma beira à outra', () => {
      for (const [n, W, H] of [[9, 386, 253], [9, 654, 310], [9, 266, 203], [8, 654, 240], [8, 386, 268]]) {
        const r = encaixar({ ...cheio, n, W, H, min: 52 })
        expect(r.cabe).toBe(true)
        expect(W - (r.cols * r.w + 8 * (r.cols - 1))).toBeLessThan(r.cols)
      }
    })
    it('uma última linha com um cartão só, apenas quando nada mais cabe', () => {
      expect(encaixar({ ...cheio, n: 4, W: 654, H: 290 }).cols).toBe(4)
      expect(encaixar({ ...cheio, n: 9, W: 386, H: 160, min: 58 }).cols).toBe(5)
      expect(encaixar({ ...cheio, n: 9, W: 266, H: 203, min: 58 }).cols).toBe(4)
    })
  })
  it('cartões demais: o menor tamanho, com a área rolando', () => {
    const r = encaixar({ ...base, n: 60 })
    expect(r.cabe).toBe(false)
    expect(r.w).toBeGreaterThanOrEqual(80)
  })
})

describe('sem lugar para o nome', () => {
  // cinco partes e o "Adicionar", num notebook: 260 px de largura por 92 de altura
  const partes: Encaixe = { n: 6, W: 260, H: 92, razao: 16 / 9, pe: 25, vao: 10, max: 320, min: 88 }
  it('os cartões perdem o nome e encolhem até caberem', () => {
    const r = encaixarOuApertar(partes, 64)
    expect(r).toMatchObject({ cols: 3, cabe: true, apertado: true })
    expect(altura({ ...partes, pe: 0 }, r)).toBeLessThanOrEqual(93)
  })
  it('com lugar, o nome fica; e se nem assim couber, a área rola com os cartões de sempre', () => {
    expect(encaixarOuApertar({ ...partes, H: 300 }, 64)).toMatchObject({ cabe: true, apertado: false })
    expect(encaixarOuApertar({ ...partes, H: 40 }, 64)).toEqual({ ...encaixar({ ...partes, H: 40 }), apertado: false })
    expect(encaixarOuApertar(partes)).toEqual({ ...encaixar(partes), apertado: false })
  })
})
