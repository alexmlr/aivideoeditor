import { describe, expect, it } from 'vitest'
import { enqLimites } from './enquadramento'
import { enqPronto, nitidoAte, PRONTOS, qualPronto, rostoDoMeio } from './enqPronto'

/** Onde um ponto do arquivo (0 a 1) cai no quadro (0 a 1). */
const noQuadro = (e: { z: number; ox: number; oy: number }, x: number, y: number, w: number, h: number, vertical: boolean) => {
  const qa = vertical ? 9 / 16 : 16 / 9
  const ar = w / h
  return [0.5 + e.ox + (x - 0.5) * e.z * Math.max(1, ar / qa), 0.5 + e.oy + (y - 0.5) * e.z * Math.max(1, qa / ar)]
}
const caixa = (x: number, y: number, h: number, w = h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 })

describe('enquadramentos prontos', () => {
  it('aberto é o padrão: 100% e centralizado', () => {
    expect(enqPronto('aberto', caixa(0.2, 0.3, 0.2), 3840, 2160, false)).toEqual({ z: 1, ox: 0, oy: 0 })
  })

  it('médio e close põem o rosto no meio do quadro, um pouco acima do centro', () => {
    const r = caixa(0.42, 0.45, 0.2, 0.12)
    for (const id of ['medio', 'close'] as const) {
      const e = enqPronto(id, r, 1920, 1080, false)
      const [x, y] = noQuadro(e, 0.42, 0.45, 1920, 1080, false)
      expect(x).toBeCloseTo(0.5, 2)
      expect(y).toBeCloseTo(0.42, 2)
    }
  })

  it('o close é sempre mais perto que o médio, com o rosto de qualquer tamanho', () => {
    for (const vertical of [false, true])
      for (const alto of [0.03, 0.1, 0.2, 0.35, 0.6]) {
        const [w, h] = vertical ? [1080, 1920] : [1920, 1080]
        const zs = PRONTOS.map((p) => enqPronto(p.id, caixa(0.5, 0.4, alto), w, h, vertical).z)
        expect(zs[0]).toBe(1)
        expect(zs[1]).toBeGreaterThan(zs[0])
        expect(zs[2]).toBeGreaterThan(zs[1])
      }
  })

  it('rosto na beira: chega o mais perto que dá, sem aparecer borda', () => {
    const e = enqPronto('close', caixa(0.05, 0.1, 0.25), 1920, 1080, false)
    const l = enqLimites(1920, 1080, e.z, false)
    expect(Math.abs(e.ox)).toBeLessThanOrEqual(l.x + 1e-9)
    expect(Math.abs(e.oy)).toBeLessThanOrEqual(l.y + 1e-9)
    expect(e.ox).toBeCloseTo(l.x)
  })

  it('vídeo deitado num quadro em pé: acha o rosto que está de lado', () => {
    const e = enqPronto('medio', caixa(0.7, 0.4, 0.25, 0.14), 1920, 1080, true)
    expect(noQuadro(e, 0.7, 0.4, 1920, 1080, true)[0]).toBeCloseTo(0.5, 2)
  })

  it('sem rosto, os três continuam diferentes', () => {
    const zs = PRONTOS.map((p) => enqPronto(p.id, null, 1920, 1080, false).z)
    expect(zs).toEqual([1, 1.25, 1.6])
  })

  it('diz qual dos prontos está valendo, e nenhum depois de um ajuste', () => {
    const r = caixa(0.5, 0.4, 0.2)
    const e = enqPronto('close', r, 1920, 1080, false)
    expect(qualPronto(e, r, 1920, 1080, false)).toBe('close')
    expect(qualPronto({ z: 1, ox: 0, oy: 0 }, r, 1920, 1080, false)).toBe('aberto')
    expect(qualPronto({ ...e, z: e.z + 0.1 }, r, 1920, 1080, false)).toBeNull()
    expect(qualPronto({ z: 1, ox: 0, oy: 0, r: 5 }, r, 1920, 1080, false)).toBeNull()
  })
})

describe('o rosto de quem fala', () => {
  it('usa o maior de cada quadro e o do meio entre eles', () => {
    const r = rostoDoMeio([[caixa(0.5, 0.4, 0.2), caixa(0.9, 0.2, 0.06)], [], [caixa(0.52, 0.41, 0.2)], [caixa(0.1, 0.8, 0.5)]])!
    expect((r.x0 + r.x1) / 2).toBeCloseTo(0.5, 1)
  })
  it('nenhum rosto: null', () => {
    expect(rostoDoMeio([[], []])).toBeNull()
    expect(rostoDoMeio([])).toBeNull()
  })
})

it('até que zoom o vídeo continua nítido', () => {
  expect(nitidoAte(3840, 2160, false)).toBeCloseTo(2)
  expect(nitidoAte(1920, 1080, false)).toBeCloseTo(1)
  expect(nitidoAte(2160, 3840, true)).toBeCloseTo(2)
  // deitado num quadro em pé: só um pedaço dele aparece
  expect(nitidoAte(3840, 2160, true)).toBeCloseTo(1.125)
  expect(nitidoAte(undefined, undefined, false)).toBe(1)
})
