import { describe, expect, it } from 'vitest'
import { forcaEntre, ondaDo, PONTOS } from './onda'

const SR = 8000
/** Um segundo de cada força. */
const som = (...fs: number[]) => {
  const l = new Float32Array(fs.length * SR)
  fs.forEach((f, k) => {
    for (let i = 0; i < SR; i++) l[k * SR + i] = f * Math.sin(i)
  })
  return { l, r: l.slice() }
}

describe('o desenho do som', () => {
  it('tem um ponto a cada 20 ms, e o mais forte vale 1', () => {
    const o = ondaDo(som(0.1, 0.5, 0.25), SR)
    expect(o).toHaveLength(3 * PONTOS)
    expect(Math.max(...o)).toBeCloseTo(1, 5)
    expect(o[20]).toBeCloseTo(0.2, 1)
    expect(o[70]).toBeGreaterThan(0.95)
    expect(o[120]).toBeCloseTo(0.5, 1)
  })
  it('é feito uma vez só para cada som', () => {
    const s = som(0.3)
    expect(ondaDo(s, SR)).toBe(ondaDo(s, SR))
  })
  it('um som mudo não vira erro', () => expect(Math.max(...ondaDo(som(0), SR))).toBe(0))
  it('acha a força de um pedaço, por menor que ele seja, e fora do som é zero', () => {
    const o = ondaDo(som(0, 0.5, 0), SR)
    expect(forcaEntre(o, 0, 0.9)).toBe(0)
    expect(forcaEntre(o, 0.5, 1.5)).toBeGreaterThan(0.95)
    expect(forcaEntre(o, 1.5, 1.5001)).toBeGreaterThan(0.95)
    expect(forcaEntre(o, 5, 6)).toBe(0)
  })
})
