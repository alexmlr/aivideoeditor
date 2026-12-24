import { describe, expect, it } from 'vitest'
import { cortesEditados, FOLGA_CORTE, longeDosCortes } from './cortesIA'
import type { Intervalo } from './tipos'

const rg = (s: number, e: number, acc: number): Intervalo => ({ s, e, he: false, acc })

describe('cortesEditados', () => {
  it('as emendas que pulam um pedaço e as trocas de parte', () => {
    // 0–10 e 12–20 (pula 2 s): corte em 10; 20–30 encostado em 12–20: sem corte; parte nova em 25
    const ranges = [rg(0, 10, 0), rg(12, 20, 10), rg(20, 30, 18)]
    expect(cortesEditados(ranges, [0, 25])).toEqual([10, 23])
  })
  it('parte que começa entre dois trechos não repete o corte', () => {
    const ranges = [rg(0, 10, 0), rg(12, 20, 10)]
    expect(cortesEditados(ranges, [0, 11])).toEqual([10])
  })
})

describe('longeDosCortes', () => {
  const cortes = [10, 30]
  it('longe dos cortes: não muda nada', () => {
    expect(longeDosCortes(14, 20, { hi: 100, cortes })).toEqual({ a: 14, b: 20 })
  })
  it('entrada no corte: entra depois dele; a imagem sai no fim da fala', () => {
    expect(longeDosCortes(10.2, 16, { hi: 100, cortes })).toEqual({ a: 10 + FOLGA_CORTE, b: 16 })
    expect(longeDosCortes(9.7, 16, { hi: 100, cortes })).toEqual({ a: 10 + FOLGA_CORTE, b: 16 })
  })
  it('vídeo: a saída anda junto com a entrada', () => {
    expect(longeDosCortes(10, 14, { hi: 100, cortes, desloca: true })).toEqual({ a: 11, b: 15 })
  })
  it('saída no corte: sai depois dele', () => {
    expect(longeDosCortes(25, 29.8, { hi: 100, cortes })).toEqual({ a: 25, b: 31 })
  })
  it('saída no corte sem espaço depois (outra mídia): sai antes', () => {
    expect(longeDosCortes(25, 30.1, { hi: 30.5, cortes })).toEqual({ a: 25, b: 29 })
  })
  it('vídeo curto demais para passar do corte: sai antes', () => {
    expect(longeDosCortes(26, 30, { hi: 100, cortes, max: 4.5 })).toEqual({ a: 26, b: 29 })
  })
  it('sem espaço nem antes nem depois: fica onde estava', () => {
    expect(longeDosCortes(29.2, 30, { hi: 30.2, cortes, min: 0.5 })).toEqual({ a: 29.2, b: 30 })
  })
  it('entrada empurrada não passa do espaço livre', () => {
    expect(longeDosCortes(10, 10.8, { hi: 11, cortes })).toEqual({ a: 10, b: 10.8 })
  })
})
