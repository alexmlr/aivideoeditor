import { describe, expect, it } from 'vitest'
import { andarPonta, caixaNaJanela, caminhoDaJanela, enqEmPe, enqNaJanela, escolherClipes, janelaEm, limitesDoClipe, recortar, recortarCortes, type AmostraRosto, type Enq, type TrechoIA } from './clipes'
import type { FalaComTempo } from './publicar'
import type { Intervalo } from './tipos'

/** 20 falas de 5 s, coladas, gravadas com 1 s entre elas. */
const falas: FalaComTempo[] = Array.from({ length: 20 }, (_, i) => ({ n: i + 1, uid: i + 1, spk: null, t: 'fala ' + (i + 1), ini: i * 5, fim: (i + 1) * 5, w0: i * 5 + 0.15, w1: i * 5 + 4.9, T: [i * 6, i * 6 + 5], W: [i * 6 + 0.15, i * 6 + 4.9] }))
const ranges: Intervalo[] = falas.map((f) => ({ s: f.T[0], e: f.T[1], acc: f.ini, he: false }))
const fontes = [{ id: 1, off: 0, dur: 200 }]
const r = (de: number, ate: number, nota: number, titulo = 'T' + de): TrechoIA => ({ de, ate, nota, titulo, gancho: 'g', motivo: 'm' })
let id = 0
const escolher = (rs: TrechoIA[], faixa = { min: 15, max: 40 }, n = 5) => escolherClipes(rs, falas, fontes, faixa, n, () => 'c' + ++id)
const lim = (c: Parameters<typeof limitesDoClipe>[0]) => limitesDoClipe(c, fontes, ranges, 100)

describe('escolherClipes', () => {
  it('as melhores primeiro, sem o mesmo momento duas vezes e sem fala que não existe', () => {
    const cs = escolher([r(1, 5, 60), r(2, 6, 90), r(10, 14, 75), r(40, 44, 99)])
    expect(cs.map((c) => [c.titulo, c.nota])).toEqual([['T2', 90], ['T10', 75]])
    expect(lim(cs[0])).toEqual([5, 30])
    expect(cs[0].de).toEqual({ f: 1, s: 6 })
  })
  it('acerta a duração: encurta pelo fim e completa com as falas seguintes', () => {
    const [longo, curto] = escolher([r(1, 15, 90), r(12, 12, 80)])
    expect(lim(longo)).toEqual([0, 40])
    expect(lim(curto)).toEqual([55, 70])
    // no fim do vídeo não há seguinte: entram as de antes
    expect(lim(escolher([r(20, 20, 80)])[0])).toEqual([85, 100])
  })
  it('não repete o momento que a pessoa já tem', () => {
    const outra = (jaTem: [number, number][]) => escolherClipes([r(2, 6, 90), r(10, 14, 75)], falas, fontes, { min: 15, max: 40 }, 5, () => 'c' + ++id, jaTem).map((c) => c.titulo)
    expect(outra([])).toEqual(['T2', 'T10'])
    // (de 5 a 30 s ela já tem: a melhor da IA fica de fora)
    expect(outra([[5, 30]])).toEqual(['T10'])
    expect(outra([[5, 30], [45, 70]])).toEqual([])
  })
  it('no máximo a quantidade pedida', () => expect(escolher([r(1, 4, 1), r(6, 9, 2), r(11, 14, 3)], undefined, 2)).toHaveLength(2))
})

describe('os limites', () => {
  it('acompanham os cortes', () => {
    const [c] = escolher([r(2, 6, 90)])
    // a fala 3 saiu do vídeo
    const sem = ranges.filter((_, i) => i !== 2)
    let acc = 0
    const novo = sem.map((x) => {
      const y = { ...x, acc }
      acc += x.e - x.s
      return y
    })
    expect(limitesDoClipe(c, fontes, novo, acc)).toEqual([5, 25])
    expect(limitesDoClipe(c, [{ id: 2, off: 0, dur: 1 }], novo, acc)).toBeNull()
  })
  it('uma fala a mais ou a menos em cada ponta', () => {
    expect(andarPonta(falas, [5, 30], 'de', -1)).toEqual([0, 5])
    expect(andarPonta(falas, [5, 30], 'de', 1)).toEqual([2, 5])
    expect(andarPonta(falas, [5, 30], 'ate', 1)).toEqual([1, 6])
    expect(andarPonta(falas, [0, 5], 'de', -1)).toBeNull()
    expect(andarPonta(falas, [0, 5], 'ate', -1)).toBeNull()
    expect(andarPonta(falas, [95, 100], 'ate', 1)).toBeNull()
    expect(andarPonta([], [0, 5], 'ate', 1)).toBeNull()
  })
})

