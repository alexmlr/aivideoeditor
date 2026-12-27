import { describe, expect, it } from 'vitest'
import { ouvirTrecho, temMusica, temposDoMosaico, trechosDeAmostra, trocasDeImagem } from './ritmo'

describe('trocas de imagem', () => {
  const parado = (n: number, base = 0.012) => Array.from({ length: n }, (_, i) => base + 0.004 * Math.sin(i * 1.7))
  it('conta os cortes no meio de alguém falando', () => {
    const d = parado(80)
    for (const i of [12, 30, 55]) d[i] = 0.14
    expect(trocasDeImagem(d, 0.25)).toEqual([3, 7.5, 13.75])
  })
  it('um movimento forte e contínuo não é corte', () => expect(trocasDeImagem(parado(60, 0.09), 0.25)).toEqual([]))
  it('uma diferença pequena não conta, mesmo numa cena parada', () => {
    const d = parado(60, 0.004)
    d[20] = 0.04
    expect(trocasDeImagem(d, 0.25)).toEqual([])
  })
  it('uma transição de vários quadros conta uma vez', () => {
    const d = parado(60)
    d[20] = 0.12
    d[21] = 0.13
    expect(trocasDeImagem(d, 0.25)).toEqual([5])
  })
  it('sem quadros, nada', () => expect(trocasDeImagem([], 0.25)).toEqual([]))
})

describe('música de fundo', () => {
  const SR = 48000
  const S = 6
  /** Uma voz: harmônicos que sobem e descem sem parar, em sílabas, com silêncio entre as palavras. */
  const fala = (() => {
    const o = new Float32Array(SR * S)
    let fase = 0
    for (let i = 0; i < o.length; i++) {
      const t = i / SR
      fase += (2 * Math.PI * (130 + 28 * Math.sin(2 * Math.PI * 1.3 * t) + 9 * Math.sin(2 * Math.PI * 3.1 * t))) / SR
      const forca = t % 0.6 < 0.42 ? Math.sin((Math.PI * (t % 0.14)) / 0.14) ** 0.5 : 0
      for (let h = 1; h <= 24; h++) o[i] += (Math.sin(h * fase) / h ** 1.5) * 0.15 * forca
    }
    return o
  })()
  const com = (f: (t: number, i: number) => number) => fala.map((v, i) => v + f(i / SR, i))
  const acorde = (amp: number) => (t: number) => [220, 277.2, 329.6].reduce((a, f) => a + [1, 2, 3, 4, 5, 6].reduce((b, h) => b + Math.sin(2 * Math.PI * f * h * t) / h, 0), 0) * amp
  let semente = 7
  const chiado = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff - 1) * 0.004
  const diz = (...xs: Float32Array[]) => temMusica(xs.map((x) => ouvirTrecho(x, SR)))

  it('a voz sozinha tem buracos de silêncio', () => expect(diz(fala)).toBe(false))
  it('um acorde por baixo da voz é música', () => expect(diz(com(acorde(0.02)))).toBe(true))
  it('basta a música aparecer num pedaço (o fim do vídeo, sem voz)', () => {
    const fim = Float32Array.from({ length: SR * 3 }, (_, i) => acorde(0.02)(i / SR))
    expect(diz(fala, fim)).toBe(true)
  })
  it('com um chiado de fundo, não dá para saber', () => expect(diz(com(chiado))).toBe(null))
  it('quase sem som, ou som de menos, também não', () => {
    expect(diz(new Float32Array(SR * S))).toBe(null)
    expect(diz(fala.map((v) => v * 0.001))).toBe(null)
    expect(diz(fala.slice(0, SR))).toBe(null)
    expect(temMusica([])).toBe(null)
  })
  it('vale para outras taxas de amostragem', () => {
    const x = com(acorde(0.02))
    expect(temMusica([ouvirTrecho(x.filter((_, i) => i % 2 === 0), 24000)])).toBe(true)
    expect(temMusica([ouvirTrecho(fala.filter((_, i) => i % 2 === 0), 24000)])).toBe(false)
  })
})

describe('amostras', () => {
  it('um vídeo curto é medido inteiro', () => expect(trechosDeAmostra(48)).toEqual([[0, 48]]))
  it('num longo, o começo, o meio e o fim', () => expect(trechosDeAmostra(600)).toEqual([[0, 30], [292.5, 307.5], [585, 600]]))
  it('os quadros do mosaico vão em ordem, dentro do vídeo, com o começo mais de perto', () => {
    for (const dur of [3, 12, 48, 600]) {
      const t = temposDoMosaico(dur)
      expect(t).toHaveLength(12)
      expect(t.every((x, i) => x >= 0 && x < dur && (!i || x > t[i - 1]))).toBe(true)
    }
    expect(temposDoMosaico(48).filter((x) => x < 5)).toHaveLength(3)
  })
})
