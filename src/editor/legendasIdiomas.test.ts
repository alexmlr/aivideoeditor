import { describe, expect, it } from 'vitest'
import { aplicarQuebras, falasTexto } from '../core/legendasIA'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { blocosLegenda, textoLegendas, type BlocoLeg } from './legendas'
import { baseDaTraducao, blocosTraduzidos, casar, IDIOMAS, juntarTraducao, linhasSemEspaco, noTempo, quantasVelhas, type BaseTrad } from './legendasIdiomas'
import { crc32, zipTextos } from './zip'

const fala = (s: string, em: number, o: Partial<Fala> = {}): Fala => {
  const words = s.split(' ').map((t, k) => ({ t, s: em + k * 0.4, e: em + k * 0.4 + 0.35, cut: false }))
  return { type: 'row', cut: false, start: em, end: words[words.length - 1].e, words, ...o }
}
const fontes = [{ id: 7, off: 0, dur: 20 }, { id: 9, off: 22, dur: 20 }]
const items: ItemRoteiro[] = [fala('Olá, pessoal, tudo bem?', 1), fala('Hoje eu vou mostrar como editar um vídeo do começo ao fim.', 4), fala('Vamos lá.', 24)]
const txt = (bs: BlocoLeg[]) => bs.map((b) => b.l.map((l) => l.map((w) => w.t).join(' ')).join(' / '))
/** Cada texto em "inglês de mentira": o original em maiúsculas. */
const novas = (base: BaseTrad[]) => new Map(base.map((b) => [b, b.o.toUpperCase()]))

describe('base da tradução', () => {
  it('conta o tempo dentro de cada parte do vídeo', () => {
    const base = baseDaTraducao(items, fontes)
    expect(base.map((b) => [b.f, +b.s.toFixed(2), b.o])).toEqual([[7, 1, 'Olá, pessoal, tudo bem?'], [7, 4, 'Hoje eu vou mostrar como editar um vídeo do começo ao fim.'], [9, 2, 'Vamos lá.']])
  })
  it('não muda com a quebra de linha da IA', () => {
    const q = aplicarQuebras(items, falasTexto(items, true), [{ n: 2, t: 'Hoje eu | vou mostrar | como editar | um vídeo | do começo | ao fim.' }]).items
    expect(blocosLegenda(q, 2).length).toBeGreaterThan(blocosLegenda(items, 2).length)
    expect(baseDaTraducao(q, fontes)).toEqual(baseDaTraducao(items, fontes))
  })
})

describe('tradução no roteiro', () => {
  const base = baseDaTraducao(items, fontes)
  const trad = juntarTraducao(undefined, 'en', base, novas(base))
  it('sai no tempo das falas', () => {
    const bs = blocosTraduzidos(items, fontes, trad, 2)
    expect(txt(bs)).toEqual(['OLÁ, PESSOAL, TUDO BEM?', 'HOJE EU VOU MOSTRAR COMO EDITAR / UM VÍDEO DO COMEÇO AO FIM.', 'VAMOS LÁ.'])
    expect([bs[0].s, bs[2].s]).toEqual([1, 24])
    const ws = bs[1].l.flat()
    expect(ws[ws.length - 1].e).toBeCloseTo((items[1] as Fala).end, 5)
  })
  it('acompanha a ordem das partes', () => {
    const trocadas = [{ id: 7, off: 22, dur: 20 }, { id: 9, off: 0, dur: 20 }]
    const outra = [fala('Vamos lá.', 2), fala('Olá, pessoal, tudo bem?', 23), fala('Hoje eu vou mostrar como editar um vídeo do começo ao fim.', 26)]
    expect(quantasVelhas(baseDaTraducao(outra, trocadas), trad)).toBe(0)
    expect(blocosTraduzidos(outra, trocadas, trad, 2)[0].s).toBe(2)
  })
  it('o que mudou pede só a parte dele; enquanto isso, vale o texto daquele tempo', () => {
    const f = items[1] as Fala
    const cortada = [items[0], { ...f, words: f.words!.map((w, k) => ({ ...w, cut: k >= 6 })) }, items[2]] as ItemRoteiro[]
    const b2 = baseDaTraducao(cortada, fontes)
    const cs = casar(b2, trad)
    expect(cs.map((c) => c.velha)).toEqual([false, true, false])
    expect(cs[1].t).toContain('HOJE EU VOU')
    const t2 = juntarTraducao(trad, 'en', b2, new Map([[b2[1], 'TODAY']]))
    expect(quantasVelhas(b2, t2)).toBe(0)
    expect(txt(blocosTraduzidos(cortada, fontes, t2, 2))).toEqual(['OLÁ, PESSOAL, TUDO BEM?', 'TODAY', 'VAMOS LÁ.'])
  })
  it('um trecho cortado volta com a tradução dele', () => {
    const sem = [{ ...(items[0] as Fala), cut: true }, items[1], items[2]] as ItemRoteiro[]
    const b2 = baseDaTraducao(sem, fontes)
    const t2 = juntarTraducao(trad, 'en', b2, new Map())
    expect(quantasVelhas(baseDaTraducao(items, fontes), t2)).toBe(0)
  })
  it('a que não veio fica de fora, sem inventar', () => {
    const t = juntarTraducao(undefined, 'es', base, new Map([[base[0], 'Hola']]))
    expect(txt(blocosTraduzidos(items, fontes, t, 2))).toEqual(['Hola'])
    expect(quantasVelhas(base, t)).toBe(2)
  })
})

