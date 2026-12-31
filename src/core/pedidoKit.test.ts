import { describe, expect, it } from 'vitest'
import { KITS, kitDaIA } from './kits'
import { fichaDoDesenho, type CamadaForma, type CamadaImagem, type CamadaTexto, type DesenhoLivre } from './motionLivre'
import { deOnde, fichaParaIA, imagensDasRefs, nomeLivre, quantasDeCada, textoDoDesenho, type Referencia } from './pedidoKit'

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
  it('a partir do motion que a pessoa fez: vai o que ela montou, por escrito, e a ficha sem as imagens', () => {
    const texto = (i: number, s: string, o: Partial<CamadaTexto> = {}): CamadaTexto => ({
      id: 't' + i, tipo: 'texto', campo: 't' + i, s, x: 0, y: i * 100, w: 400, h: 100, quando: 0, fonte: 'inter', peso: 700, px: 40, cor: '#ffffff', realce: '#ffd23f', efeito: '#000000',
      caixa: false, esp: 0, lh: 1.2, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe', ...o,
    })
    const forma = (i: number, o: Partial<CamadaForma> = {}): CamadaForma => ({ id: 'f' + i, tipo: 'forma', qual: 'ret', x: 0, y: 0, w: 500, h: 900, quando: 0, cor: '#1b1464', ent: 'mola', ...o })
    const imagem: CamadaImagem = { id: 'i', tipo: 'imagem', img: 'data:image/webp;base64,' + 'A'.repeat(200_000), x: 0, y: 0, w: 200, h: 200, quando: 0, ent: 'mola' }
    const d: DesenhoLivre = {
      pe: false, saida: 'some', som: 'suave', dur: 5,
      camadas: [forma(1, { cor2: '#7c5cff', raio: 24.4 }), forma(2, { cor: null, contorno: '#ffffff', traco: 4 }), imagem, texto(1, 'Dica do *dia*', { fundo: { cor: '#ff0055', raio: 8, folga: 10, jeito: 'linhas' }, estilo: 'dura' }), texto(2, 'Linha 1\nLinha 2', { px: 90 })],
    }
    const s = textoDoDesenho(d, 2, '  mais cara de podcast ')
    const partes = s.split('\n').filter((l) => l.startsWith('  - '))
    expect(partes).toEqual([
      '  - texto “Linha 1 Linha 2”: letra inter 700; cor #ffffff; entra: sobe',
      '  - texto “Dica do dia”: letra inter 700; cor #ffffff; palavra em destaque #ffd23f (cor); acabamento dura #000000; fundo #ff0055 em tiras, uma por linha, cantos 8; entra: sobe',
      '  - imagem dela; entra: mola',
      '  - forma ret; contorno #ffffff; entra: mola',
      '  - forma ret; cor #1b1464 a #7c5cff; cantos 24; entra: mola',
    ])
    expect(s).toContain('Nas palavras da pessoa: mais cara de podcast')
    expect(s).toContain('O primeiro é o mais fiel')
    expect(textoDoDesenho(d, 1)).not.toMatch(/O primeiro é o mais fiel|Nas palavras da pessoa/)
    // (a função aceita 5.000 letras de escolhas e 7.000 da ficha: o maior dos desenhos cabe, e as imagens dela nunca vão junto)
    const cheio: DesenhoLivre = { ...d, camadas: [...Array.from({ length: 12 }, (_, i) => forma(i + 10, { cor2: '#7c5cff', contorno: '#ffffff', traco: 5, raio: 30 })), ...Array.from({ length: 4 }, (_, i) => ({ ...imagem, id: 'i' + i })), ...Array.from({ length: 8 }, (_, i) => texto(i + 1, '*' + 'palavra '.repeat(70) + '*', { caixa: true, estilo: 'sobreposto', fundo: { cor: '#ff0055', raio: 8, folga: 10, jeito: 'linhas' } }))] }
    expect(textoDoDesenho(cheio, 3, 'x'.repeat(1000)).length).toBeLessThan(5000)
    const ficha = JSON.stringify(fichaParaIA({ ...fichaDoDesenho(cheio, 'meu:1', 'Meu', new Set(['inter'])), capa: 'data:image/jpeg;base64,AAAA' }))
    expect(ficha).not.toContain('base64')
    expect(ficha.length).toBeLessThan(7000)
  })
  it('ganha um nome que ainda não existe', () => {
    expect(nomeLivre('Feira', ['Aurora'])).toBe('Feira')
    expect(nomeLivre('Feira', ['feira'])).toBe('Feira 2')
    expect(nomeLivre('Feira', ['Feira', 'Feira 2'])).toBe('Feira 3')
    expect(nomeLivre('Um nome bem comprido demais', ['Um nome bem comprido demais']).length).toBeLessThanOrEqual(28)
  })
})
