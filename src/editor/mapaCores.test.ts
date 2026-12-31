import { describe, expect, it } from 'vitest'
import { contraste } from '../core/kits'
import { aparece, corDaArea, corDeProva, corEm, distancia, focoDe, mapear, variadas } from './mapaCores'

const px = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255)
/** Um quadro de 12×6: o fundo, uma faixa da primeira cor à esquerda, um texto fino no meio e uma foto à direita. */
const W = 12
const H = 6
const quadro = ({ c1, cf, ct }: Record<string, string>) =>
  Array.from({ length: W * H }, (_, i) => {
    const [x, y] = [i % W, Math.floor(i / W)]
    return px(x < 3 ? c1 : x > 9 ? '#336699' : x === 5 && y === 2 ? ct : cf)
  }).flat()

it('as cores prontas: só as que dá para distinguir umas das outras, na ordem', () => {
  expect(variadas(['#0A84FF', '#0c86fd', '#FFFFFF', '#fafafa', '#ff4d2e', '#111111'], 3)).toEqual(['#0a84ff', '#ffffff', '#ff4d2e'])
  expect(variadas(['#0a84ff'], 5)).toEqual(['#0a84ff'])
})

describe('a cor de cada ponto', () => {
  const cores = { c1: '#ff4d2e', cf: '#0b0c12', ct: '#ffffff' }
  const chaves = ['c1', 'cf', 'ct'] as const
  const mapa = mapear(
    W,
    H,
    quadro(cores),
    chaves.map((k) => ({ d: quadro({ ...cores, [k]: corDeProva(cores[k]) }), longe: distancia(cores[k], corDeProva(cores[k])) })),
  )

  it('a cor de prova é bem diferente e tem quase o mesmo brilho', () => {
    for (const c of ['#000000', '#0b0c12', '#ffffff', '#f7efe2', '#ff4d2e', '#ffd23f', '#808080', '#0a84ff', '#1d4ed8', '#c6f23c']) {
      const p = corDeProva(c)
      expect(distancia(c, p), c + ' ' + p).toBeGreaterThan(70)
      expect(contraste(c, p), c + ' ' + p).toBeLessThan(1.7)
    }
  })
  it('acha a cor do ponto; na foto, nenhuma', () => {
    expect(corEm(mapa, 0.1, 0.5)).toBe(0)
    expect(corEm(mapa, 0.7, 0.9)).toBe(1)
    expect(corEm(mapa, 0.97, 0.5)).toBe(-1)
    expect(corEm(mapa, 1.2, 0.5)).toBe(-1)
  })
  it('num texto, a cor é a das letras, e não a do fundo em volta', () => {
    expect(corDaArea(mapa, 4, 1, 8, 4)).toBe(1)
    expect(corDaArea(mapa, 4, 1, 8, 4, [1])).toBe(2)
  })
  it('o foco escurece tudo, menos o que ela pinta', () => {
    const d = focoDe(mapa, 0)
    const a = (x: number, y: number) => d[(y * W + x) * 4 + 3]
    expect(a(1, 1)).toBe(0)
    expect(a(7, 1)).toBeGreaterThan(170)
  })
  it('diz quando ela não aparece', () => {
    expect(aparece(mapa, 0)).toBe(true)
    expect(aparece(mapa, 2)).toBe(false)
  })
})
