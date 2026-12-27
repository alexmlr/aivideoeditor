import { describe, expect, it } from 'vitest'
import { coresDaCara, paletaDe } from './paleta'

/** Uma imagem de `larg` pontos por linha, pintada ponto a ponto. */
const imagem = (n: number, cor: (i: number) => [number, number, number, number?]) => {
  const px = new Uint8ClampedArray(n * 4)
  for (let i = 0; i < n; i++) {
    const [r, g, b, a = 255] = cor(i)
    px.set([r, g, b, a], i * 4)
  }
  return px
}

describe('as cores de uma imagem', () => {
  it('dá as cores chapadas exatas, da maior área para a menor', () => {
    const px = imagem(1000, (i) => (i < 600 ? [13, 59, 102] : i < 900 ? [244, 211, 94] : [238, 150, 75]))
    expect(paletaDe(px)).toEqual([
      { cor: '#0d3b66', parte: 0.6 },
      { cor: '#f4d35e', parte: 0.3 },
      { cor: '#ee964b', parte: 0.1 },
    ])
  })

  it('as bordas das letras não puxam a cor: elas entram na área da mais parecida', () => {
    // um amarelo chapado com 30% de pontos misturados com o fundo
    const px = imagem(1000, (i) => (i < 500 ? [16, 24, 40] : i < 850 ? [250, 204, 21] : [250 - (i % 9), 204 - (i % 11), 21 + (i % 13)]))
    const cores = paletaDe(px)
    expect(cores[0].cor).toBe('#101828')
    expect(cores[1].cor).toBe('#facc15')
    expect(cores[1].parte).toBeCloseTo(0.5, 1)
  })

  it('um destaque pequeno e vivo aparece, mesmo atrás de vários tons de cinza', () => {
    const cinzas = [20, 60, 100, 140, 180, 220, 250]
    const px = imagem(10000, (i) => (i < 60 ? [255, 30, 90] : [cinzas[i % 7], cinzas[i % 7], cinzas[i % 7]]))
    const cores = paletaDe(px, 6)
    expect(cores).toHaveLength(5)
    expect(cores.at(-1)).toEqual({ cor: '#ff1e5a', parte: 0.006 })
  })

  it('o que é transparente não conta; imagem vazia não tem cores', () => {
    const px = imagem(100, (i) => (i < 50 ? [255, 0, 0, 0] : [0, 128, 0]))
    expect(paletaDe(px)).toEqual([{ cor: '#008000', parte: 1 }])
    expect(paletaDe(imagem(10, () => [1, 2, 3, 0]))).toEqual([])
    expect(paletaDe([])).toEqual([])
  })

  it('para mostrar, a cor de destaque vem antes da pele, da parede e do preto, sem dois tons parecidos', () => {
    const cores = [
      { cor: '#e8d7d7', parte: 0.22 },
      { cor: '#0a0809', parte: 0.18 },
      { cor: '#985936', parte: 0.16 },
      { cor: '#683717', parte: 0.077 },
      { cor: '#d8ff3e', parte: 0.07 },
      { cor: '#c78a55', parte: 0.026 },
      { cor: '#a9c738', parte: 0.004 },
    ]
    expect(coresDaCara(cores)).toEqual(['#d8ff3e', '#985936', '#e8d7d7', '#0a0809'])
    expect(coresDaCara(cores, 2)).toEqual(['#d8ff3e', '#985936'])
    expect(coresDaCara(cores.slice(0, 2))).toEqual(['#e8d7d7', '#0a0809'])
    expect(cores[0].cor).toBe('#e8d7d7')
  })
})
