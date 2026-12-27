// Um som curto da pessoa numa abertura mais comprida: ele se repete sem emenda.
import { describe, expect, it } from 'vitest'
import { prepararSom } from '../core/audio/sons'
import { repetido } from './meusSons'

const SR = 48000
const onda = (dur: number) => Float32Array.from({ length: Math.round(dur * SR) }, (_, i) => {
  const t = i / SR
  return 0.35 * Math.exp(-(t % 0.5) * 6) * Math.sin(2 * Math.PI * 220 * t) + 0.08 * Math.sin(2 * Math.PI * 330 * t)
})
const forca = (x: Float32Array, a: number, b: number) => {
  let s = 0
  for (let i = a; i < b; i++) s += x[i] * x[i]
  return 10 * Math.log10(s / (b - a) + 1e-12)
}
const salto = (x: Float32Array) => x.reduce((m, v, i) => (i ? Math.max(m, Math.abs(v - x[i - 1])) : m), 0)

describe('a música da abertura', () => {
  const curta = onda(3)
  const som = prepararSom(curta, curta, SR, 'trilha', true)
  it.each([4, 7, 15, 30])('dura os %s segundos pedidos, sem silêncio e sem estalo', (dur) => {
    const r = repetido(som, dur)
    expect([r.l.length, r.r.length]).toEqual([dur * SR, dur * SR])
    const medio = forca(som.l, 0, som.l.length)
    for (let s = 0; s + 0.5 <= dur; s += 0.5) expect(Math.abs(forca(r.l, s * SR, (s + 0.5) * SR) - medio), s + ' s').toBeLessThan(4)
    expect(salto(r.l)).toBeLessThan(salto(som.l) * 1.3)
    expect([r.lufs, r.pico]).toEqual([som.lufs, som.pico])
  })
  it('o som guardado não muda', () => {
    const antes = som.l.slice()
    repetido(som, 9)
    expect(som.l).toEqual(antes)
  })
})
