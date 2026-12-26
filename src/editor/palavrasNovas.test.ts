import { describe, expect, it } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import { palavrasNovas } from './palavrasNovas'

const w = (t: string, s: number, mais = {}) => ({ t, s, e: s + 0.4, cut: false, ...mais })
const fala = (words: ReturnType<typeof w>[], cut = false) => ({ type: 'row', start: words[0].s, end: words[words.length - 1].e, cut, words }) as unknown as ItemRoteiro
const nova = (r: string) => ({ nova: true, r })

describe('palavras regravadas na linha do tempo', () => {
  it('um pedaço por correção, na ordem do vídeo', () => {
    const items = [fala([w('Um', 10), w('dois,', 10.5, nova('b.0'))]), { type: 'band', name: 'x' } as unknown as ItemRoteiro, fala([w('três', 2, nova('a.1')), w('quatro', 2.5, nova('a.1')), w('cinco', 3)])]
    expect(palavrasNovas(items)).toEqual([
      { id: 'a', txt: 'três quatro', s: 2, e: 2.9 },
      { id: 'b', txt: 'dois,', s: 10.5, e: 10.9 },
    ])
    expect(palavrasNovas(items)).toBe(palavrasNovas(items))
  })
  it('só o que mudou e o que fica no vídeo', () => {
    // (a vizinha regravada junto leva `r`, mas não é uma palavra nova)
    expect(palavrasNovas([fala([w('a', 0, { r: 'a.0' }), w('b', 1, nova('a.0')), w('c', 2, { ...nova('c.0'), cut: true })])])).toEqual([{ id: 'a', txt: 'b', s: 1, e: 1.4 }])
    expect(palavrasNovas([fala([w('b', 1, nova('a.0'))], true)])).toEqual([])
  })
  it('duas correções coladas ficam separadas; uma palavra cortada no meio separa', () => {
    expect(palavrasNovas([fala([w('a', 0, nova('a.0')), w('b', 1, nova('b.0'))])]).map((x) => x.id)).toEqual(['a', 'b'])
    expect(palavrasNovas([fala([w('a', 0, nova('a.0')), w('b', 1, { ...nova('a.0'), cut: true }), w('c', 2, nova('a.0'))])]).map((x) => x.txt)).toEqual(['a', 'c'])
  })
})
