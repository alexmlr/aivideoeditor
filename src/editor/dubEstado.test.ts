import { beforeEach, describe, expect, it } from 'vitest'
import type { Fala } from '../core/tipos'
import { alvosAgora, casarDub, encaixesDub, faltaDublar, legendaDaDub, porDublagem, tirarDublagem, useDublagens, type Dublagem, type FalaDub } from './dubEstado'
import { useEditor, type FonteVideo } from './store'

let n = 0
const linha = (s: number, t: string): Fala => {
  const ps = t.split(' ')
  return { type: 'row', uid: ++n, cut: false, start: s, end: s + ps.length * 0.5, words: ps.map((p, i) => ({ t: p, s: s + i * 0.5, e: s + i * 0.5 + 0.4, cut: false })) } as Fala
}
const fonte = { id: 7, off: 0, dur: 60, name: 'a.mp4', size: 1, w: 1920, h: 1080, fps: 30, enq: { z: 1, ox: 0, oy: 0 } } as unknown as FonteVideo
const dita = (o: string, s: number, t: string): FalaDub => {
  const ps = t.split(' ')
  return { f: 7, s, e: s + 1, o, t, ws: ps.map((p, i) => ({ t: p, s: 0.04 + i * 0.3, e: 0.3 + i * 0.3 })), mp3: new Blob(['x']), de: 0, dur: ps.length * 0.3 + 0.1 }
}
const por = (items: Fala[]) => useEditor.setState({ items, fontes: [fonte], fps: 30, vinhetas: [] })

beforeEach(() => {
  useDublagens.setState({ lista: [], ouvir: null })
  por([linha(1, 'Bom dia pessoal hoje'), linha(5, 'Vamos editar um vídeo'), linha(9, 'Bom dia pessoal hoje')])
})
const inteira = (): Dublagem => {
  const as = alvosAgora()
  return { id: 'en', lufs: -18, falas: [dita(as[0].o, as[0].s, 'Good morning everyone'), dita(as[1].o, as[1].s, "Let's edit a video"), dita(as[2].o, as[2].s, 'Morning again')] }
}

describe('a dublagem presa às falas', () => {
  it('cada fala acha a sua, também quando o texto se repete', () => {
    expect(casarDub(alvosAgora(), inteira()).map((x) => x?.t)).toEqual(['Good morning everyone', "Let's edit a video", 'Morning again'])
  })
  it('depois de um corte, só a fala que mudou precisa ser dublada', () => {
    const d = inteira()
    porDublagem(d)
    expect(faltaDublar('en')).toHaveLength(0)
    expect(faltaDublar('es')).toHaveLength(3)
    const items = useEditor.getState().items as Fala[]
    por(items.map((it, i) => (i === 1 ? { ...it, words: it.words!.map((w, k) => (k === 3 ? { ...w, cut: true } : w)) } : it)))
    expect(faltaDublar('en').map((a) => a.o)).toEqual(['Vamos editar um'])
    por(items.map((it, i) => (i === 1 ? { ...it, cut: true } : it)))
    expect(faltaDublar('en')).toHaveLength(0)
    expect(encaixesDub(d)).toHaveLength(2)
  })
  it('as falas entram em ordem, sem uma passar por cima da outra', () => {
    const es = encaixesDub(inteira())
    es.forEach((x, i) => i && expect(x.t).toBeGreaterThanOrEqual(es[i - 1].t + es[i - 1].fala.dur / es[i - 1].v))
  })
})

describe('a legenda da voz dublada', () => {
  it('tem o texto e a hora da voz, e fica a mesma enquanto nada muda', () => {
    porDublagem(inteira())
    const t = legendaDaDub('en')!
    expect(legendaDaDub('en')).toBe(t)
    const blocos = t.blocos!(2)
    expect(blocos.flatMap((b) => b.l.flat().map((w) => w.t)).join(' ')).toContain('Good morning everyone')
    blocos.forEach((b, i) => i && expect(b.s).toBeGreaterThanOrEqual(blocos[i - 1].e - 1e-6))
    tirarDublagem('en')
    expect(legendaDaDub('en')).toBeUndefined()
  })
  it('num idioma sem espaços, as linhas também saem', () => {
    const as = alvosAgora()
    porDublagem({ id: 'ja', lufs: -18, falas: [{ ...dita(as[1].o, as[1].s, 'x'), t: '皆さん、おはよう', ws: [{ t: '皆さん、', s: 0, e: 0.4 }, { t: 'おはよう', s: 0.4, e: 0.9 }], dur: 1 }] })
    expect(legendaDaDub('ja')!.blocos!(1).map((b) => b.l.map((l) => l.map((w) => w.t).join('')).join('|'))).toEqual(['皆さん、おはよう'])
  })
})