describe('idiomas sem espaço entre as palavras', () => {
  it('quebra sem partir palavra nem começar com pontuação', () => {
    const s = '今日は、動画を最初から最後まで編集する方法をお見せします。'
    const ls = linhasSemEspaco(s, 'ja', 12)
    expect(ls.join('')).toBe(s)
    expect(ls.length).toBeGreaterThan(1)
    for (const l of ls) expect(l).not.toMatch(/^[、。]/)
  })
  it('cada linha é uma peça só (sem espaços no arquivo)', () => {
    const base = baseDaTraducao(items, fontes)
    const t = juntarTraducao(undefined, 'ja', base, new Map([[base[1], '今日は、動画を最初から最後まで編集する方法をお見せします。']]))
    const bs = blocosTraduzidos(items, fontes, t, 2, 42)
    expect(bs.every((b) => b.l.length <= 2 && b.l.every((l) => l.length === 1))).toBe(true)
    expect(textoLegendas(bs, (x) => x, 'srt')).not.toMatch(/[ぁ-ん一-龯] [ぁ-ん一-龯]/)
  })
  it('o tempo é dividido pelo tamanho de cada palavra', () => {
    const ws = noTempo(['a', 'bbb'], 10, 16)
    expect(ws).toEqual([{ t: 'a', s: 10, e: 12 }, { t: 'bbb', s: 12, e: 16 }])
  })
})

it('cada idioma tem um código só', () => {
  expect(new Set(IDIOMAS.map((x) => x.id)).size).toBe(IDIOMAS.length)
})

it('o .zip abre com os textos certos', async () => {
  expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  const b = new DataView(await zipTextos([{ nome: 'legendas_en.srt', texto: 'olá' }, { nome: 'b.vtt', texto: '' }], new Date(2026, 11, 28, 10, 30)).arrayBuffer())
  expect(b.getUint32(0, true)).toBe(0x04034b50)
  const fim = b.byteLength - 22
  expect(b.getUint32(fim, true)).toBe(0x06054b50)
  expect(b.getUint16(fim + 10, true)).toBe(2)
  // o índice aponta para o começo de cada arquivo
  const ind = b.getUint32(fim + 16, true)
  expect(b.getUint32(ind, true)).toBe(0x02014b50)
  expect(b.getUint32(ind + 42, true)).toBe(0)
  const seg = ind + 46 + b.getUint16(ind + 28, true)
  expect(b.getUint32(b.getUint32(seg + 42, true), true)).toBe(0x04034b50)
})
