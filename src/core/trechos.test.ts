// O respiro antes de cada corte e o ajuste de frames na conta exata. O resto da conta é o do protótipo: quem confere são os
// gabaritos (core.test.ts, cortes.test.ts…), com calcRanges no modo dele.
import { describe, expect, it } from 'vitest'
import { calcRanges, pedacos } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'

const FPS = 30
const f = (n: number) => n / FPS
const arquivo = (dur: number) => [{ off: 0, dur }] as unknown as Fonte[]
const longo = arquivo(1000)
/** Uma fala com duas palavras coladas. */
const fala = (start: number, end: number, mais: Partial<Fala> = {}): Fala => {
  const m = (start + end) / 2
  return { type: 'row', start, end, cut: false, words: [{ t: 'a', s: start, e: m, cut: false }, { t: 'b', s: m, e: end, cut: false }], ...mais } as unknown as Fala
}
const trechos = (l: ItemRoteiro[], fontes = longo, prototipo = false) => calcRanges(l, fontes, FPS, prototipo).ranges.map((r) => [r.s, r.e])
const perto = (a: number[][], b: number[][]) => {
  expect(a.length).toBe(b.length)
  a.forEach((x, n) => x.forEach((v, k) => expect(v).toBeCloseTo(b[n][k], 6)))
}
const sorte = (a: number) => () => (a = (a * 16807) % 2147483647) / 2147483647

describe('respiro antes de um corte', () => {
  it('a fala sai 2 quadros depois do que saía', () => {
    const l = [fala(2, 4), fala(8, 10)]
    perto(trechos(l, longo, true), [[1.85, 4.12], [7.85, 10.12]])
    perto(trechos(l), [[1.85, 4.12 + f(2)], [7.85, 10.12 + f(2)]])
  })
  it('só no silêncio: não entra na fala seguinte, nem cortada; uma pausa cortada não segura', () => {
    perto(trechos([fala(2, 4), fala(4.15, 6, { cut: true })]), [[1.85, 4.15]])
    perto(trechos([fala(2, 4), fala(4.05, 6, { cut: true })]), [[1.85, 4.12]])
    perto(trechos([fala(2, 4), fala(4, 6, { cut: true, silencio: true, words: undefined })]), [[1.85, 4.12 + f(2)]])
  })
  it('antes de uma palavra cortada também, até onde ela começa', () => {
    const com = (s: number) => [fala(2, 9, { words: [{ t: 'a', s: 2, e: 4, cut: false }, { t: 'b', s, e: 7, cut: true }, { t: 'c', s: 8, e: 9, cut: false }] as Fala['words'] })]
    perto(trechos(com(5)), [[1.85, 4.04 + f(2)], [7.98, 9.12 + f(2)]])
    perto(trechos(com(4.05)), [[1.85, 4.05], [7.98, 9.12 + f(2)]])
    perto(trechos(com(4)), [[1.85, 4.04], [7.98, 9.12 + f(2)]])
  })
  it('nada passa do fim do arquivo', () => {
    perto(trechos([fala(2, 4)], arquivo(4.15)), [[1.85, 4.15]])
    perto(trechos([fala(2, 4)], arquivo(4.05)), [[1.85, 4.05]])
    const partes = [{ off: 0, dur: 4 }, { off: 6, dur: 5 }] as unknown as Fonte[]
    perto(trechos([fala(2, 4), fala(6, 8)], partes), [[1.85, 4], [6, 8.12 + f(2)]])
  })
  it('uma pausa curta continua inteira, e uma longa continua sendo cortada', () => {
    perto(trechos([fala(2, 4), fala(4.6, 6)]), [[1.85, 6.12 + f(2)]])
    perto(trechos([fala(2, 4), fala(4.7, 6)]), [[1.85, 4.12 + f(2)], [4.55, 6.12 + f(2)]])
  })
  it('o vídeo cresce no máximo 2 quadros por corte, e nenhum corte a mais aparece', () => {
    const rnd = sorte(11)
    for (let c = 0; c < 300; c++) {
      let t = 0
      const l = Array.from({ length: 8 }, () => {
        const s = t + rnd() * (rnd() < 0.5 ? 0.6 : 2)
        t = s + 0.3 + rnd() * 2
        return fala(s, t, { cut: rnd() < 0.3 })
      })
      const a = calcRanges(l, longo, FPS, true)
      const b = calcRanges(l, longo, FPS)
      expect(b.ranges.length).toBe(a.ranges.length)
      b.ranges.forEach((r, n) => {
        expect(r.s).toBeCloseTo(a.ranges[n].s, 6)
        expect(r.e - a.ranges[n].e).toBeGreaterThan(-1e-6)
        expect(r.e - a.ranges[n].e).toBeLessThan(f(2) + 1e-6)
      })
    }
  })
})

describe('ajuste de frames', () => {
  it('+3 frames são 3 frames e −3 também, no começo e no fim', () => {
    const base = calcRanges([fala(20, 24)], longo, FPS).edDur
    for (const k of ['padIniF', 'padFimF'] as const) {
      for (const pad of [-15, -3, -1, 1, 3, 30, 90]) expect(calcRanges([fala(20, 24, { [k]: pad })], longo, FPS).edDur - base).toBeCloseTo(f(pad), 6)
    }
  })
  it('entre duas falas emendadas, cortar tira o pedaço pedido do lado dela', () => {
    const l = (mais: Partial<Fala>, menos: Partial<Fala> = {}) => [fala(2, 4, menos), fala(4.3, 6, mais)]
    const base = calcRanges(l({}), longo, FPS)
    expect(base.ranges.length).toBe(1)
    const ini = calcRanges(l({ padIniF: -3 }), longo, FPS)
    expect(ini.ranges.length).toBe(2)
    expect(base.edDur - ini.edDur).toBeCloseTo(f(3), 6)
    expect(base.edDur - calcRanges(l({}, { padFimF: -3 }), longo, FPS).edDur).toBeCloseTo(f(3), 6)
    // e adicionar não muda nada: já está tudo ali
    expect(calcRanges(l({ padIniF: 9 }, { padFimF: 9 }), longo, FPS).edDur).toBeCloseTo(base.edDur, 6)
  })
  it('adicionar vai até encostar no vizinho, sem repetir nada', () => {
    const r = calcRanges([fala(2, 4, { padFimF: 90 }), fala(4, 6, { cut: true }), fala(6, 8, { padIniF: 90 })], longo, FPS)
    expect(r.edDur).toBeCloseTo(8.12 + f(2) - 1.85, 6)
    for (let n = 1; n < r.ranges.length; n++) expect(r.ranges[n].s).toBeGreaterThanOrEqual(r.ranges[n - 1].e - 1e-9)
  })
  it('um pedaço nunca some nem fica do avesso, e a ordem se mantém', () => {
    const rnd = sorte(5)
    const pad = () => (rnd() < 0.5 ? 0 : Math.round(rnd() * 105) - 15)
    for (let c = 0; c < 400; c++) {
      let t = rnd() * 0.2
      const l = Array.from({ length: 7 }, () => {
        const s = t + (rnd() < 0.4 ? 0 : rnd() * 1.2)
        t = s + 0.08 + rnd() * 1.6
        return fala(s, t, { cut: rnd() < 0.3, padIniF: pad(), padFimF: pad(), quebra: rnd() < 0.2 })
      })
      const ps = pedacos(l, arquivo(t + 0.05), FPS)
      ps.forEach((p, n) => {
        expect(p.e).toBeGreaterThan(p.s)
        if (n) expect(p.s).toBeGreaterThanOrEqual(ps[n - 1].e - 1e-9)
      })
    }
  })
})
