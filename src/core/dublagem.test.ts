import { describe, expect, it } from 'vitest'
import { alvosDub, cabemLetras, encaixarDub, letrasIguais, palavrasDub } from './dublagem'
import type { FalaComTempo } from './publicar'

const f = (n: number, w0: number, w1: number): FalaComTempo => ({ n, uid: n, spk: null, t: 'fala ' + n, ini: w0 - 0.15, fim: w1 + 0.1, w0, w1, T: [100 + w0 - 0.15, 100 + w1 + 0.1], W: [100 + w0, 100 + w1] })
const fontes = [{ id: 3, off: 90, dur: 200 }]
const letras = (t: string, cada = 0.1) => ({ c: [...t], s: [...t].map((_, i) => i * cada), e: [...t].map((_, i) => (i + 1) * cada) })

describe('alvosDub', () => {
  const as = alvosDub([f(1, 0.2, 2), f(2, 2.3, 5), f(3, 9, 11)], fontes, 11.3)
  it('cada fala pode usar a pausa seguinte, sem encostar na próxima', () => {
    expect(as.map((a) => [a.ini, a.fim])).toEqual([[0.2, 2], [2.3, 5], [9, 11]])
    expect(as[0].ate).toBeCloseTo(2.24, 6)
    expect(as[1].ate).toBeCloseTo(5.8, 6)
    expect(as[2].ate).toBeCloseTo(11.3, 6)
  })
  it('presa à parte do vídeo', () => {
    expect(as[1]).toMatchObject({ f: 3, o: 'fala 2' })
    expect([as[1].s, as[1].e]).toEqual([expect.closeTo(12.3, 6), expect.closeTo(15, 6)])
  })
  it('quantas letras cabem depende do idioma', () => {
    expect(cabemLetras(as[1], 'en')).toBe(55)
    expect(cabemLetras(as[1], 'zh')).toBeLessThan(20)
    expect(cabemLetras(as[1], 'pt-BR')).toBe(cabemLetras(as[1], 'pt-PT'))
    expect(cabemLetras({ ini: 0, ate: 0.1 }, 'en')).toBe(4)
  })
})

describe('encaixarDub', () => {
  const a = (ini: number, fim: number, ate: number, dur: number) => ({ ini, fim, ate, dur })
  it('a que cabe toca no tempo dela; a curta, um pouco mais devagar', () => {
    const [x, y] = encaixarDub([a(0, 2, 2.4, 2.2), a(3, 6, 6.5, 1)], 10)
    expect(x).toEqual({ t: 0, v: 1 })
    expect(y).toEqual({ t: 3, v: 0.94 })
  })
  it('a comprida é apressada só até onde não fica estranho; a seguinte espera por ela e recupera', () => {
    const es = encaixarDub([a(0, 2, 2, 4), a(2.1, 5, 5, 2.4), a(5.2, 7, 7.5, 1.7)], 10)
    expect(es[0].v).toBe(1.25)
    // acabou em 3,2: a segunda não começa antes
    expect(es[1].t).toBeCloseTo(3.26, 5)
    expect(es[1].t + 2.4 / es[1].v).toBeLessThanOrEqual(5.2 + 0.2)
    // nenhuma passa por cima da outra
    const durs = [4, 2.4, 1.7]
    es.forEach((e, i) => i && expect(e.t).toBeGreaterThanOrEqual(es[i - 1].t + durs[i - 1] / es[i - 1].v))
  })
  it('a última cabe no vídeo', () => {
    const [x] = encaixarDub([a(8, 9.5, 10, 3)], 10)
    expect(x.t + 3 / x.v).toBeCloseTo(10, 2)
  })
})

describe('palavrasDub', () => {
  it('cada palavra com o tempo dela, sem contar a pontuação', () => {
    const ws = palavrasDub(letras('Hi, you — ok!'), 'en', false)
    expect(ws.map((w) => w.t)).toEqual(['Hi,', 'you —', 'ok!'])
    expect(ws[0]).toMatchObject({ s: 0 })
    expect(ws[0].e).toBeCloseTo(0.2, 6)
    expect(ws[1].s).toBeCloseTo(0.4, 6)
    expect(ws[2].e).toBeCloseTo(1.2, 6)
  })
  it('num idioma sem espaços, o navegador separa as palavras', () => {
    const t = '今日は動画を編集します。'
    const ws = palavrasDub(letras(t), 'ja', true)
    expect(ws.map((w) => w.t).join('')).toBe(t)
    expect(ws.length).toBeGreaterThan(3)
    expect(ws[ws.length - 1].t.endsWith('。')).toBe(true)
    ws.forEach((w, i) => i && expect(w.s).toBeGreaterThanOrEqual(ws[i - 1].s))
  })
  it('sem o tempo das letras, elas dividem o som por igual', () => {
    const ws = palavrasDub(letrasIguais('Good day', 0.1, 0.9), 'en', false)
    expect(ws.map((w) => w.t)).toEqual(['Good', 'day'])
    expect(ws[0].s).toBeCloseTo(0.1, 6)
    expect(ws[0].e).toBeCloseTo(0.5, 6)
    expect(ws[1].e).toBeCloseTo(0.9, 6)
  })
  it('a resposta pode trazer mais de um caractere por vez', () => {
    const ws = palavrasDub({ c: ['Good', ' ', 'mor', 'ning'], s: [0, 0.4, 0.5, 0.7], e: [0.4, 0.5, 0.7, 1] }, 'en', false)
    expect(ws).toEqual([{ t: 'Good', s: 0, e: 0.4 }, { t: 'morning', s: 0.5, e: 1 }])
  })
})
