import { describe, expect, it } from 'vitest'
import type { ItemRoteiro } from '../tipos'
import { ajustesDosTrechos, calcularVolume, ganhoEm, montarAgenda, MUDO, Tratador } from './agenda'
import { ajustesPadrao, ESTILOS_AUDIO, filtroEq, respostaDb } from './ajustes'
import { CadeiaVoz, Limitador, type AjustesCadeia } from './cadeia'
import { FFT } from './fft'
import { alinhar, aplicarIA, cursorIA, faltando, juntar, TRANSICAO } from './ia'
import { analisar, energiaK, lufs } from './medir'

/** Ruído repetível (o teste dá sempre o mesmo resultado). */
function sorteio(semente: number) {
  let s = semente
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1
}
const rms = (x: Float32Array, a = 0, b = x.length) => Math.sqrt(x.subarray(a, b).reduce((t, v) => t + v * v, 0) / (b - a))
const db = (v: number) => 20 * Math.log10(v)
const neutro = (): AjustesCadeia => ({ ...ajustesPadrao(), saidaDb: 0 })

/** "Voz" de mentira: tons com harmônicos que ligam e desligam, com ruído de fundo. */
function voz(sr: number, seg: number, amp: number, ruido: number, palavras: { s: number; e: number }[]) {
  const r = sorteio(7)
  const x = new Float32Array(sr * seg)
  for (let i = 0; i < x.length; i++) {
    const t = i / sr
    const on = palavras.some((p) => t >= p.s && t < p.e)
    let v = 0
    if (on) for (let h = 1; h <= 12; h++) v += Math.sin(2 * Math.PI * 140 * h * t + h) / h
    x[i] = v * amp + r() * ruido
  }
  return x
}
const PAL = Array.from({ length: 10 }, (_, i) => ({ s: i, e: i + 0.6 }))

describe('FFT', () => {
  it('vai e volta sem mudar o som', () => {
    const r = sorteio(3)
    const a = Float32Array.from({ length: 512 }, r)
    const b = Float32Array.from({ length: 512 }, r)
    const x = a.slice()
    const y = b.slice()
    const f = new FFT(512)
    f.direta(x, y)
    f.inversa(x, y)
    for (let i = 0; i < 512; i++) {
      expect(x[i]).toBeCloseTo(a[i], 5)
      expect(y[i]).toBeCloseTo(b[i], 5)
    }
  })
})

describe('volume percebido (LUFS)', () => {
  it('um tom de 997 Hz a −23 dBFS nos dois lados dá −23 LUFS', () => {
    for (const sr of [16000, 48000]) {
      const x = Float32Array.from({ length: sr * 5 }, (_, i) => Math.pow(10, -23 / 20) * Math.sin((2 * Math.PI * 997 * i) / sr))
      expect(lufs(energiaK(x, sr))).toBeCloseTo(-23, 1)
    }
  })
})

describe('equalizador', () => {
  it('cada ponto dá o ganho pedido na frequência dele', () => {
    expect(respostaDb(filtroEq(0, { f: 120, g: 6 }, 48000), 20, 48000)).toBeCloseTo(6, 0)
    expect(respostaDb(filtroEq(1, { f: 350, g: -5 }, 48000), 350, 48000)).toBeCloseTo(-5, 3)
    expect(respostaDb(filtroEq(2, { f: 3200, g: 4 }, 48000), 3200, 48000)).toBeCloseTo(4, 3)
    expect(respostaDb(filtroEq(3, { f: 9000, g: 6 }, 48000), 20000, 48000)).toBeCloseTo(6, 0)
  })
})

