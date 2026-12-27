import { describe, expect, it } from 'vitest'
import { cabecaToda, juntarCaixas, longeDosRostos, porCima, type Caixa } from './motionLugar'

const Q = { w: 1920, h: 1080 }
const G = { lado: 96, topo: 104, base: 232, aperto: { topo: 56, base: 110 } }
const PE = { w: 1080, h: 1920 }
const GPE = { lado: 72, topo: 236, base: 440, aperto: { topo: 130, base: 360 } }
const caixa = (x0: number, y0: number, x1: number, y1: number): Caixa => ({ x0, y0, x1, y1 })
const onde = (w: number, h: number, { x, y, s }: { x: number; y: number; s: number }) => caixa(x, y, x + w * s, y + h * s)

describe('longe do rosto', () => {
  it('no lugar livre, não muda nada', () => {
    const de = { x: 96, y: 104, s: 1 }
    expect(longeDosRostos(600, 200, de, [], Q, G)).toBe(de)
    expect(longeDosRostos(600, 200, de, [caixa(800, 200, 1100, 560)], Q, G)).toBe(de)
  })

  it('em cima do rosto, vai para o lugar livre mais perto, sem encolher', () => {
    // o rosto no canto de cima, à esquerda: o motion passa para a direita dele
    const rosto = caixa(150, 100, 520, 560)
    const x = longeDosRostos(700, 260, { x: 96, y: 104, s: 1 }, [rosto], Q, G)
    expect(x.s).toBe(1)
    expect(x.y).toBe(104)
    expect(x.x).toBeGreaterThanOrEqual(rosto.x1)
    expect(porCima(onde(700, 260, x), [rosto])).toBe(0)
  })

  it('o que só cabe menor encolhe, e o que não cabe em lugar nenhum cobre o mínimo', () => {
    const rosto = caixa(330, 220, 812, 868)
    const alto = longeDosRostos(700, 640, { x: 190, y: 538, s: 1 }, [rosto], PE, GPE)
    expect(alto.s).toBeLessThan(1)
    expect(alto.s).toBeGreaterThan(0.75)
    expect(porCima(onde(700, 640, alto), [rosto])).toBe(0)
    // o rosto toma quase o quadro todo
    const enorme = caixa(40, 200, 1040, 1500)
    const y = longeDosRostos(900, 500, { x: 90, y: 700, s: 1 }, [enorme], PE, GPE)
    expect(porCima(onde(900, 500, y), [enorme])).toBeLessThan(porCima(caixa(90, 700, 990, 1200), [enorme]) / 2)
  })

  it('desvia de todas as pessoas, em qualquer lugar em que elas estejam', () => {
    const pessoas = [caixa(300, 200, 560, 560), caixa(1300, 180, 1580, 560)]
    for (const [w, h] of [[700, 180], [520, 300], [1200, 240]])
      for (const de of [{ x: 96, y: 104, s: 1 }, { x: (1920 - w) / 2, y: 300, s: 1 }, { x: 1824 - w, y: 104, s: 1 }]) {
        const b = onde(w, h, longeDosRostos(w, h, de, pessoas, Q, G))
        expect(porCima(b, pessoas)).toBe(0)
        expect(b.x0).toBeGreaterThanOrEqual(G.lado - 1)
        expect(b.x1).toBeLessThanOrEqual(1920 - G.lado + 1)
        expect(b.y0).toBeGreaterThanOrEqual(G.aperto.topo)
        expect(b.y1).toBeLessThanOrEqual(1080 - G.aperto.base + 1)
      }
  })

  it('a mesma pergunta dá sempre a mesma resposta: a prévia e a exportação concordam', () => {
    const f = () => longeDosRostos(640, 300, { x: 640, y: 390, s: 1 }, [caixa(820, 160, 1120, 640)], Q, G)
    expect(f()).toEqual(f())
  })
})

describe('as cabeças', () => {
  it('a cabeça passa do rosto: o cabelo em cima, as orelhas dos lados', () => {
    const c = cabecaToda(caixa(100, 100, 200, 200))
    expect(c.y0).toBeCloseTo(62)
    expect(c.x0).toBeCloseTo(78)
    expect(c.x1).toBeCloseTo(122 + 100)
    expect(c.y1).toBeCloseTo(210)
  })

  it('por onde a mesma cabeça passou vira uma caixa só, mesmo quando é a última que liga as outras', () => {
    const [a, b, meio, longe] = [caixa(0, 0, 10, 10), caixa(18, 0, 28, 10), caixa(8, 2, 20, 12), caixa(100, 0, 110, 10)]
    expect(juntarCaixas([a, b, longe])).toHaveLength(3)
    const js = juntarCaixas([a, b, longe, meio])
    expect(js).toHaveLength(2)
    expect(js).toContainEqual(caixa(0, 0, 28, 12))
  })
})
