// Num momento de impacto quem aparece é a pessoa: as mídias saem de baixo dele, e o que sobra delas continua de onde estaria.
import { describe, expect, it } from 'vitest'
import type { Insert } from '../xml/gerarXml'
import type { Motion } from './motion'
import { foraDasCenas, janelasDasCenas } from './plano'

const T = { tipo: 'dissolver', quadros: 12 } as unknown as NonNullable<Insert['transicoes']>['entrada']
const ins = (inicio: number, fim: number, mais: Partial<Insert> = {}): Insert => ({ nome: 'a.mp4', caminho: 'C:/a.mp4', largura: 1920, altura: 1080, inicio, fim, duracao: 30, fps: 30, ...mais })
const partes = (l: Insert[]) => l.map((x) => [x.inicio, x.fim])

describe('foraDasCenas', () => {
  it('longe das cenas, a mídia é a mesma', () => {
    const a = ins(2, 6)
    expect(foraDasCenas([a], [[6, 10], [0, 2]])[0]).toBe(a)
  })
  it('embaixo da cena inteira, sai; com a cena no meio, vira duas', () => {
    expect(foraDasCenas([ins(3, 6)], [[2, 7]])).toEqual([])
    expect(partes(foraDasCenas([ins(2, 12)], [[5, 9]]))).toEqual([[2, 5], [9, 12]])
    expect(partes(foraDasCenas([ins(2, 20)], [[5, 9], [12, 15]]))).toEqual([[2, 5], [9, 12], [15, 20]])
  })
  it('um resto que só piscaria também sai', () => {
    expect(partes(foraDasCenas([ins(2, 9.2)], [[2.2, 9]]))).toEqual([])
    expect(partes(foraDasCenas([ins(2, 9.3)], [[2.2, 9]]))).toEqual([[9, 9.3]])
  })
  it('a segunda parte do vídeo segue de onde ele estaria; a foto não tem de onde seguir', () => {
    expect(foraDasCenas([ins(2, 12, { desde: 1.5 })], [[5, 9]]).map((x) => x.desde)).toEqual([1.5, 8.5])
    expect(foraDasCenas([ins(2, 12, { duracao: undefined })], [[5, 9]]).map((x) => x.desde)).toEqual([undefined, undefined])
  })
  it('as transições ficam só nas pontas de verdade; no encontro com a cena, corte seco', () => {
    const [a, b] = foraDasCenas([ins(2, 12, { transicoes: { entrada: T, saida: T }, cruzada: true, alem: 0.4 })], [[5, 9]])
    expect([a.transicoes, b.transicoes]).toEqual([{ entrada: T, saida: null }, { entrada: null, saida: T }])
    expect([a.cruzada, 'alem' in a, 'cruzada' in b, b.alem]).toEqual([true, false, false, 0.4])
  })
  it('o zoom lento continua no ponto certo', () => {
    expect(foraDasCenas([ins(2, 12, { efeito: 'in' as Insert['efeito'] })], [[5, 9]]).map((x) => x.efeitoEm)).toEqual([[0, 0.3], [0.7, 1]])
  })
})

it('janelasDasCenas: só os momentos de impacto, com o tempo do .mov deles', () => {
  const m = (tpl: Motion['tpl'], dur: number) => ({ tpl, dur })
  const js = janelasDasCenas([{ m: m('tt', 4), inicio: 1 }, { m: m('xq', 5), inicio: 10 }, { m: m('xn', 3), inicio: 40.1234 }])
  expect(js.map(([a]) => a)).toEqual([10, 40.123])
  expect(js[0][1] - js[0][0]).toBeCloseTo(5, 1)
  expect(js[1][1] - js[1][0]).toBeCloseTo(3, 1)
})