describe('cadeia', () => {
  it('com tudo em zero o som sai igual, só atrasado', () => {
    const r = sorteio(5)
    const x = Float32Array.from({ length: 48000 }, () => r() * 0.3)
    const y = Float32Array.from({ length: 48000 }, () => r() * 0.3)
    const c = new CadeiaVoz(48000)
    c.ajustar(neutro())
    c.assentar()
    const a = new Float32Array(x.length)
    const b = new Float32Array(x.length)
    c.processar(x, y, a, b)
    for (let i = 5000; i < 47000; i += 37) {
      if (i + c.atraso >= x.length) break
      expect(a[i + c.atraso]).toBeCloseTo(x[i], 4)
      expect(b[i + c.atraso]).toBeCloseTo(y[i], 4)
    }
  })
  it('desligada devolve o original, com o mesmo atraso', () => {
    const r = sorteio(9)
    const x = Float32Array.from({ length: 20000 }, () => r() * 0.5)
    const c = new CadeiaVoz(48000)
    c.ligada = false
    c.ajustar({ ...neutro(), ...ESTILOS_AUDIO.radio.r, saidaDb: 12 })
    c.assentar()
    const a = new Float32Array(x.length)
    c.processar(x, x, a, new Float32Array(x.length))
    for (let i = 0; i + c.atraso < x.length; i += 101) expect(a[i + c.atraso]).toBeCloseTo(x[i], 6)
  })
  it('o tamanho dos pedaços não muda o resultado', () => {
    const x = voz(48000, 2, 0.1, 0.01, PAL)
    const roda = (tam: number) => {
      const c = new CadeiaVoz(48000)
      c.definirPerfis([{ psd: new Float32Array(257).fill(1e-9), passo: 31.25, entradaDb: 3 }])
      c.ajustar({ ...neutro(), ...ESTILOS_AUDIO.podcast.r })
      c.assentar()
      const a = new Float32Array(x.length)
      for (let i = 0; i < x.length; i += tam) c.processar(x.subarray(i, i + tam), x.subarray(i, i + tam), a.subarray(i, i + tam), new Float32Array(Math.min(tam, x.length - i)))
      return a
    }
    expect(roda(128)).toEqual(roda(48000))
  })
  it('o limitador não deixa nada passar do teto', () => {
    const r = sorteio(11)
    const lim = new Limitador(48000)
    let max = 0
    for (let i = 0; i < 96000; i++) {
      lim.passar(r() * (i % 9000 < 300 ? 8 : 0.5), r() * 2)
      max = Math.max(max, Math.abs(lim.saiL), Math.abs(lim.saiR))
    }
    expect(max).toBeLessThanOrEqual(Math.pow(10, -1.5 / 20) + 1e-4)
    expect(max).toBeGreaterThan(0.7)
  })
  it('tira o ruído das pausas e preserva a voz', () => {
    const sr = 16000
    const x = voz(sr, 10, 0.08, 0.02, PAL)
    const an = analisar([{ x, sr, falas: PAL.map((p, i) => ({ uid: i, ...p })), palavras: PAL }])
    const c = new CadeiaVoz(sr)
    c.definirPerfis([{ ...an.partes[0], entradaDb: 0 }])
    c.ajustar({ ...neutro(), ruido: 70 })
    c.assentar()
    const y = new Float32Array(x.length)
    c.processar(x, x, y, new Float32Array(x.length))
    const at = c.atraso
    const pausa = (v: Float32Array, d: number) => rms(v, Math.round(5.75 * sr) + d, Math.round(5.95 * sr) + d)
    const fala = (v: Float32Array, d: number) => rms(v, Math.round(5.2 * sr) + d, Math.round(5.5 * sr) + d)
    expect(db(pausa(y, at) / pausa(x, 0))).toBeLessThan(-15)
    expect(Math.abs(db(fala(y, at) / fala(x, 0)))).toBeLessThan(1.5)
  })
})

