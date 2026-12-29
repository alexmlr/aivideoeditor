import { describe, expect, it } from 'vitest'
import { linhasGancho, lugarGancho, poseGancho, tempoGancho } from './gancho'

const letra = (t: string) => t.length * 10

describe('o gancho em linhas', () => {
  it('curto fica numa linha só', () => expect(linhasGancho('Pare de fazer isso', 300, letra)).toEqual(['Pare de fazer isso']))
  it('usa o menor número de linhas, e as mais parecidas', () => {
    expect(linhasGancho('O erro que todo mundo comete ao editar vídeos', 300, letra)).toEqual(['O erro que todo mundo', 'comete ao editar vídeos'])
    expect(linhasGancho('um dois três quatro cinco seis', 120, letra)).toHaveLength(3)
  })
  it('uma palavra maior que a linha fica sozinha', () => expect(linhasGancho('inconstitucionalissimamente falando', 150, letra)).toEqual(['inconstitucionalissimamente', 'falando']))
  it('sem texto, sem linhas', () => expect(linhasGancho('   ', 300, letra)).toEqual([]))
})

describe('o lugar do gancho', () => {
  const cabeca = (y0: number, y1: number) => [{ x0: 300, x1: 780, y0, y1 }]
  it('no alto, com a cabeça mais embaixo', () => expect(lugarGancho(160, cabeca(560, 1100), 1920, 1300)).toBe(259))
  it('a cabeça está ali: sobe até ficar acima dela', () => expect(lugarGancho(160, cabeca(380, 1000), 1920, 1300)).toBe(190))
  it('sem espaço em cima, vai para baixo do queixo', () => expect(lugarGancho(160, cabeca(200, 900), 1920, 1300)).toBe(930))
  it('sem espaço nenhum, fica no limite de cima', () => expect(lugarGancho(300, cabeca(200, 1150), 1920, 1300)).toBe(112))
  it('sem rosto, no alto', () => expect(lugarGancho(160, [], 1920, 1300)).toBe(259))
})

describe('o tempo do gancho', () => {
  it('sai antes do primeiro motion e do fim', () => {
    expect(tempoGancho(30, [])).toBe(3.4)
    expect(tempoGancho(30, [{ inicio: 2.2 }, { inicio: 9 }])).toBe(2.2)
    // (sem tempo de ler, ele não entra)
    expect(tempoGancho(30, [{ inicio: 0.6 }])).toBe(0)
    expect(tempoGancho(2, [])).toBe(0)
  })
  it('já está inteiro no primeiro quadro, e some no fim', () => {
    expect(poseGancho(0, 3)).toEqual({ op: 1, z: 1.05 })
    expect(poseGancho(1, 3).z).toBeCloseTo(1, 6)
    expect(poseGancho(2.875, 3).op).toBeCloseTo(0.5, 6)
    expect(poseGancho(3, 3).op).toBe(0)
  })
})
