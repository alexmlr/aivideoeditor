import { describe, expect, it } from 'vitest'
import { acharLetra } from './lateral'

/** Um desenho de letras: # pinta, o resto é transparente. */
function desenho(linhas: string[]) {
  const w = linhas[0].length
  const d = new Uint8ClampedArray(w * linhas.length * 4)
  linhas.forEach((l, y) => [...l].forEach((c, x) => c === '#' && (d[(y * w + x) * 4 + 3] = 255)))
  return [d, w, linhas.length] as const
}

describe('a primeira letra da logo', () => {
  it('sai inteira mesmo quando a letra do lado, inclinada, começa antes de ela acabar', () => {
    // o Z vai até a coluna 7, e o i começa na 6: não há coluna vazia entre eles
    const [d, w, h] = desenho([
      '.#######..##....###.',
      '.....###..##...#...#',
      '....##........##...#',
      '...##...##....##...#',
      '..##...##.....##...#',
      '.####.##.......####.',
    ])
    const l = acharLetra(d, w, h)!
    expect([l.x, l.y, l.w, l.h]).toEqual([1, 0, 7, 6])
    expect(l.tem(1)).toBe(true)
    expect(l.tem(5 * w + 6)).toBe(false) // já é a letra do lado
  })
  it('pula um respingo antes da letra', () => {
    const [d, w, h] = desenho(['#....................', '.....#####...#######.', '.....#####...#######.', '.....#####...#######.', '.....#####...#######.', '.....#####...#######.'])
    expect(acharLetra(d, w, h)).toMatchObject({ x: 5, y: 1, w: 5, h: 5 })
  })
  it('uma logo de uma peça só (ou com fundo) não tem letra para separar', () => {
    const [d, w, h] = desenho(['##########', '##########', '##########'])
    expect(acharLetra(d, w, h)).toBeNull()
    expect(acharLetra(new Uint8ClampedArray(40), 5, 2)).toBeNull()
  })
})
