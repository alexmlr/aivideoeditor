// O véu por cima da foto de fundo de um modelo: numa foto escura (como a que a IA cria) ele afina, e ela aparece.
import { describe, expect, it } from 'vitest'
import { luzDosPontos, veuDaFoto } from './vinhetaDesenho'

/** Uma foto de faz de conta: [quantos pontos, o cinza deles (0 a 255)]. */
const foto = (...ps: [number, number][]) => ps.flatMap(([n, v]) => Array.from({ length: n }, () => [v, v, v, 255]).flat())

describe('a luz da foto', () => {
  it('é a das partes claras, sem uma lâmpada pequena mandar sozinha', () => {
    expect(luzDosPontos(foto([100, 255]))).toBeCloseTo(1, 5)
    expect(luzDosPontos(foto([80, 40], [20, 100]))).toBeCloseTo(100 / 255, 5)
    expect(luzDosPontos(foto([97, 40], [3, 255]))).toBeCloseTo(0.6, 5)
  })
  it('sem nenhum ponto, vale a de uma foto clara', () => expect(luzDosPontos([])).toBeCloseTo(0.85, 5))
})

describe('o véu', () => {
  it('numa foto clara é o do modelo; numa escura, bem mais fino', () => {
    for (const peso of [0.5, 0.62, 0.8]) {
      expect(veuDaFoto(peso, 0.85)).toBeCloseTo(peso, 5)
      expect(veuDaFoto(peso, 0.38)).toBeLessThan(peso - 0.2)
    }
  })
  it('atrás do texto, as partes claras nunca passam do brilho que uma foto clara teria', () => {
    for (const peso of [0.5, 0.62, 0.8])
      for (let luz = 0.02; luz <= 1; luz += 0.02) {
        const v = veuDaFoto(peso, luz)
        expect(v).toBeGreaterThanOrEqual(0.22)
        expect((1 - v) * luz).toBeLessThanOrEqual((1 - peso) * 0.85 + 1e-9 + (luz > 0.85 ? 0.03 : 0))
      }
  })
})
