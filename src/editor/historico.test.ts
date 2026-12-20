import { beforeEach, describe, expect, it, vi } from 'vitest'
import { aplicarOrdem, juntarComAbaixo } from '../core/cortes'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { desfazer, MAX_PASSOS, refazer } from './historico'
import { useEditor } from './store'

const fala = (uid: number, s: number, palavras: string[], x: Partial<Fala> = {}): Fala =>
  ({
    type: 'row', uid, start: s, end: s + palavras.length, cut: false, t: palavras.join(' '),
    words: palavras.map((t, k) => ({ t, s: s + k, e: s + k + 0.9, type: 'word' })), ...x,
  }) as unknown as Fala

describe('juntarComAbaixo', () => {
  it('junta a fala de baixo no fim desta', () => {
    const r = juntarComAbaixo([fala(1, 0, ['a', 'b']), fala(2, 2, ['c'])], 0)!
    expect(r).toHaveLength(1)
    expect((r[0] as Fala).t).toBe('a b c')
    expect((r[0] as Fala).end).toBe(3)
  })
  it('não junta com fala cortada, pausa no meio, bloco ou outra parte', () => {
    expect(juntarComAbaixo([fala(1, 0, ['a']), fala(2, 1, ['b'], { cut: true })], 0)).toBeNull()
    expect(juntarComAbaixo([fala(1, 0, ['a']), fala(2, 1, ['x'], { cut: true }), fala(3, 2, ['b'])], 0)).toBeNull()
    expect(juntarComAbaixo([fala(1, 0, ['a']), { type: 'band', name: 'B', alvo: null } as ItemRoteiro, fala(3, 2, ['b'])], 0)).toBeNull()
    expect(juntarComAbaixo([fala(1, 0, ['a'], { parte: 0 }), fala(2, 1, ['b'], { parte: 1 })], 0)).toBeNull()
    expect(juntarComAbaixo([fala(1, 0, ['a'])], 0)).toBeNull()
  })
})

describe('desfazer e refazer', () => {
  let agora = 0
  beforeEach(() => {
    vi.spyOn(performance, 'now').mockImplementation(() => agora)
    useEditor.setState({ token: useEditor.getState().token + 1, items: [], motions: [], fontes: [], pronto: false })
    useEditor.setState({ items: [fala(1, 0, ['a'])], pronto: true })
  })
  const mudar = (t: string) => {
    agora += 1000
    useEditor.setState({ items: [fala(1, 0, [t])] })
  }
  const txt = () => (useEditor.getState().items[0] as Fala).t

  it('desfaz e refaz cada ação', () => {
    mudar('b')
    mudar('c')
    desfazer()
    expect(txt()).toBe('b')
    desfazer()
    expect(txt()).toBe('a')
    desfazer()
    expect(txt()).toBe('a')
    refazer()
    refazer()
    expect(txt()).toBe('c')
  })
  it('mudanças seguidas (arrastar) viram um passo só', () => {
    mudar('b')
    agora += 50
    useEditor.setState({ items: [fala(1, 0, ['b2'])] })
    agora += 50
    useEditor.setState({ items: [fala(1, 0, ['b3'])] })
    desfazer()
    expect(txt()).toBe('a')
  })
  it('uma ação nova apaga o refazer', () => {
    mudar('b')
    desfazer()
    mudar('z')
    refazer()
    expect(txt()).toBe('z')
  })
  it('a ordem das partes volta junto com os tempos das falas', () => {
    const fontes = [{ off: 0, dur: 5, enq: {} }, { off: 6, dur: 3, enq: {} }] as never
    useEditor.setState({ token: useEditor.getState().token + 1, items: [], pronto: false })
    useEditor.setState({ fontes, items: [fala(1, 0, ['a'], { parte: 0 }), fala(2, 6, ['b'], { parte: 1 })], pronto: true })
    const foto = () => JSON.stringify([useEditor.getState().fontes.map((f) => f.off), useEditor.getState().items])
    const antes = foto()
    agora += 1000
    const r = aplicarOrdem(useEditor.getState().fontes, useEditor.getState().items, [1, 0])
    useEditor.setState({ fontes: r.fontes })
    useEditor.setState({ items: r.items })
    const depois = foto()
    expect(depois).not.toBe(antes)
    desfazer()
    expect(foto()).toBe(antes)
    refazer()
    expect(foto()).toBe(depois)
  })
  it(`guarda até ${MAX_PASSOS} passos`, () => {
    for (let k = 0; k < MAX_PASSOS + 5; k++) mudar('p' + k)
    for (let k = 0; k < MAX_PASSOS + 5; k++) desfazer()
    expect(txt()).toBe('p4')
  })
})