describe('análise', () => {
  it('acha o volume da voz, o do fundo e a diferença entre as falas', () => {
    const sr = 16000
    const x = voz(sr, 10, 0.08, 0.004, PAL)
    // metade das falas 8 dB mais baixa
    for (let i = 0; i < x.length; i++) if (Math.floor(i / sr) % 2) x[i] *= 0.4
    const an = analisar([{ x, sr, falas: PAL.map((p, i) => ({ uid: i, ...p })), palavras: PAL }])
    expect(an.falas[2] - an.falas[3]).toBeCloseTo(8, 0)
    expect(an.variacao).toBeGreaterThan(3)
    expect(an.limpeza).toBeGreaterThan(15)
    expect(an.partes[0].entradaDb).toBeCloseTo(-23 - an.partes[0].voz, 5)
  })
})

const fala = (uid: number, s: number, e: number, mais: object = {}): ItemRoteiro => ({ type: 'row', uid, start: s, end: e, cut: false, t: 'x', words: [{ t: 'x', s, e, cut: false }], ...mais })

describe('ganhos de cada fala', () => {
  const an = { partes: [{ voz: -20 }], falas: { 1: -26, 2: -18, 3: -20 } } as unknown as Parameters<typeof montarAgenda>[2]
  const items = [fala(1, 1, 2), fala(2, 3, 4), fala(3, 5, 6, { vol: 4 })]
  it('nivela as falas, soma o volume escolhido e abaixa o espaço entre elas', () => {
    const ag = montarAgenda(items, [{ off: 0, dur: 8 }], an, { respiros: 50, falas: 100 })
    const em = (t: number) => ag[ganhoEm(ag, t)]
    expect(em(1.5)).toMatchObject({ pre: 6, vol: 0 })
    expect(em(2.5)).toMatchObject({ pre: 6, vol: -14 })
    expect(em(3.5)).toMatchObject({ pre: -2, vol: 0 })
    expect(em(5.5)).toMatchObject({ pre: 0, vol: 4 })
  })
  it('sem respiros, o volume não mexe entre as palavras; fala muda fica muda', () => {
    const ag = montarAgenda([items[0], fala(2, 3, 4, { vol: MUDO })], [{ off: 0, dur: 8 }], an, { respiros: 0, falas: 0 })
    expect(ag.map((g) => g.vol)).toEqual([0, MUDO])
  })
  it('a busca em ordem e a busca do zero dão o mesmo trecho', () => {
    const ag = Array.from({ length: 50 }, (_, i) => ({ s: i * 0.7, parte: 0, pre: 0, vol: i, k: 0 }))
    let d = 0
    for (let t = 0; t < 40; t += 0.13) {
      d = ganhoEm(ag, t, d)
      expect(d).toBe(ganhoEm(ag, t))
    }
    expect(ganhoEm(ag, 1, 49)).toBe(1)
  })
})

describe('volume final', () => {
  const sr = 16000
  const x = voz(sr, 10, 0.04, 0.002, PAL)
  const falas = PAL.map((p, i) => ({ uid: i, ...p }))
  const an = analisar([{ x, sr, falas, palavras: PAL }])
  const items = falas.map((f) => fala(f.uid, f.s, f.e))
  const pedido = (alvo: number | null) => {
    const a = { ...ajustesPadrao(), ...ESTILOS_AUDIO.podcast.r }
    return { partes: [x], sr, perfis: an.partes, ajustes: a, agenda: montarAgenda(items, [{ off: 0, dur: 10 }], an, a), trechos: [{ s: 0, e: 4, parte: 0, off: 0 }, { s: 6, e: 9, parte: 0, off: 0 }], alvo }
  }
  it('chega ao alvo escolhido, e sem alvo fica no volume da gravação', () => {
    for (const alvo of [-14, -16, -23]) expect(calcularVolume(pedido(alvo)).depoisLufs).toBeCloseTo(alvo, 0)
    const r = calcularVolume(pedido(null))
    expect(r.depoisLufs).toBeCloseTo(r.antesLufs, 0)
    expect(r.antes.length).toBe(700)
    expect(r.depois.length).toBe(700)
  })
  it('a 48 kHz, com o ganho calculado a 16 kHz, o volume é o mesmo', () => {
    const p = pedido(-16)
    const r = calcularVolume(p)
    const g = voz(48000, 10, 0.04, 0.002, PAL)
    const t = new Tratador(48000, an.partes, { ...p.ajustes, saidaDb: r.saidaDb }, p.agenda)
    const y = new Float32Array(g.length)
    t.processar(g, g, y, new Float32Array(g.length), (i) => i / 48000)
    expect(Math.abs(lufs(energiaK(y, 48000)) + 16)).toBeLessThan(1)
  })
})

