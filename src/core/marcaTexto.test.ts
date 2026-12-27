// O marca-texto do roteiro: a palavra embaixo do mouse e o que o arraste marca.
import { describe, expect, it } from 'vitest'
import { comecoMarca, marcadasAte, palavraPerto, type LugarPalavra } from './marcaTexto'

// duas linhas de texto: 0 1 2 em cima, 3 4 embaixo (a 4 é curta e sobra espaço à direita)
const w = (p: number, x0: number, x1: number, y0: number): LugarPalavra => ({ p, x0, x1, y0, y1: y0 + 20 })
const TEXTO = [w(0, 0, 40, 0), w(1, 46, 90, 0.4), w(2, 96, 200, 0), w(3, 0, 60, 30), w(4, 66, 100, 30)]
const em = (x: number, y: number) => palavraPerto(TEXTO, x, y)?.p

describe('a palavra embaixo do mouse', () => {
  it('é a que está ali; entre duas, a mais perto', () => {
    expect(em(20, 10)).toBe(0)
    expect(em(60, 12)).toBe(1)
    expect(em(42, 10)).toBe(0)
    expect(em(45, 10)).toBe(1)
  })
  it('além do fim da linha, a última dela; antes do começo, a primeira', () => {
    expect(em(400, 40)).toBe(4)
    expect(em(-50, 40)).toBe(3)
    expect(em(400, 10)).toBe(2)
  })
  it('acima do texto vale a primeira linha; abaixo, a última; entre as linhas, a mais perto', () => {
    expect(em(100, -80)).toBe(2)
    expect(em(20, 300)).toBe(3)
    expect(em(20, 22)).toBe(0)
    expect(em(20, 28)).toBe(3)
  })
  it('sem palavras, nenhuma', () => {
    expect(palavraPerto([], 5, 5)).toBeNull()
  })
})

describe('o que o arraste marca', () => {
  const arrasta = (antes: number[], de: number, ate: number, soma = false) => {
    const { ancora, fica } = comecoMarca(antes, de, soma)
    return marcadasAte(ancora, ate, fica)
  }
  it('de onde apertou até onde o mouse está, para os dois lados', () => {
    expect(arrasta([], 2, 5)).toEqual([2, 3, 4, 5])
    expect(arrasta([], 5, 2)).toEqual([2, 3, 4, 5])
    expect(arrasta([], 3, 3)).toEqual([3])
  })
  it('um arraste novo toma o lugar do que estava marcado', () => {
    expect(arrasta([2, 3, 4], 8, 9)).toEqual([8, 9])
    // (também de dentro do trecho, fora das pontas)
    expect(arrasta([2, 3, 4, 5], 3, 4)).toEqual([3, 4])
  })
  it('pelas pontas, o trecho estica e encolhe', () => {
    expect(arrasta([2, 3, 4], 4, 6)).toEqual([2, 3, 4, 5, 6])
    expect(arrasta([2, 3, 4], 4, 3)).toEqual([2, 3])
    expect(arrasta([2, 3, 4], 2, 0)).toEqual([0, 1, 2, 3, 4])
    // passou para o outro lado da âncora
    expect(arrasta([2, 3, 4], 2, 6)).toEqual([4, 5, 6])
  })
  it('com Ctrl, marca mais um pedaço; pela ponta de um deles, o outro fica', () => {
    expect(arrasta([1, 2], 6, 7, true)).toEqual([1, 2, 6, 7])
    expect(arrasta([1, 2, 6, 7], 7, 8)).toEqual([1, 2, 6, 7, 8])
  })
})
