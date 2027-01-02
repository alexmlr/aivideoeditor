import { describe, expect, it } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import { acharNoRoteiro, ficaNoVideo, lerMarcas, maisPerto, type Vista } from './procura'

/** Uma fala: as palavras entre colchetes estão cortadas; cada palavra dura 1 s. */
const fala = (txt: string, start: number, cut = false, mais: object = {}): ItemRoteiro => {
  const words = txt.split(' ').map((t, k) => ({ t: t.replace(/[[\]]/g, ''), s: start + k, e: start + k + 0.9, cut: t.startsWith('[') }))
  return { type: 'row', t: txt, start, end: start + words.length, cut, words, ...mais } as ItemRoteiro
}
const banda = { type: 'band', name: 'Início' } as ItemRoteiro
const achados = (items: ItemRoteiro[], q: string, vista?: Vista, comecam?: boolean) => acharNoRoteiro(items, q, vista, comecam).map((x) => [x.i, x.de, x.ate])

describe('achar no roteiro', () => {
  const items = [banda, fala('A Governança começa aqui, na governança.', 0), fala('governanca cortada', 10, true), fala('Sem [governança] nada: Governanças não.', 20)]
  it('acha todas as vezes, sem ligar para acento, maiúscula e pontuação', () => {
    expect(achados(items, 'governanca')).toEqual([[1, 1, 1], [1, 5, 5]])
    expect(achados(items, ' GOVERNANÇA! ')).toEqual([[1, 1, 1], [1, 5, 5]])
    expect(acharNoRoteiro(items, 'aqui')[0]).toEqual({ i: 1, de: 3, ate: 3, t: 3 })
  })
  it('só no que fica no vídeo: nem a fala nem a palavra cortada', () => {
    expect(achados(items, 'cortada')).toEqual([])
    expect(achados(items, 'governanças')).toEqual([[3, 3, 3]])
  })
  it('ainda digitando, acha as que começam assim; com a palavra inteira, só ela', () => {
    const x = [fala('casa casas casado acaso', 0)]
    expect(achados(x, 'cas')).toEqual([[0, 0, 0], [0, 1, 1], [0, 2, 2]])
    expect(achados(x, 'casa')).toEqual([[0, 0, 0]])
    expect(achados(x, 'aso')).toEqual([[0, 3, 3]])
  })
  it('uma letra só vale como palavra inteira', () => {
    expect(achados([fala('a casa e o carro', 0)], 'e')).toEqual([[0, 2, 2]])
    expect(achados([fala('a casa e o carro', 0)], 'c')).toEqual([])
  })
  it('várias palavras seguidas, também com uma cortada no meio e com a última pela metade', () => {
    const x = [fala('na segunda-feira, dia [de] sol', 0)]
    expect(achados(x, 'segunda feira')).toEqual([[0, 1, 1]])
    expect(achados(x, 'dia sol')).toEqual([[0, 2, 4]])
    expect(achados(x, 'feira d')).toEqual([[0, 1, 2]])
    expect(achados(x, 'dia chuva')).toEqual([])
  })
  it('acha escrita junto o que está separado, sem confundir "dela" com "de lá"', () => {
    expect(achados([fala('são 1.500 peças por e-mail', 0)], '1500')).toEqual([[0, 1, 1]])
    expect(achados([fala('são 1.500 peças por e-mail', 0)], 'email')).toEqual([[0, 4, 4]])
    expect(achados([fala('veio de lá com a irmã dela', 0)], 'dela')).toEqual([[0, 6, 6]])
  })
  it('a palavra conta uma vez, mesmo com o texto repetido dentro dela', () => {
    expect(achados([fala('blá-blá-blá e blá', 0)], 'bla')).toEqual([[0, 0, 0], [0, 2, 2]])
  })
  it('sem letra nem número, nada', () => {
    for (const q of ['', '  ', '?!']) expect(acharNoRoteiro(items, q)).toEqual([])
  })
  it('a vez mais perto da agulha', () => {
    const a = acharNoRoteiro([fala('sim não sim não sim', 0)], 'sim')
    expect([0, 0.9, 1.1, 2.4, 9].map((t) => maisPerto(a, t))).toEqual([0, 0, 1, 1, 2])
    expect(maisPerto([], 3)).toBe(-1)
  })
})

describe('onde a procura olha', () => {
  const items = [banda, fala('o preço [preço] é bom', 0, false, { uid: 1 }), fala('preço antigo', 10, true, { uid: 2 }), fala('dois preços', 20, false, { uid: 3, ordem: 0 })]
  it('só no que fica; com as palavras cortadas; só nas falas cortadas; em tudo', () => {
    expect(achados(items, 'preço', 'fica')).toEqual([[1, 1, 1]])
    expect(achados(items, 'preço', 'texto')).toEqual([[1, 1, 1], [1, 2, 2]])
    expect(achados(items, 'preço', 'cortadas')).toEqual([[2, 0, 0]])
    expect(achados(items, 'preço', 'tudo')).toEqual([[1, 1, 1], [1, 2, 2], [2, 0, 0]])
  })
  it('com comecam, a palavra inteira e as que começam por ela entram juntas', () => {
    expect(achados(items, 'preço', 'fica', true)).toEqual([[1, 1, 1], [3, 1, 1]])
    // (uma letra só continua valendo como palavra inteira)
    expect(achados(items, 'o', 'fica', true)).toEqual([[1, 0, 0]])
  })
  it('na ordem do vídeo, quando as falas mudaram de lugar', () => {
    const montado = [fala('preço um', 0, false, { uid: 1, ordem: 2 }), fala('preço dois', 10, false, { uid: 2, ordem: 1 })]
    expect(achados(montado, 'preço', 'montado')).toEqual([[1, 0, 0], [0, 0, 0]])
    expect(achados(montado, 'preço', 'fica')).toEqual([[0, 0, 0], [1, 0, 0]])
  })
  it('diz se a palavra achada está no vídeo', () => {
    const [x] = acharNoRoteiro(items, 'antigo', 'tudo')
    expect(ficaNoVideo(items, x)).toBe(false)
    const [a, b] = acharNoRoteiro(items, 'preço', 'texto')
    expect([ficaNoVideo(items, a), ficaNoVideo(items, b)]).toEqual([true, false])
  })
  it('lê as marcas de uma fala', () => {
    expect(lerMarcas('0-0,2-4|2')).toEqual([{ de: 0, ate: 0, on: false }, { de: 2, ate: 4, on: true }])
    expect(lerMarcas('1-1')).toEqual([{ de: 1, ate: 1, on: false }])
  })
})
