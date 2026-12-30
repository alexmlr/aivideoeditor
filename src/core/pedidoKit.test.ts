import { describe, expect, it } from 'vitest'
import { KITS, kitDaIA } from './kits'
import { deOnde, fichaParaIA, imagensDasRefs, nomeLivre, quantasDeCada, type Referencia } from './pedidoKit'

const cores = [{ cor: '#ff0000', parte: 0.4 }, { cor: '#00ff00', parte: 0.05 }]
const arte = (n: string): Referencia => ({ nome: n + '.png', video: false, capa: '', imagens: [n], cores })
const video = (n: string): Referencia => ({ nome: n + '.mp4', video: true, capa: '', imagens: [n + '1', n + '2', n + '3'], cores })

describe('as imagens que vão para a IA', () => {
  it('uma peça só: ela e as cores dela', () => {
    expect(imagensDasRefs([arte('a')])).toEqual({ imagens: ['a'], sobre: 'Imagem 1: uma peça gráfica.', cores: '#ff0000 40%, #00ff00 5.0%' })
  })
  it('um vídeo: os três momentos dele', () => {
    const x = imagensDasRefs([video('v')])
    expect(x.imagens).toEqual(['v1', 'v2', 'v3'])
    expect(x.sobre).toBe('Imagens 1 a 3: momentos de um mesmo vídeo.')
  })
  it('vários: um de cada primeiro, e o que sobra é dos vídeos', () => {
    const x = imagensDasRefs([arte('a'), video('v'), arte('b'), video('w')])
    expect(x.imagens).toEqual(['a', 'v1', 'v3', 'b', 'w1', 'w3'])
    expect(x.sobre).toBe('Imagem 1: uma peça gráfica. Imagens 2 a 3: momentos de um mesmo vídeo. Imagem 4: uma peça gráfica. Imagens 5 a 6: momentos de um mesmo vídeo.')
    expect(x.cores).toContain('imagem 1: #ff0000 40%')
    expect(x.cores).toContain('imagens 5 a 6: #ff0000')
  })
  it('seis arquivos: de cada vídeo vai o momento do meio, e nunca passa de seis', () => {
    const x = imagensDasRefs([...'abcde'].map(video).concat(arte('f'), arte('g')))
    expect(x.imagens).toEqual(['a2', 'b2', 'c2', 'd2', 'e2', 'f'])
    expect(x.cores.length).toBeLessThan(900)
  })
  it('sabe quantas vão de cada arquivo', () => {
    expect(quantasDeCada([arte('a'), video('v'), arte('b'), video('w')])).toEqual([1, 2, 1, 2])
    expect(quantasDeCada([...'abcde'].map(video).concat(arte('f'), arte('g')))).toEqual([1, 1, 1, 1, 1, 1, 0])
    expect(quantasDeCada([{ ...arte('a'), imagens: [] }, arte('b')])).toEqual([0, 1])
  })
  it('sem arquivo nenhum, não vai nada', () => {
    expect(imagensDasRefs([])).toEqual({ imagens: [], sobre: '', cores: '' })
  })
})

describe('o template', () => {
  it('conta de onde veio', () => {
    expect(deOnde([])).toBe('suas escolhas')
    expect(deOnde([arte('a')])).toBe('a.png')
    expect(deOnde([arte('a'), arte('b'), video('c')])).toBe('a.png e mais 2')
  })
  it('vai como ponto de partida e volta igual', () => {
    const fontes = new Set(KITS.flatMap((k) => Object.values(k.fontes)))
    for (const k of KITS) {
      const f = fichaParaIA({ ...k, id: 'x', de: 'arte.png', capa: 'data:image/jpeg;base64,AAAA' })
      expect(Object.keys(f)).not.toContain('capa')
      expect(Object.keys(f)).not.toContain('de')
      const { grupo: _, ...so } = k
      const volta = kitDaIA(f, k.id, fontes)!
      expect({ ...volta, cores: null }).toEqual({ ...so, cores: null })
    }
  })
  it('ganha um nome que ainda não existe', () => {
    expect(nomeLivre('Feira', ['Aurora'])).toBe('Feira')
    expect(nomeLivre('Feira', ['feira'])).toBe('Feira 2')
    expect(nomeLivre('Feira', ['Feira', 'Feira 2'])).toBe('Feira 3')
    expect(nomeLivre('Um nome bem comprido demais', ['Um nome bem comprido demais']).length).toBeLessThanOrEqual(28)
  })
})
