import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import { FPS_PADRAO } from '../core/trechos'
import { abrirBusca, achadoDaBusca, agulhaDaBusca, buscar, fecharBusca, passarBusca, useBusca } from './buscaRoteiro'
import { useCortadas } from './cortadas'
import { previaAtual } from './previa'
import { marcasDaFala } from './procura'
import { useEditor } from './store'

/** Uma fala: as palavras entre colchetes estão cortadas; cada palavra dura 1 s. */
const fala = (txt: string, start: number, mais: object = {}): ItemRoteiro => {
  const words = txt.split(' ').map((t, k) => ({ t: t.replace(/[[\]]/g, ''), s: start + k, e: start + k + 0.9, cut: t.startsWith('[') }))
  return { type: 'row', t: txt, start, end: start + words.length, cut: false, words, uid: start, ...mais } as ItemRoteiro
}
const previa = { currentTime: 0, irPara: vi.fn((t: number) => void (previa.currentTime = t)), pause: vi.fn() }
const items = [fala('o preço é [preço] bom', 0), fala('preço errado', 10, { cut: true }), fala('os preços sobem', 20), fala('fim', 30)]
const em = (t: number) => t + 1 / FPS_PADRAO + 0.002
const marcas = () => items.map((_, i) => marcasDaFala(useBusca.getState(), i))

describe('a lupa do roteiro', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    previa.currentTime = 0
    previa.irPara.mockClear()
    previa.pause.mockClear()
    previaAtual.p = previa as never
    useEditor.setState({ items })
    useCortadas.setState({ ocultas: true })
  })
  afterEach(() => {
    buscar('')
    fecharBusca()
    previaAtual.p = null
    vi.useRealTimers()
  })

  it('na Decupagem, acha também as palavras cortadas e conta as das falas que estão ocultas', () => {
    abrirBusca('cut')
    buscar('preço')
    expect(marcas()).toEqual(['1-1,3-3|1', '', '1-1', ''])
    expect(useBusca.getState().escondidas).toBe(1)
  })
  it('com as falas cortadas à vista, elas entram na procura', () => {
    abrirBusca('cut')
    buscar('errado')
    expect([useBusca.getState().achados.length, useBusca.getState().escondidas]).toEqual([0, 1])
    useCortadas.setState({ ocultas: false })
    expect(marcas()).toEqual(['', '1-1|1', '', ''])
    expect(useBusca.getState().escondidas).toBe(0)
  })
  it('na Voz e na Edição, só o que fica no vídeo', () => {
    for (const etapa of ['au', 'ed'] as const) {
      abrirBusca(etapa)
      buscar('preço')
      expect(marcas()).toEqual(['1-1|1', '', '1-1', ''])
      expect(useBusca.getState().escondidas).toBe(0)
    }
  })
  it('na Edição, vai de uma para a outra na ordem do vídeo', () => {
    useEditor.setState({ items: [fala('preço um', 0, { ordem: 2 }), fala('preço dois', 10, { ordem: 1 })] })
    abrirBusca('ed')
    buscar('preço')
    expect(useBusca.getState().achados.map((x) => x.i)).toEqual([1, 0])
  })
  it('a agulha vai até a palavra, parada; numa palavra cortada, ao começo da fala dela', () => {
    abrirBusca('cut')
    buscar('preço')
    vi.runAllTimers()
    expect(previa.irPara).toHaveBeenLastCalledWith(em(1), true)
    expect(agulhaDaBusca()).toBe(em(1))
    passarBusca(1)
    expect(achadoDaBusca()).toMatchObject({ i: 0, de: 3 })
    expect(previa.pause).toHaveBeenCalled()
    expect(previa.currentTime).toBeLessThan(1)
    expect(agulhaDaBusca()).toBe(previa.currentTime)
    passarBusca(1)
    expect(previa.irPara).toHaveBeenLastCalledWith(em(21), true)
    passarBusca(1)
    expect(previa.irPara).toHaveBeenLastCalledWith(em(1), true)
  })
  it('fechada, nada fica marcado; ao abrir de novo, o que foi procurado volta', () => {
    abrirBusca('au')
    buscar('sobem')
    fecharBusca()
    expect(marcas()).toEqual(['', '', '', ''])
    expect(achadoDaBusca()).toBeUndefined()
    abrirBusca('au')
    expect(marcas()).toEqual(['', '', '2-2|2', ''])
  })
  it('a fala voltou ou foi cortada: procura de novo; outro vídeo: começa do zero', () => {
    abrirBusca('au')
    buscar('errado')
    expect(useBusca.getState().achados).toEqual([])
    useEditor.setState({ items: items.map((x, i) => (i === 1 ? { ...x, cut: false } : x)) as ItemRoteiro[] })
    expect(marcas()).toEqual(['', '1-1|1', '', ''])
    useEditor.setState((s) => ({ token: s.token + 1 }))
    expect(useBusca.getState()).toMatchObject({ aberto: true, texto: '', achados: [], n: -1 })
  })
})