describe('trechos com tratamento próprio', () => {
  const an = { partes: [{ voz: -20 }], falas: { 1: -20, 2: -20 } } as unknown as Parameters<typeof montarAgenda>[2]
  const items = [fala(1, 1, 3), fala(2, 4, 6)]
  const trecho = { id: 1, t: [[2, 4.5]] as [number, number][], vol: -6, ruido: 90, eq: [3, 0, 0, 0] as [number, number, number, number] }
  it('o volume e o trecho valem só dentro dele, e voltam depois', () => {
    const ag = montarAgenda(items, [{ off: 0, dur: 8 }], an, { respiros: 0, falas: 0, trechos: [trecho] })
    const em = (t: number) => ag[ganhoEm(ag, t)]
    expect(em(1.5)).toMatchObject({ vol: 0, k: 0 })
    expect(em(2.5)).toMatchObject({ vol: -6, k: 1 })
    expect(em(4.2)).toMatchObject({ vol: -6, k: 1 })
    expect(em(5)).toMatchObject({ vol: 0, k: 0 })
  })
  it('sem som no trecho: mudo; respiros do trecho valem só nele', () => {
    const ag = montarAgenda(items, [{ off: 0, dur: 8 }], an, { respiros: 0, falas: 0, trechos: [{ id: 2, t: [[3.2, 3.9]], vol: MUDO }, { id: 3, t: [[6, 7]], vol: 0, respiros: 100 }] })
    const em = (t: number) => ag[ganhoEm(ag, t)]
    expect(em(3.5).vol).toBe(MUDO)
    expect(em(4.5).vol).toBe(0)
    expect(em(6.5).vol).toBeLessThan(-20)
    expect(em(3.1).vol).toBe(0)
  })
  it('os ajustes do trecho usam as frequências do equalizador do vídeo', () => {
    const a = { ...ajustesPadrao(), trechos: [trecho] }
    a.eq = a.eq.map((p, i) => (i === 0 ? { f: 90, g: 1 } : p)) as typeof a.eq
    const [x] = ajustesDosTrechos(a)
    expect(x.ruido).toBe(90)
    expect(x.eco).toBeUndefined()
    expect(x.eq![0]).toEqual({ f: 90, g: 3 })
  })
  it('o tratador troca os ajustes no trecho e volta fora dele', () => {
    const sr = 16000
    const x = voz(sr, 4, 0.3, 0.02, [{ s: 0.2, e: 3.8 }])
    const ag = montarAgenda([fala(1, 0.2, 3.8)], [{ off: 0, dur: 4 }], an, { respiros: 0, falas: 0, trechos: [{ id: 1, t: [[1.5, 2.5]], vol: -12 }] })
    const t = new Tratador(sr, [{ psd: new Float32Array(4), passo: 2000, entradaDb: 0 }], neutro(), ag, ajustesDosTrechos({ ...ajustesPadrao(), trechos: [{ id: 1, t: [[1.5, 2.5]], vol: -12 }] }))
    const l = new Float32Array(x.length)
    t.processar(x, x, l, new Float32Array(x.length), (i) => i / sr)
    const at = t.cadeia.atraso
    const fora = rms(l, at + sr * 0.5, at + sr * 1.3)
    const dentro = rms(l, at + sr * 1.7, at + sr * 2.3)
    expect(db(fora) - db(dentro)).toBeCloseTo(12, 0)
  })
})

