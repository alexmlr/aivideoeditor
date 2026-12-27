// A rede que acha rostos, com um rosto desenhado por contas (nenhuma foto de ninguém). Os valores certos vieram de executar o arquivo
// original dela, nó por nó, num programa à parte.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { acharRostos, comum, lerPesos, type Achado } from './rostoRede'

const arquivo = readFileSync(new URL('./rosto.bin', import.meta.url))
const pesos = lerPesos(new Uint8Array(arquivo).buffer)

type Cor = [number, number, number]
/** Um quadro w × h com um rosto de raio r em cada um dos lugares. */
function desenho(w: number, h: number, rostos: [cx: number, cy: number, r: number][]) {
  const px = new Uint8ClampedArray(w * h * 4)
  const dentro = (x: number, y: number, ex: number, ey: number, a: number, b: number) => ((x - ex) / a) ** 2 + ((y - ey) / b) ** 2 < 1
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let c: Cor = [96 + 30 * (y / h), 110 + 20 * (x / w), 122]
      for (const [cx, cy, r] of rostos) {
        const [u, v] = [(x - cx) / r, (y - cy) / r]
        if (v > 1 && dentro(u, v, 0, 2.4, 2, 1.25)) c = [46, 58, 84] // a roupa
        if (Math.abs(u) < 0.36 && v > 0.6 && v < 1.45) c = [176, 126, 100] // o pescoço
        if (dentro(u, v, 0, -0.18, 0.98, 1.2)) c = [44, 32, 28] // o cabelo
        if (!dentro(u, v, 0, 0.1, 0.78, 1.05)) continue
        const s = 1 - 0.28 * Math.max(0, u + 0.1) - 0.1 * Math.abs(v)
        c = [214 * s, 164 * s, 136 * s]
        for (const l of [-0.32, 0.32]) {
          if (dentro(u, v, l, -0.05, 0.2, 0.13)) c = [c[0] * 0.78, c[1] * 0.74, c[2] * 0.72]
          if (dentro(u, v, l, -0.03, 0.14, 0.075)) c = [236, 232, 228]
          if (dentro(u, v, l, -0.03, 0.065, 0.075)) c = [38, 26, 22]
          if (dentro(u, v, l, -0.24, 0.19, 0.045)) c = [58, 40, 34]
        }
        if (dentro(u, v, 0.03, 0.28, 0.1, 0.17)) c = [c[0] * 0.9, c[1] * 0.86, c[2] * 0.84]
        for (const l of [-0.07, 0.07]) if (dentro(u, v, l, 0.4, 0.04, 0.025)) c = [96, 58, 48]
        if (dentro(u, v, 0, 0.64, 0.27, 0.085)) c = [168, 74, 72]
        if (dentro(u, v, 0, 0.635, 0.23, 0.018)) c = [92, 34, 36]
      }
      px.set([...c, 255], i)
    }
  return px
}
const caixa = ({ x0, y0, x1, y1 }: Achado) => [x0, y0, x1, y1].map(Math.round)

describe('a rede que acha rostos', () => {
  it('tem todos os números dela, com a licença dentro do arquivo', () => {
    expect(pesos).toHaveLength(50854)
    expect(pesos.every(Number.isFinite)).toBe(true)
    expect(arquivo.subarray(0, arquivo.indexOf(0)).toString()).toMatch(/MIT License[\s\S]*Copyright \(c\) 2020 Shiqi Yu/)
  })

  it('chega ao mesmo rosto, com a mesma certeza, que a rede original', () => {
    const a = acharRostos(desenho(160, 96, [[100, 44, 20]]), 160, 96, pesos)
    expect(a).toHaveLength(1)
    expect(caixa(a[0])).toEqual([86, 27, 116, 66])
    expect(a[0].x0).toBeCloseTo(85.99, 0)
    expect(a[0].nota).toBeCloseTo(0.9202, 2)
  })

  it('acha mais de um, de tamanhos diferentes, num quadro que não divide por 32', () => {
    const a = acharRostos(desenho(300, 170, [[80, 70, 34], [220, 90, 22]]), 300, 170, pesos)
    expect(a).toHaveLength(2)
    const [e, d] = [...a].sort((p, q) => p.x0 - q.x0)
    expect(comum(e, { x0: 55, y0: 40, x1: 107, y1: 112, nota: 1 })).toBeGreaterThan(0.6)
    expect(comum(d, { x0: 204, y0: 70, x1: 237, y1: 117, nota: 1 })).toBeGreaterThan(0.6)
  })

  it('sem ninguém, não acha nada', () => {
    expect(acharRostos(desenho(160, 96, []), 160, 96, pesos)).toEqual([])
    expect(acharRostos(new Uint8ClampedArray(64 * 64 * 4), 64, 64, pesos)).toEqual([])
  })
})
