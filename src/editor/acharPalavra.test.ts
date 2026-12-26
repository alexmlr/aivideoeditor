import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import { abrirProcura, achadoAtual, acharNoRoteiro, fecharProcura, lerMarcas, maisPerto, marcasDaFala, passar, passarDe, procurar, useAchar } from './acharPalavra'
import { falaNoTempo } from './falaAgora'
import { previaAtual } from './previa'
import { useEditor } from './store'

/** Uma fala: as palavras entre colchetes estão cortadas; cada palavra dura 1 s. */
const fala = (txt: string, start: number, cut = false): ItemRoteiro => {
  const words = txt.split(' ').map((t, k) => ({ t: t.replace(/[[\]]/g, ''), s: start + k, e: start + k + 0.9, cut: t.startsWith('[') }))
  return { type: 'row', t: txt, start, end: start + words.length, cut, words } as ItemRoteiro
}
const banda = { type: 'band', name: 'Início' } as ItemRoteiro
const achados = (items: ItemRoteiro[], q: string) => acharNoRoteiro(items, q).map((x) => [x.i, x.de, x.ate])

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

describe('procura na tela', () => {
  const irPara = vi.fn()
  beforeEach(() => {
    vi.useFakeTimers()
    irPara.mockClear()
    previaAtual.p = { currentTime: 0, irPara } as never
    useEditor.setState({ items: [fala('sim talvez sim', 0), fala('não', 10), fala('sim senhor', 20)] })
    abrirProcura()
  })
  afterEach(() => {
    procurar('')
    fecharProcura()
    previaAtual.p = null
    vi.useRealTimers()
  })
  const marcas = () => [0, 1, 2].map((i) => marcasDaFala(useAchar.getState(), i))
  /** O começo da palavra, e um instante a mais. */
  const em = (t: number) => t + 0.01

  it('as marcas aparecem na hora; a agulha espera a digitação parar', () => {
    procurar('si')
    procurar('sim')
    expect(marcas()).toEqual(['0-0,2-2|0', '', '0-0'])
    expect(irPara).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(irPara.mock.calls).toEqual([[em(0), true]])
  })
  it('passa de uma vez para a outra e, depois da última, volta à primeira', () => {
    procurar('sim')
    vi.runAllTimers()
    for (const t of [2, 20, 0]) {
      passar(1)
      expect(irPara).toHaveBeenLastCalledWith(em(t), true)
    }
    passar(-1)
    expect(irPara).toHaveBeenLastCalledWith(em(20), true)
    expect(marcas()).toEqual(['0-0,2-2', '', '0-0|0'])
  })
  it('a fala que acende é a da palavra, mesmo quando a de cima termina bem onde ela começa', () => {
    const items = [fala('um dois', 0), fala('três quatro', 2)]
    useEditor.setState({ items })
    procurar('três')
    vi.runAllTimers()
    expect(falaNoTempo(items, [{ s: 0, e: 4 }], irPara.mock.lastCall![0])).toBe(1)
  })
  it('digitar e apertar Enter na hora vai para a primeira, sem pular', () => {
    procurar('sim')
    passar(1)
    vi.runAllTimers()
    expect(irPara.mock.calls).toEqual([[em(0), true]])
    passar(1)
    expect(irPara).toHaveBeenLastCalledWith(em(2), true)
  })
  it('começa pela vez mais perto da agulha', () => {
    previaAtual.p = { currentTime: 21, irPara } as never
    procurar('sim')
    expect(useAchar.getState().n).toBe(2)
  })
  it('fora da tela nada fica marcado; ao voltar, o que estava digitado vale de novo', () => {
    procurar('talvez')
    fecharProcura()
    expect(marcas()).toEqual(['', '', ''])
    expect(achadoAtual()).toBeUndefined()
    vi.runAllTimers()
    expect(irPara).not.toHaveBeenCalled()
    abrirProcura()
    expect(marcas()).toEqual(['1-1|1', '', ''])
  })
  it('ao voltar, a primeira ida é até a vez marcada, sem pular', () => {
    procurar('sim')
    vi.runAllTimers()
    fecharProcura()
    previaAtual.p = { currentTime: 3, irPara } as never
    abrirProcura()
    passar(1)
    expect(irPara).toHaveBeenLastCalledWith(em(2), true)
    passar(1)
    expect(irPara).toHaveBeenLastCalledWith(em(20), true)
  })
  it('o roteiro mudou: procura de novo na mesma vez; outro vídeo: começa do zero', () => {
    procurar('sim')
    vi.runAllTimers()
    passar(1)
    useEditor.setState({ items: [fala('[sim] talvez sim', 0), fala('não', 10), fala('sim senhor', 20)] })
    expect(marcas()).toEqual(['2-2|2', '', '0-0'])
    useEditor.setState((s) => ({ token: s.token + 1 }))
    expect(useAchar.getState()).toMatchObject({ aberto: true, errada: '', certa: '', achados: [], n: -1 })
  })
  it('a vez corrigida sai da lista: o próximo passo é ir até a mais perto, sem pular nenhuma', () => {
    procurar('sim')
    vi.runAllTimers()
    // a primeira virou outra palavra
    useEditor.setState({ items: [fala('não talvez sim', 0), fala('não', 10), fala('sim senhor', 20)] })
    passar(1)
    expect(irPara).toHaveBeenLastCalledWith(em(2), true)
    passar(1)
    expect(irPara).toHaveBeenLastCalledWith(em(20), true)
  })
  it('a próxima depois de um instante; depois da última, a primeira', () => {
    procurar('sim')
    for (const [t, x] of [[0.5, 2], [2.4, 20], [20, 0]]) {
      passarDe(t)
      expect(irPara).toHaveBeenLastCalledWith(em(x), true)
    }
    // e dali se segue uma a uma
    passar(1)
    expect(irPara).toHaveBeenLastCalledWith(em(2), true)
    procurar('nada disso')
    irPara.mockClear()
    passarDe(1)
    expect(irPara).not.toHaveBeenCalled()
  })
  it('lê as marcas de uma fala', () => {
    expect(lerMarcas('0-0,2-4|2')).toEqual([{ de: 0, ate: 0, on: false }, { de: 2, ate: 4, on: true }])
    expect(lerMarcas('1-1')).toEqual([{ de: 1, ate: 1, on: false }])
  })
})
