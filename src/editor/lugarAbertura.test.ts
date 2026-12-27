import { describe, expect, it } from 'vitest'
import type { Fonte, ItemRoteiro } from '../core/tipos'
import { falasDeGancho, nomeDoLugar } from './lugarAbertura'

const fala = (uid: number, start: number, end: number, o: object = {}) => ({ type: 'row', uid, start, end, cut: false, t: 'fala ' + uid, words: [{ t: 'fala', s: start, e: (start + end) / 2, type: 'word' }, { t: String(uid), s: (start + end) / 2, e: end, type: 'word' }], ...o }) as unknown as ItemRoteiro
const fontes = [{ name: 'a.mp4', size: 1, off: 0, dur: 200, ok: true, fps: 30 }] as unknown as Fonte[]

describe('onde a abertura pode entrar', () => {
  it('depois de cada uma das primeiras falas que ficaram, nunca depois da última', () => {
    const items = [{ type: 'parte', t: 'Início' } as unknown as ItemRoteiro, fala(1, 0, 4), fala(2, 5, 9, { cut: true }), fala(3, 10, 14), fala(4, 15, 19)]
    const f = falasDeGancho(items, fontes, 30)
    expect(f.map((x) => x.uid)).toEqual([1, 3])
    expect(f.map((x) => x.txt)).toEqual(['fala 1', 'fala 3'])
    expect(f[0].b).toBeGreaterThanOrEqual(4)
    expect(f[0].b).toBeLessThan(10)
  })
  it('são no máximo as 6 primeiras; com uma fala só, não há onde', () => {
    expect(falasDeGancho(Array.from({ length: 12 }, (_, i) => fala(i + 1, i * 5, i * 5 + 4)), fontes, 30).map((x) => x.uid)).toEqual([1, 2, 3, 4, 5, 6])
    expect(falasDeGancho([fala(1, 0, 4)], fontes, 30)).toEqual([])
    expect(falasDeGancho([], fontes, 30)).toEqual([])
  })
  it('o nome do lugar', () => {
    expect([0, 1, 3].map(nomeDoLugar)).toEqual(['No começo', 'Depois da 1ª fala', 'Depois da 3ª fala'])
  })
})