describe('recortar', () => {
  it('os trechos do pedaço, começando em 0', () => {
    const p = recortar(ranges, 7, 22)
    expect(p.edDur).toBe(15)
    expect(p.ranges.map((x) => [x.s, x.e, x.acc])).toEqual([[8, 11, 0], [12, 17, 3], [18, 23, 8], [24, 26, 13]])
  })
  it('os cortes do plano, com o ponto certo da gravação', () => {
    const cs = [{ seqInicio: 0, seqFim: 5, origemInicio: 10, camera: 0 }, { seqInicio: 5, seqFim: 12, origemInicio: 40, camera: 1 }]
    expect(recortarCortes(cs, 3, 9)).toEqual([{ seqInicio: 0, seqFim: 2, origemInicio: 13, camera: 0 }, { seqInicio: 2, seqFim: 6, origemInicio: 40, camera: 1 }])
  })
})

describe('a janela em pé', () => {
  const L = 0.316
  const am = (...xs: (number | null)[]): AmostraRosto[] => xs.map((x, i) => ({ t: i, x }))
  it('fica parada enquanto o rosto só balança', () => {
    expect(caminhoDaJanela(am(0.5, 0.52, 0.47, 0.53, 0.5), L)).toEqual([{ t: 0, x: 0.5, leva: 0 }])
  })
  it('desliza quando a pessoa anda, e uma leitura errada não puxa', () => {
    expect(caminhoDaJanela(am(0.3, 0.3, 0.9, 0.3, 0.3), L)).toHaveLength(1)
    const ps = caminhoDaJanela(am(0.3, 0.3, 0.3, 0.6, 0.6, 0.6), L)
    expect(ps.map((p) => p.x)).toEqual([0.3, 0.6])
    expect(ps[1].leva).toBeGreaterThan(0)
    const [a, meio, b] = [0, ps[1].t + ps[1].leva / 2, 5].map((t) => janelaEm(ps, t))
    expect([a, b]).toEqual([0.3, 0.6])
    expect(meio).toBeCloseTo(0.45, 5)
  })
  it('num corte, pula de uma vez, na hora do corte', () => {
    const ps = caminhoDaJanela([{ t: 0, x: 0.3 }, { t: 1, x: 0.3 }, { t: 2.5, x: 0.4, corte: true }, { t: 3, x: 0.4 }], L)
    expect(ps).toEqual([{ t: 0, x: 0.3, leva: 0 }, { t: 2.5, x: 0.4, leva: 0 }])
    expect(janelaEm(ps, 2.49)).toBe(0.3)
    expect(janelaEm(ps, 2.5)).toBe(0.4)
  })
  it('nunca passa da borda; sem rosto, o meio; no vídeo em pé, o quadro todo', () => {
    expect(caminhoDaJanela(am(0.02), L)[0].x).toBeCloseTo(L / 2, 6)
    expect(caminhoDaJanela(am(null, null), L)[0].x).toBe(0.5)
    expect(caminhoDaJanela(am(0.1, 0.9), 1)).toEqual([{ t: 0, x: 0.5, leva: 0 }])
    // ninguém no começo: vale o primeiro rosto que aparecer
    expect(caminhoDaJanela(am(null, null, 0.7), L)[0]).toMatchObject({ t: 0, x: 0.7 })
  })
})

