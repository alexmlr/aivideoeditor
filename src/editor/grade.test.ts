import { describe, expect, it } from 'vitest'
import { imaGrade, lerGrade, linhasGrade } from './grade'

describe('grade da prévia', () => {
  it('lê o que estava salvo', () => {
    expect(lerGrade('1', '5')).toEqual({ on: true, tipo: 5 })
    expect(lerGrade('0', '7')).toEqual({ on: false, tipo: 7 })
    // sem escolha guardada: ligada, no padrão (3 × 3)
    expect(lerGrade(null, null)).toEqual({ on: true, tipo: 3 })
    expect(lerGrade('1', null)).toEqual({ on: true, tipo: 3 })
    expect(lerGrade('1', '4')).toEqual({ on: true, tipo: 3 })
    // versão anterior: o tipo no lugar do ligado
    expect(lerGrade('5', null)).toEqual({ on: true, tipo: 5 })
  })

  it('linhas iguais: 2, 4, 6 e 8 de cada lado', () => {
    expect(linhasGrade(3)).toEqual([1 / 3, 2 / 3])
    expect(linhasGrade(5)).toHaveLength(4)
    expect(linhasGrade(7)).toHaveLength(6)
    expect(linhasGrade(9)).toHaveLength(8)
    expect(linhasGrade(5)[1]).toBeCloseTo(0.4)
  })

  it('gruda a borda perto de uma linha', () => {
    // quadro 300×150, grade 3: linhas em x = 100, 200 e y = 50, 100
    const r = imaGrade({ l: 104, t: 20, r: 154, b: 46 }, 300, 150, 3)
    expect(r.dx).toBeCloseTo(-4)
    expect(r.dy).toBeCloseTo(4)
  })

  it('gruda o centro e as bordas do quadro', () => {
    // centro em x = 197 → 200
    expect(imaGrade({ l: 167, t: 0, r: 227, b: 10 }, 300, 150, 3).dx).toBeCloseTo(3)
    // borda esquerda em 2 → 0
    expect(imaGrade({ l: 2, t: 70, r: 40, b: 80 }, 300, 150, 3).dx).toBeCloseTo(-2)
  })

  it('longe das linhas não mexe', () => {
    const r = imaGrade({ l: 120, t: 20, r: 170, b: 30 }, 300, 150, 3)
    expect(r).toEqual({ dx: 0, dy: 0 })
  })
})

describe('imaGrade sem grade (só as bordas do quadro)', () => {
  it('a borda da mídia gruda na borda do quadro', () => {
    expect(imaGrade({ l: 4, t: 50, r: 204, b: 150 }, 400, 300, 1)).toEqual({ dx: -4, dy: 0 })
    expect(imaGrade({ l: 100, t: 50, r: 397, b: 296 }, 400, 300, 1)).toEqual({ dx: 3, dy: 4 })
  })
  it('longe da borda, ou o centro da mídia: não gruda', () => {
    expect(imaGrade({ l: 20, t: 20, r: 100, b: 100 }, 400, 300, 1)).toEqual({ dx: 0, dy: 0 })
    expect(imaGrade({ l: -100, t: 50, r: 102, b: 150 }, 400, 300, 1)).toEqual({ dx: 0, dy: 0 })
  })
})
