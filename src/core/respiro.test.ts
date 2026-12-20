import { describe, expect, it } from 'vitest'
import { proximoRespiro, tocarRespiro, toquesRespiro } from './respiro'
import { calcRanges } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'

const FPS = 30
const fontes = [{ off: 0, dur: 20 }] as unknown as Fonte[]
const fala = (start: number, end: number, mais: Partial<Fala> = {}): Fala => {
  const m = (start + end) / 2
  return { type: 'row', start, end, cut: false, words: [{ t: 'a', s: start, e: m, cut: false }, { t: 'b', s: m, e: end, cut: false }], ...mais } as unknown as Fala
}
const prox = (l: ItemRoteiro[], i: number, k: 'padIniF' | 'padFimF', s: 1 | -1, f = fontes) => proximoRespiro(l, i, k, s, f, FPS)

describe('cortes finos: há frames para cortar ou adicionar?', () => {
  it('com folga dos dois lados, os quatro toques funcionam de 3 em 3', () => {
    const l = [fala(2, 4), fala(8, 10), fala(14, 16)]
    expect(toquesRespiro(l, 1, fontes, FPS)).toBe(15)
    expect(prox(l, 1, 'padIniF', 1)).toBe(3)
    expect(prox(l, 1, 'padFimF', -1)).toBe(-3)
  })

  it('falas coladas: não há o que adicionar entre elas', () => {
    const l = [fala(2, 4), fala(4.1, 6), fala(6.1, 8)]
    expect(prox(l, 1, 'padIniF', 1)).toBeNull()
    expect(prox(l, 1, 'padFimF', 1)).toBeNull()
    // as pontas do grupo continuam livres
    expect(prox(l, 0, 'padIniF', 1)).toBe(3)
    expect(prox(l, 2, 'padFimF', 1)).toBe(3)
  })

  it('um trecho cortado entre as falas são frames que dá para devolver, até encostar na vizinha', () => {
    let l: ItemRoteiro[] = [fala(2, 4), fala(4, 5, { cut: true }), fala(5, 7)]
    expect(prox(l, 2, 'padIniF', 1)).toBe(3)
    l = tocarRespiro(l, 2, 'padIniF', 1, 99, fontes, FPS)
    const pad = (l[2] as Fala).padIniF!
    expect(pad).toBeGreaterThan(15)
    expect(pad).toBeLessThanOrEqual(30)
    expect(prox(l, 2, 'padIniF', 1)).toBeNull()
    // e nunca passa por cima da fala de cima
    expect(calcRanges(l, fontes, FPS).edDur).toBeLessThan(5.5)
  })

  it('começo e fim do arquivo', () => {
    const l = [fala(0, 2), fala(18, 20)]
    expect(prox(l, 0, 'padIniF', 1)).toBeNull()
    expect(prox(l, 0, 'padIniF', -1)).not.toBeNull()
    expect(prox(l, 1, 'padFimF', 1)).toBeNull()
    expect(prox(l, 1, 'padFimF', -1)).not.toBeNull()
  })

  it('começo e fim de cada parte', () => {
    const partes = [{ off: 0, dur: 5 }, { off: 7, dur: 5 }] as unknown as Fonte[]
    const l = [fala(2, 5, { parte: 0 }), fala(7, 9, { parte: 1 })]
    expect(prox(l, 0, 'padFimF', 1, partes)).toBeNull()
    expect(prox(l, 1, 'padIniF', 1, partes)).toBeNull()
    expect(prox(l, 1, 'padFimF', 1, partes)).not.toBeNull()
  })

  it('limites de -15 e +90, e fala curta demais para cortar', () => {
    expect(prox([fala(8, 10, { padIniF: 90 })], 0, 'padIniF', 1)).toBeNull()
    expect(prox([fala(8, 10, { padIniF: -15 })], 0, 'padIniF', -1)).toBeNull()
    const curta = tocarRespiro([fala(8, 8.2)], 0, 'padFimF', -1, 9, fontes, FPS)
    expect((curta[0] as Fala).padFimF).toBeGreaterThan(-9)
    expect(calcRanges(curta, fontes, FPS).edDur).toBeGreaterThan(0)
  })

  it('cortar e devolver volta para o 0', () => {
    const l = [fala(2, 4), fala(4.1, 6)]
    const c = tocarRespiro(l, 1, 'padIniF', -1, 1, fontes, FPS)
    expect((c[1] as Fala).padIniF).toBeLessThan(0)
    const v = tocarRespiro(c, 1, 'padIniF', 1, 5, fontes, FPS)
    expect((v[1] as Fala).padIniF).toBe(0)
    expect(prox(v, 1, 'padIniF', 1)).toBeNull()
  })

  it('todo toque ligado muda a duração; o desligado não mudaria', () => {
    let a = 7
    const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647
    for (let c = 0; c < 200; c++) {
      let t = rnd() * 0.3
      let l: ItemRoteiro[] = []
      for (let n = 0; n < 7; n++) {
        const s = t + (rnd() < 0.5 ? rnd() * 0.3 : rnd() * 1.5)
        const e = s + 0.4 + rnd() * 1.5
        l.push(fala(s, e, { cut: rnd() < 0.3 }))
        t = e
      }
      const f = [{ off: 0, dur: t + 0.1 }] as unknown as Fonte[]
      for (let n = 0; n < 12; n++) {
        const i = Math.floor(rnd() * 7)
        const k = rnd() < 0.5 ? 'padIniF' : 'padFimF'
        const s = rnd() < 0.5 ? 1 : -1
        const pad = proximoRespiro(l, i, k, s, f, FPS)
        const novo = tocarRespiro(l, i, k, s, 1, f, FPS)
        if (pad == null) expect(novo).toBe(l)
        else {
          expect((novo[i] as Fala)[k]).toBe(pad)
          expect(pad).toBeGreaterThanOrEqual(-15)
          expect(pad).toBeLessThanOrEqual(90)
          const r = calcRanges(novo, f, FPS).ranges
          for (const x of r) expect(x.e).toBeGreaterThan(x.s)
        }
        l = novo
      }
    }
  })
})
