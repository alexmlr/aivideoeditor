import { describe, expect, it } from 'vitest'
import { clipeDaFala, fimNoVideo, pontasNoVideo, proximoRespiro, tocarRespiro, toquesRespiro } from './respiro'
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
  it('com folga dos dois lados, os quatro toques funcionam de 1 em 1', () => {
    const l = [fala(2, 4), fala(8, 10), fala(14, 16)]
    expect(toquesRespiro(l, 1, fontes, FPS)).toBe(15)
    expect(prox(l, 1, 'padIniF', 1)).toBe(1)
    expect(prox(l, 1, 'padFimF', -1)).toBe(-1)
    // e o vídeo muda exatamente 1 frame por toque
    const dur = (x: ItemRoteiro[]) => calcRanges(x, fontes, FPS).edDur
    let m: ItemRoteiro[] = l
    for (let n = 1; n <= 7; n++) {
      const antes = dur(m)
      m = tocarRespiro(m, 1, 'padIniF', 1, 1, fontes, FPS)
      expect((m[1] as Fala).padIniF).toBe(n)
      expect((dur(m) - antes) * FPS).toBeCloseTo(1, 6)
    }
    // com Shift, 5 de uma vez
    expect((tocarRespiro(l, 1, 'padFimF', -1, 5, fontes, FPS)[1] as Fala).padFimF).toBe(-5)
  })

  it('falas coladas: não há o que adicionar entre elas', () => {
    const l = [fala(2, 4), fala(4.1, 6), fala(6.1, 8)]
    expect(prox(l, 1, 'padIniF', 1)).toBeNull()
    expect(prox(l, 1, 'padFimF', 1)).toBeNull()
    // as pontas do grupo continuam livres
    expect(prox(l, 0, 'padIniF', 1)).toBe(1)
    expect(prox(l, 2, 'padFimF', 1)).toBe(1)
  })

  it('um trecho cortado entre as falas são frames que dá para devolver, até encostar na vizinha', () => {
    let l: ItemRoteiro[] = [fala(2, 4), fala(4, 5, { cut: true }), fala(5, 7)]
    expect(prox(l, 2, 'padIniF', 1)).toBe(1)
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
          const r = calcRanges(novo, f, FPS)
          for (const x of r.ranges) expect(x.e).toBeGreaterThan(x.s)
          // o número diz o que entrou ou saiu mesmo (só a sobra do limite é menor que um quadro)
          const frames = (r.edDur - calcRanges(l, f, FPS).edDur) * FPS
          expect(frames * s).toBeGreaterThan(0.5)
          expect(Math.abs(frames - (pad - ((l[i] as Fala)[k] || 0)))).toBeLessThan(1)
        }
        l = novo
      }
    }
  })
})

describe('onde a fala entra e sai do vídeo', () => {
  it('as pontas são as do trecho que toca', () => {
    const l = [fala(2, 4), fala(8, 10, { padIniF: 3, padFimF: -3 }), fala(14, 16)]
    const r = calcRanges(l, fontes, FPS).ranges[1]
    expect(pontasNoVideo(l, 1, fontes, FPS)).toEqual([r.s, r.e])
    expect(fimNoVideo(l, 1, fontes, FPS)).toBe(r.e)
    expect(pontasNoVideo([fala(2, 4, { cut: true })], 0, fontes, FPS)).toBeNull()
  })
  it('emendada na de baixo, a divisa fica na pausa e "só esta fala" para antes da palavra seguinte', () => {
    const l = [fala(2, 4), fala(4.5, 6)]
    expect(calcRanges(l, fontes, FPS).ranges.length).toBe(1)
    const [, fim] = pontasNoVideo(l, 0, fontes, FPS)!
    expect(fim).toBe(pontasNoVideo(l, 1, fontes, FPS)![0])
    expect(fim).toBeGreaterThan(4)
    expect(fim).toBeLessThanOrEqual(4.5)
    expect(fimNoVideo(l, 0, fontes, FPS)!).toBeLessThanOrEqual(fim)
    expect(fimNoVideo(l, 0, fontes, FPS)!).toBeCloseTo(4.12 + 2 / FPS, 6)
  })
  it('uma fala cortada logo depois segura o respiro do fim', () => {
    expect(pontasNoVideo([fala(2, 4), fala(4.15, 6, { cut: true }), fala(9, 10)], 0, fontes, FPS)![1]).toBeCloseTo(4.15, 6)
  })
  it('a primeira mantida, com falas cortadas antes, e a última, com cortadas depois', () => {
    const l = [fala(0, 1, { cut: true }), fala(1.2, 2, { cut: true }), fala(3, 5), fala(5.1, 6, { cut: true }), fala(6.2, 7, { cut: true })]
    const r = calcRanges(l, fontes, FPS).ranges
    expect(pontasNoVideo(l, 2, fontes, FPS)).toEqual([r[0].s, r[0].e])
  })
  it('o clipe é o mesmo enquanto a fala e as vizinhas forem as mesmas', () => {
    const l = [fala(2, 4), fala(5, 6, { cut: true }), fala(8, 10), fala(12, 14), fala(16, 18)]
    const c = clipeDaFala(l, 2, fontes, FPS)!
    expect(c.iniMin).toBeLessThan(c.ini)
    expect(c.fimMax).toBeGreaterThan(c.fim)
    // mexer longe não refaz; devolver a cortada de cima, sim
    expect(clipeDaFala([...l.slice(0, 4), fala(16, 17)], 2, fontes, FPS)).toBe(c)
    const volta = [l[0], fala(5, 6), ...l.slice(2)]
    expect(clipeDaFala(volta, 2, fontes, FPS)).not.toBe(c)
    expect(clipeDaFala(volta, 2, fontes, FPS)!.iniMin).toBeGreaterThan(c.iniMin)
  })
})