describe('do vídeo deitado para o vídeo em pé', () => {
  const Q = { w: 1920, h: 1080 }
  const V = { w: 1080, h: 1920 }
  /** Onde a imagem fica (px), com o mesmo cálculo da exportação. */
  const caixa = (e: Enq, w: number, h: number, T: { w: number; h: number }) => {
    const s = Math.max(T.w / w, T.h / h) * e.z
    const [cx, cy] = [T.w * (0.5 + e.ox), T.h * (0.5 + e.oy)]
    return { x0: cx - (w * s) / 2, x1: cx + (w * s) / 2, y0: cy - (h * s) / 2, y1: cy + (h * s) / 2 }
  }
  it('a janela mostra o mesmo pedaço da gravação, na altura toda', () => {
    for (const e of [{ z: 1, ox: 0, oy: 0 }, { z: 1.4, ox: 0.1, oy: -0.08 }])
      for (const [w, h] of [[3840, 2160], [1440, 1080]]) {
        const x = 0.62
        const a = caixa(e, w, h, Q)
        const b = caixa(enqNaJanela(e, w, h, x, Q, V), w, h, V)
        const k = V.h / Q.h
        const esq = x * Q.w - V.w / k / 2
        expect(b.x0).toBeCloseTo((a.x0 - esq) * k, 4)
        expect(b.x1).toBeCloseTo((a.x1 - esq) * k, 4)
        expect(b.y0).toBeCloseTo(a.y0 * k, 4)
        expect(b.y1).toBeCloseTo(a.y1 * k, 4)
      }
  })
  it('num vídeo que já é em pé, nada muda', () => {
    const e = { z: 1.3, ox: 0.05, oy: 0.1 }
    const y = enqNaJanela(e, 1080, 1920, 0.5, V, V)
    expect(y.z).toBeCloseTo(1.3, 6)
    expect(y.ox).toBeCloseTo(0.05, 6)
    expect(enqEmPe(e, 1080, 1920, V, V)).toBe(e)
  })
  it('um rosto no meio da janela fica no meio do vídeo em pé', () => {
    const c = caixaNaJanela({ x0: 900, x1: 1100, y0: 200, y1: 500 }, 1000 / 1920, Q, V)
    expect((c.x0 + c.x1) / 2).toBeCloseTo(540, 4)
    expect(c.y0).toBeCloseTo((200 * 1920) / 1080, 4)
    // (o que passa da janela é cortado nela)
    expect(caixaNaJanela({ x0: 0, x1: 100, y0: 0, y1: 10 }, 0.8, Q, V)).toMatchObject({ x0: 0, x1: 0 })
  })
  it('a mídia que cobria a tela continua cobrindo', () => {
    for (const e of [{ z: 1, ox: 0, oy: 0 }, { z: 1.5, ox: 0.2, oy: -0.2 }]) {
      const b = caixa(enqEmPe(e, 1920, 1080, Q, V), 1920, 1080, V)
      expect(b.x0).toBeLessThanOrEqual(1e-6)
      expect(b.x1).toBeGreaterThanOrEqual(V.w - 1e-6)
      expect(b.y0).toBeLessThanOrEqual(1e-6)
      expect(b.y1).toBeGreaterThanOrEqual(V.h - 1e-6)
    }
  })
  it('a mídia menor cabe inteira, do mesmo lado', () => {
    const direita = caixa(enqEmPe({ z: 0.3, ox: 0.3, oy: -0.25 }, 1600, 900, Q, V), 1600, 900, V)
    expect(direita.x0).toBeGreaterThan(0)
    expect(direita.x1).toBeLessThanOrEqual(V.w)
    expect((direita.x0 + direita.x1) / 2).toBeGreaterThan(V.w / 2)
    expect((direita.y0 + direita.y1) / 2).toBeLessThan(V.h / 2)
    const larga = caixa(enqEmPe({ z: 0.9, ox: 0, oy: 0 }, 1920, 1080, Q, V), 1920, 1080, V)
    expect(larga.x1 - larga.x0).toBeCloseTo(0.92 * V.w, 3)
    // com recorte, é a parte que aparece que fica dentro
    const e = enqEmPe({ z: 0.8, ox: 0.1, oy: 0, c: [0.5, 0, 0, 0] }, 1920, 1080, Q, V)
    const b = caixa(e, 1920, 1080, V)
    const meio = (b.x0 + b.x1) / 2
    expect(meio).toBeGreaterThan(0)
    expect(b.x1).toBeLessThanOrEqual(V.w + 1e-6)
  })
})
