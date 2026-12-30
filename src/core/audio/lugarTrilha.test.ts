import { describe, expect, it } from 'vitest'
import { cortarComeco, cortarFim, levarTrilha, type TrilhaNoVideo } from './lugarTrilha'
import { TRILHA_MIN } from './sons'

const SR = 1000
const DUR = 60
const trilha = (p: Partial<TrilhaNoVideo> = {}): TrilhaNoVideo => ({ desde: 0, ate: DUR, zero: 0, volta: null, livre: [0, DUR], ...p })

describe('levar a trilha', () => {
  it('a que vai até o fim começa mais tarde e continua indo até lá', () => {
    expect(levarTrilha(trilha(), 12, DUR, true)).toEqual({ ini: 12, fim: undefined })
    expect(levarTrilha(trilha({ desde: 12 }), 999, DUR, true)).toEqual({ ini: DUR - TRILHA_MIN, fim: undefined })
  })
  it('de volta ao começo, a escolha some', () => {
    expect(levarTrilha(trilha({ desde: 12 }), 0.01, DUR, true)).toEqual({ ini: undefined, fim: undefined })
    // (com a abertura, o lugar de sempre é o da troca; mais cedo que ela é uma escolha)
    const t = trilha({ desde: 9, livre: [4, DUR] })
    expect(levarTrilha(t, 4, DUR, true).ini).toBeUndefined()
    expect(levarTrilha(t, 0, DUR, true).ini).toBe(0)
  })
  it('um pedaço anda inteiro e para nas pontas do vídeo', () => {
    const t = trilha({ desde: 10, ate: 25 })
    expect(levarTrilha(t, 20, DUR, false)).toEqual({ ini: 20, fim: 35 })
    expect(levarTrilha(t, 55, DUR, false)).toEqual({ ini: 45, fim: undefined })
    expect(levarTrilha(t, -9, DUR, false)).toEqual({ ini: undefined, fim: 15 })
  })
})

describe('cortar as pontas', () => {
  it('no começo, a música fica onde está: o que sai é o começo dela', () => {
    expect(cortarComeco(trilha({ desde: 5, zero: 5 }), 8, SR)).toEqual({ ini: 8, pula: 3 })
    expect(cortarComeco(trilha({ desde: 8, zero: 5 }), 6, SR)).toEqual({ ini: 6, pula: 1 })
  })
  it('puxada para antes da primeira nota, a música começa ali', () => {
    expect(cortarComeco(trilha({ desde: 8, zero: 5 }), 2, SR)).toEqual({ ini: 2, pula: undefined })
    expect(cortarComeco(trilha({ desde: 8, zero: 5 }), -4, SR)).toEqual({ ini: undefined, pula: undefined })
  })
  it('na música que repete, o ponto é contado numa volta só', () => {
    // volta de 10 s com 2 s de passagem: aos 13 s do som, ela está no 5
    const t = trilha({ volta: { n: 10 * SR, x: 2 * SR } })
    expect(cortarComeco(t, 13, SR)).toEqual({ ini: 13, pula: 5 })
  })
  it('o fim vai até onde o vídeo acaba e nunca passa do começo', () => {
    const t = trilha({ desde: 10 })
    expect(cortarFim(t, 30, DUR)).toEqual({ fim: 30 })
    expect(cortarFim(t, 99, DUR)).toEqual({ fim: undefined })
    expect(cortarFim(t, 3, DUR)).toEqual({ fim: 10 + TRILHA_MIN })
    // (com um encerramento, ir até o fim do vídeo é passar da troca)
    expect(cortarFim(trilha({ ate: 50, livre: [0, 50] }), DUR, DUR)).toEqual({ fim: DUR })
  })
})
