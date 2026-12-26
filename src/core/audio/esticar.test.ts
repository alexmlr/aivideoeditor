import { describe, expect, it } from 'vitest'
import { ESTICA_MUSICA, ESTICA_VOZ, Esticador, esticar, type LerSom } from './esticar'

const SR = 48000
const nada = async () => {}
const tom = (hz: number, s: number, g = 0.5) => Float32Array.from({ length: Math.round(s * SR) }, (_, i) => g * Math.sin((2 * Math.PI * hz * i) / SR))
/** Quantas vezes por segundo a onda passa do negativo para o positivo. */
const altura = (x: Float32Array) => {
  let n = 0
  let a = -1
  let b = -1
  for (let i = 1; i < x.length; i++)
    if (x[i - 1] < 0 && x[i] >= 0) {
      if (a < 0) a = i
      b = i
      n++
    }
  return ((n - 1) * SR) / (b - a)
}
const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length)

describe('esticar', () => {
  for (const [nome, o] of [['voz', ESTICA_VOZ], ['música', ESTICA_MUSICA]] as const)
    for (const v of [0.5, 0.75, 1.25, 1.5, 2, 3])
      it(nome + ' a ' + v * 100 + '%: muda a duração, não o tom nem o volume', async () => {
        const x = tom(220, 3)
        const y = await esticar(x, x, v, SR, o, nada)
        expect(y.l.length).toBe(Math.ceil(x.length / v))
        const meio = y.l.subarray(Math.round(0.1 * SR), y.l.length - Math.round(0.1 * SR))
        expect(altura(meio)).toBeCloseTo(220, 0)
        expect(rms(meio)).toBeGreaterThan(0.5 * Math.SQRT1_2 * 0.96)
        expect(rms(meio)).toBeLessThan(0.5 * Math.SQRT1_2 * 1.02)
      })

  it('a 100% o som sai igual', async () => {
    const x = Float32Array.from({ length: SR }, (_, i) => 0.3 * Math.sin(i / 17) + 0.2 * Math.sin(i / 5.3))
    const y = await esticar(x, x, 1, SR, ESTICA_VOZ, nada)
    let erro = 0
    for (let i = 1000; i < x.length - 1000; i++) erro = Math.max(erro, Math.abs(y.l[i] - x[i]))
    expect(erro).toBeLessThan(1e-6)
  })

  it('cada coisa toca na hora dela', async () => {
    // um som que começa em 1 s e para em 2 s
    const x = tom(300, 3).map((s, i) => (i > SR && i < 2 * SR ? s : 0))
    for (const v of [0.5, 1.5, 2]) {
      const y = await esticar(x, x, v, SR, ESTICA_VOZ, nada)
      const a = y.l.findIndex((s) => Math.abs(s) > 0.1) / SR
      const b = y.l.findLastIndex((s) => Math.abs(s) > 0.1) / SR
      expect(Math.abs(a - 1 / v)).toBeLessThan(0.03)
      expect(Math.abs(b - 2 / v)).toBeLessThan(0.03)
    }
  })

  it('em blocos curtos dá o mesmo que de uma vez, e os dois lados andam juntos', async () => {
    const x = tom(180, 1)
    const z = tom(260, 1)
    const ler: LerSom = (a, b, p) => {
      for (let i = 0; i < a.length; i++) {
        a[i] = x[p + i] ?? 0
        b[i] = z[p + i] ?? 0
      }
    }
    const inteiro = await esticar(x, z, 1.5, SR, ESTICA_VOZ, nada)
    const e = new Esticador(ler, SR)
    const l = new Float32Array(128)
    const r = new Float32Array(128)
    for (let i = 0; i + 128 < inteiro.l.length; i += 128) {
      e.passar(l, r, i * 1.5, 1.5)
      for (let k = 0; k < 128; k += 31) {
        expect(l[k]).toBeCloseTo(inteiro.l[i + k], 5)
        expect(r[k]).toBeCloseTo(inteiro.r[i + k], 5)
      }
    }
  })

  it('depois de um salto, passa de um ponto para o outro sem estalo', () => {
    const x = tom(200, 4)
    const e = new Esticador((a, b, p) => {
      for (let i = 0; i < a.length; i++) a[i] = b[i] = x[p + i] ?? 0
    }, SR)
    const l = new Float32Array(SR)
    const r = new Float32Array(SR)
    e.passar(l.subarray(0, SR / 2), r.subarray(0, SR / 2), 0, 2)
    e.passar(l.subarray(SR / 2), r.subarray(SR / 2), 2.7 * SR, 2)
    let degrau = 0
    for (let i = 2000; i < l.length; i++) degrau = Math.max(degrau, Math.abs(l[i] - l[i - 1]))
    // (o próprio tom anda no máximo 0,013 por amostra)
    expect(degrau).toBeLessThan(0.02)
  })

  it('a música inteira é feita em pedaços, com uma folga entre eles', async () => {
    let n = 0
    const x = tom(150, 10)
    await esticar(x, x, 2, SR, ESTICA_MUSICA, async () => void n++, SR)
    expect(n).toBe(4)
  })
})