describe('voz da IA', () => {
  it('troca o som só onde vale, com passagem suave nas bordas', () => {
    const sr = 1000
    const l = new Float32Array(3000).fill(1)
    const r = new Float32Array(3000).fill(1)
    const v = { sr, pedacos: [{ s: 0.5, x: new Float32Array(2000).fill(0.25) }], faixas: [[1, 2]] as [number, number][] }
    aplicarIA(v, l, r, 0, 3000, (i) => i / sr, cursorIA())
    expect(l[700]).toBe(1)
    expect(l[1500]).toBeCloseTo(0.25, 6)
    expect(r[1500]).toBeCloseTo(0.25, 6)
    expect(l[2500]).toBe(1)
    // na borda: metade da passagem
    const meio = Math.round((1 + TRANSICAO / 2) * sr)
    expect(l[meio]).toBeGreaterThan(0.3)
    expect(l[meio]).toBeLessThan(0.95)
  })
  it('com o mesmo array nos dois lados, mistura uma vez só', () => {
    const sr = 1000
    const x = new Float32Array(3000).fill(1)
    aplicarIA({ sr, pedacos: [{ s: 0, x: new Float32Array(3000) }], faixas: [[0, 3]] }, x, x, 0, 3000, (i) => i / sr, cursorIA())
    const k = Math.round(1.006 * sr)
    expect(x[k]).toBe(0)
    // borda do pedaço e da faixa no mesmo ponto: as duas passagens se multiplicam
    expect(x[5]).toBeCloseTo(1 - (5 / (TRANSICAO * sr)) ** 2, 5)
  })
  it('junta e acha o que falta mandar', () => {
    expect(juntar([[3, 4], [1, 2], [1.5, 2.5]])).toEqual([[1, 2.5], [3, 4]])
    expect(faltando([[0, 10]], [[2, 3], [5, 6]])).toEqual([[0, 2], [3, 5], [6, 10]])
    expect(faltando([[2, 3]], [[0, 10]])).toEqual([])
  })
  it('acha o atraso da resposta da IA', () => {
    const sr = 48000
    const x = voz(sr, 4, 0.3, 0.01, [{ s: 0.3, e: 1.2 }, { s: 1.6, e: 2.1 }, { s: 2.5, e: 3.6 }])
    for (const d of [0, 1152, -300]) {
      const y = new Float32Array(x.length)
      for (let i = 0; i < y.length; i++) y[i] = 0.8 * (x[i - d] || 0)
      expect(Math.abs(alinhar(x, y, sr) - d)).toBeLessThanOrEqual(2)
    }
  })
})

describe('tratador com a voz da IA', () => {
  it('a voz da IA entra no lugar do som original só onde vale, com o atraso da cadeia', () => {
    const sr = 16000
    const x = voz(sr, 4, 0.3, 0.02, [{ s: 0.2, e: 3.8 }])
    const ag = montarAgenda([fala(1, 0.2, 3.8)], [{ off: 0, dur: 4 }], { partes: [{ voz: -20 }], falas: { 1: -20 } } as unknown as Parameters<typeof montarAgenda>[2], { respiros: 0, falas: 0 })
    const ia = { sr, pedacos: [{ s: 1, x: new Float32Array(sr * 2) }], faixas: [[1.5, 2.5]] as [number, number][] }
    const t = new Tratador(sr, [{ psd: new Float32Array(4), passo: 2000, entradaDb: 0 }], neutro(), ag, [], ia)
    const ent = x.slice()
    const l = new Float32Array(x.length)
    t.processar(ent, ent, l, new Float32Array(x.length), (i) => i / sr)
    const at = t.cadeia.atraso
    expect(db(rms(l, at + sr * 1.6, at + sr * 2.4))).toBeLessThan(-80)
    expect(db(rms(l, at + sr * 0.6, at + sr * 1.4))).toBeGreaterThan(-25)
    expect(db(rms(l, at + sr * 2.6, at + sr * 3.4))).toBeGreaterThan(-25)
  })
})
