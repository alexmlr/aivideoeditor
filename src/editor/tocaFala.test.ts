import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { trechosAgora } from './agora'
import { previaAtual, type Quadro } from './previa'
import { useEditor } from './store'
import { andou, falaAcesa, tocarFala, useToca } from './tocaFala'

const fala = (uid: number, start: number, end: number, cut = false): ItemRoteiro =>
  ({ type: 'row', uid, t: 'x', start, end, cut, words: [{ t: 'x', s: start, e: end, cut: false }] }) as unknown as ItemRoteiro

describe('a fala acesa ao ouvir uma fala', () => {
  // a 1ª e a 2ª têm uma pausa curta entre elas (sem corte); a 3ª está cortada, colada na 4ª
  const items = [fala(1, 1, 3), fala(2, 3.3, 5), fala(3, 7, 9, true), fala(4, 9, 11)]
  const p = { currentTime: 0, idas: 0, tocar: vi.fn(), tocarDe: vi.fn(), tocarAte: vi.fn(), ouvirTrecho: vi.fn(), pause: vi.fn() }
  /** Um quadro da prévia: a fala acesa nele. */
  const quadro = (t: number, tocando: boolean, trecho = false) => {
    const { ranges, edDur, fps } = trechosAgora()
    const q: Quadro = { t, tocando, trecho }
    p.currentTime = t
    const i = falaAcesa(items, ranges, q, fps)
    andou(q, 0, edDur, i)
    return i
  }
  beforeEach(() => {
    vi.clearAllMocks()
    previaAtual.p = p as never
    useEditor.setState({ items, fontes: [] })
  })
  afterEach(() => {
    previaAtual.p = null
    useToca.setState({ on: false, modo: 'fim' })
  })

  it('só esta fala: ela fica acesa do começo ao fim e parada no fim, que encosta na de baixo', () => {
    tocarFala(0, 'fala')
    const [de, ate] = p.tocarAte.mock.lastCall as [number, number]
    expect(de).toBeLessThan(1)
    expect(ate).toBeGreaterThan(3)
    expect(ate).toBeLessThan(3.3)
    for (const t of [de, 2, 3.05, ate]) expect(quadro(t, true)).toBe(0)
    expect(useToca.getState()).toEqual({ on: true, modo: 'fala' })
    // para um quadro depois do ponto pedido e fica ali
    for (let n = 0; n < 3; n++) expect(quadro(ate + 0.03, false)).toBe(0)
    expect(useToca.getState().on).toBe(false)
    // tocar dali em diante já é a de baixo
    expect(quadro(ate + 0.03, true)).toBe(1)
  })
  it('clicar na de baixo depois disso acende a de baixo, mesmo que ela comece ali', () => {
    tocarFala(0, 'fala')
    const ate = p.tocarAte.mock.lastCall![1] as number
    quadro(ate, true)
    expect(quadro(ate, false)).toBe(0)
    p.idas++
    expect(quadro(ate, false)).toBe(1)
  })
  it('fala cortada: é ela que fica acesa, também nas pontas e quando acaba', () => {
    tocarFala(2, 'fala')
    expect(p.ouvirTrecho).toHaveBeenCalledWith(7, 9)
    for (const t of [6.9, 8, 9.1, 9.15]) expect(quadro(t, true, true)).toBe(2)
    expect(quadro(9.16, false)).toBe(2)
    expect(quadro(9.16, true)).toBe(3)
  })
  it('levada para longe enquanto toca, vale a fala que está ali', () => {
    tocarFala(0, 'fala')
    quadro(1.5, true)
    expect(quadro(10, true)).toBe(3)
    expect(useToca.getState().modo).toBe('fim')
  })
  it('fala que saiu do roteiro não fica acesa', () => {
    tocarFala(0, 'fala')
    quadro(2, true)
    const { ranges, fps } = trechosAgora()
    expect(falaAcesa([fala(9, 1, 3), ...items.slice(1)], ranges, { t: 2, tocando: true, trecho: false }, fps)).toBe(0)
    expect(falaAcesa(items.slice(1) as Fala[], ranges, { t: 4, tocando: false, trecho: false }, fps)).toBe(0)
  })
})
