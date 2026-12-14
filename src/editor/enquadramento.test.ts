import { describe, expect, it } from 'vitest'
import { anguloComIma, geoMidia, girarPonto } from './enquadramento'

describe('rotação da mídia', () => {
  it('ímã de 45 em 45 graus (a 5°), sempre entre -180 e 180', () => {
    expect(anguloComIma(43)).toBe(45)
    expect(anguloComIma(-52)).toBe(-52)
    expect(anguloComIma(-48)).toBe(-45)
    expect(anguloComIma(3.2)).toBe(0)
    expect(anguloComIma(272)).toBe(-90)
    expect(anguloComIma(181)).toBe(180)
  })
  it('girar um ponto e desgirar volta ao mesmo lugar', () => {
    const [x, y] = girarPonto(10, 0, 0, 0, 90)
    expect(x).toBeCloseTo(0, 9)
    expect(y).toBeCloseTo(10, 9)
    const [a, b] = girarPonto(...girarPonto(7, 3, 2, 1, 33), 2, 1, -33)
    expect(a).toBeCloseTo(7, 9)
    expect(b).toBeCloseTo(3, 9)
  })
  it('geometria: mídia quadrada a 60% num quadro vertical, com recorte', () => {
    const g = geoMidia({ z: 0.6, ox: 0.1, oy: 0, c: [0.25, 0, 0, 0] }, 1000, 1000, 90, 160)
    expect(g.cx).toBe(54)
    expect(g.full.width).toBeCloseTo(96, 6)
    expect(g.vis.l).toBeCloseTo(g.full.left + 24, 6)
  })
})
