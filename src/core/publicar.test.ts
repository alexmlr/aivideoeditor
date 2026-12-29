import { describe, expect, it } from 'vitest'
import { capitulosNoVideo, descricaoYoutube, falasComTempo, hashtag, pontoDe, tagsYoutube, tempoCapitulo, tempoDe } from './publicar'
import { calcRanges, FPS_PADRAO } from './trechos'
import type { Fala, ItemRoteiro } from './tipos'

/** Uma fala que começa em s, com uma palavra a cada 0,4 s. */
const fala = (uid: number, s: number, t: string, x: Partial<Fala> = {}): Fala => {
  const ws = t.split(' ').map((w, k) => ({ t: w, s: s + k * 0.4, e: s + k * 0.4 + 0.35, cut: false }))
  return { type: 'row', uid, t, start: s, end: ws[ws.length - 1].e, cut: false, words: ws, spk: null, ...x }
}
const fontes = [{ id: 7, off: 0, dur: 60 }, { id: 9, off: 62, dur: 60 }]
const conta = (items: ItemRoteiro[], fs = fontes) => {
  const { ranges, edDur } = calcRanges(items, fs, FPS_PADRAO)
  return { ranges, edDur, falas: falasComTempo(items, fs, FPS_PADRAO, ranges, edDur) }
}

describe('falasComTempo', () => {
  it('numera só o que ficou no vídeo, com os tempos do vídeo editado', () => {
    const items: ItemRoteiro[] = [{ type: 'band', name: 'Bloco' }, fala(1, 1, 'oi tudo bem'), fala(2, 10, 'errei de novo', { cut: true }), fala(3, 20, 'vamos ao que interessa'), fala(4, 70, 'na outra parte')]
    const { falas, edDur } = conta(items)
    expect(falas.map((f) => [f.n, f.uid, f.t])).toEqual([[1, 1, 'oi tudo bem'], [2, 3, 'vamos ao que interessa'], [3, 4, 'na outra parte']])
    expect(falas[0].ini).toBe(0)
    expect(falas[2].fim).toBeCloseTo(edDur, 6)
    // a palavra começa depois da margem do corte
    for (const f of falas) {
      expect(f.w0).toBeGreaterThan(f.ini + 0.1)
      expect(f.w1).toBeLessThan(f.fim)
      expect(f.W[1] - f.W[0]).toBeCloseTo(f.w1 - f.w0, 6)
    }
    expect(falas[1].W[0]).toBe(20)
  })
  it('uma palavra cortada no meio não conta no tempo nem no texto', () => {
    const it0 = fala(1, 5, 'a b c d e f')
    it0.words![2].cut = it0.words![3].cut = true
    const [f] = conta([it0]).falas
    expect(f.t).toBe('a b e f')
    expect(f.w1 - f.w0).toBeLessThan(f.W[1] - f.W[0] - 0.5)
  })
})

describe('pontos', () => {
  it('ficam presos à parte do vídeo, mesmo quando ela muda de lugar', () => {
    const p = pontoDe(fontes, 70)
    expect(p).toEqual({ f: 9, s: 8 })
    expect(tempoDe([{ id: 9, off: 0, dur: 60 }, { id: 7, off: 62, dur: 60 }], p)).toBe(8)
    expect(tempoDe([fontes[0]], p)).toBeNull()
  })
})

describe('capítulos', () => {
  const longo = Array.from({ length: 20 }, (_, i) => fala(i + 1, i * 2.8, 'uma fala bem comprida aqui mesmo'))
  const { ranges, edDur } = conta(longo)
  const cap = (s: number, titulo: string) => ({ f: 7, s, titulo })
  it('o primeiro fica em 0:00, e nenhum tem menos de 10 segundos', () => {
    const cs = capitulosNoVideo([cap(2, 'Começo'), cap(8, 'Cedo demais'), cap(16, 'Meio'), cap(30, ' Final '), cap(54, 'No fim não cabe')], fontes, ranges, edDur)
    expect(cs.map((c) => c.titulo)).toEqual(['Começo', 'Meio', 'Final'])
    expect(cs[0].x).toBe(0)
    expect(cs.map((c) => c.i)).toEqual([0, 2, 3])
  })
  it('com menos de três, o vídeo sai sem capítulos', () => {
    expect(capitulosNoVideo([cap(0, 'A'), cap(20, 'B')], fontes, ranges, edDur)).toEqual([])
    expect(capitulosNoVideo([cap(0, 'A'), cap(20, 'B'), cap(35, '  ')], fontes, ranges, edDur)).toEqual([])
  })
  it('a hora', () => expect([0, 9.9, 65, 725, 3723].map(tempoCapitulo)).toEqual(['0:00', '0:09', '1:05', '12:05', '1:02:03']))
})

describe('o texto do YouTube', () => {
  it('a descrição com os capítulos e as hashtags', () => {
    expect(descricaoYoutube({ descricao: ' Olá. ', capitulos: [{ x: 0, titulo: 'Começo' }, { x: 65, titulo: 'Meio' }], hashtags: ['Edição de vídeo', '#ia', '##'] })).toBe('Olá.\n\nCapítulos\n0:00 Começo\n1:05 Meio\n\n#Ediçãodevídeo #ia')
    expect(descricaoYoutube({ descricao: 'Só isso', capitulos: [], hashtags: [] })).toBe('Só isso')
  })
  it('as tags até o limite, sem repetir', () => {
    expect(tagsYoutube(['a, b', 'c', 'c', ' ', 'd'])).toBe('a  b, c, d')
    expect(tagsYoutube(Array.from({ length: 80 }, (_, i) => 'etiqueta ' + i)).length).toBeLessThanOrEqual(500)
    expect(hashtag('#Vídeo_1!')).toBe('#Vídeo_1')
  })
})
