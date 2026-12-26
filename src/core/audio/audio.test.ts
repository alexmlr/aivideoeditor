import { describe, expect, it } from 'vitest'
import type { ItemRoteiro } from '../tipos'
import {
  ajustesDaAnalise, ajustesDosTrechos, calcularVolume, diagnosticar, falasNoEditado, fecharVolume, ganhoEm, medidasTratadas, montarAgenda, MUDO, notaDaVoz, soMedidas,
  Tratador, tratarVideo, type Medidas,
} from './agenda'
import { ajustesPadrao, comEstilo, CONTROLES_AUDIO, ESTILOS_AUDIO, filtro, filtroEq, respostaDb } from './ajustes'
import { CadeiaVoz, Limitador, type AjustesCadeia, type PerfilParte } from './cadeia'
import { FFT } from './fft'
import { alinhar, aplicarIA, cursorIA, emendarVoz, faltando, juntar, menor, mesmaAltura, ondeEstaMenor, pedidosVoz, somDoPedido, TRANSICAO, type PedacoIA, type Remendo } from './ia'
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
  it('dá o mesmo que a conta direta, em todos os tamanhos que o app usa', () => {
    for (const n of [512, 1024, 4096]) {
      const r = sorteio(n)
      const a = Float32Array.from({ length: n }, r)
      const b = Float32Array.from({ length: n }, r)
      const x = a.slice()
      const y = b.slice()
      new FFT(n).direta(x, y)
      for (const k of [0, 1, 7, n / 4, n / 2 - 1, n / 2, n - 3]) {
        let re = 0
        let im = 0
        for (let i = 0; i < n; i++) {
          const w = (-2 * Math.PI * ((i * k) % n)) / n
          re += a[i] * Math.cos(w) - b[i] * Math.sin(w)
          im += a[i] * Math.sin(w) + b[i] * Math.cos(w)
        }
        expect(x[k]).toBeCloseTo(re, 2)
        expect(y[k]).toBeCloseTo(im, 2)
      }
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

/** Passa o som pela cadeia (sem o volume final) e tira o atraso dela. */
function passa(x: Float32Array, sr: number, a: Partial<AjustesCadeia>, perfil?: Partial<PerfilParte>, y = x) {
  const c = new CadeiaVoz(sr)
  c.definirPerfis([{ psd: new Float32Array(257), passo: 31.25, entradaDb: 0, ...perfil }])
  c.ajustar({ ...neutro(), ...a })
  c.semFinal = true
  c.assentar()
  const n = x.length + c.atrasoGanho
  const [l, r] = [x, y].map((v) => {
    const o = new Float32Array(n)
    o.set(v)
    return o
  })
  const sl = new Float32Array(n)
  const sd = new Float32Array(n)
  c.processar(l, x === y ? l : r, sl, sd)
  return { l: sl.subarray(c.atrasoGanho), r: sd.subarray(c.atrasoGanho) }
}
/** Volume (dB) de um tom dentro do som. */
function tom(x: Float32Array, sr: number, f: number) {
  let re = 0
  let im = 0
  for (let i = 0; i < x.length; i++) {
    re += x[i] * Math.cos((2 * Math.PI * f * i) / sr)
    im += x[i] * Math.sin((2 * Math.PI * f * i) / sr)
  }
  return db((Math.SQRT2 * Math.hypot(re, im)) / x.length)
}
const daVoz = (x: Float32Array, sr: number, pal = PAL) => analisar([{ x, sr, falas: pal.map((p, i) => ({ uid: i, ...p })), palavras: pal }])

describe('consertos', () => {
  const sr = 16000
  it('zumbido: acha os harmônicos da tomada e tira só eles', () => {
    // (só as pausas mais longas mostram o zumbido: é preciso ouvir um quarto de segundo sem voz)
    const pal = Array.from({ length: 6 }, (_, i) => ({ s: i * 1.7, e: i * 1.7 + 0.8 }))
    const limpa = voz(sr, 10, 0.06, 0.001, pal)
    expect(daVoz(limpa, sr, pal).zumbido).toBe(-99)
    const x = limpa.map((v, i) => v + [1, 2, 3, 5].reduce((s, h) => s + 0.006 * Math.sin((2 * Math.PI * 60 * h * i) / sr + h), 0))
    const an = daVoz(x, sr, pal)
    expect(an.zumbido).toBeGreaterThan(-40)
    expect(an.partes[0].zumb!.map((h) => h.f)).toEqual(expect.arrayContaining([60, 120, 180, 300]))
    const { l } = passa(x, sr, { zumbido: 100 }, an.partes[0])
    for (const f of [60, 120, 180, 300]) expect(tom(l, sr, f) - tom(x, sr, f)).toBeLessThan(-15)
    // a voz (140 Hz e harmônicos) fica
    expect(Math.abs(tom(l, sr, 980) - tom(x, sr, 980))).toBeLessThan(0.5)
  })
  it('som estourado: a ponta da onda volta a subir, perto do que era', () => {
    const s48 = 48000
    const inteira = Float32Array.from({ length: s48 }, (_, i) => 1.35 * Math.sin((2 * Math.PI * 220 * i) / s48) * (0.7 + 0.3 * Math.sin((2 * Math.PI * 3 * i) / s48)))
    const x = inteira.map((v) => Math.max(-1, Math.min(1, v)))
    const erro = (y: Float32Array) => {
      let e = 0
      for (let i = 0; i < y.length - 200; i++) e += (y[i] - inteira[i]) ** 2
      return db(Math.sqrt(e / y.length))
    }
    const sem = passa(x, s48, {}).l
    const com = passa(x, s48, { estouro: 100 }).l
    expect(erro(com)).toBeLessThan(erro(sem) - 8)
    expect(com.reduce((m, v) => Math.max(m, v), 0)).toBeGreaterThan(1.25)
    // um som que não estourou sai igual
    const baixo = inteira.map((v) => v * 0.5)
    expect(rms(passa(baixo, s48, { estouro: 100 }).l.map((v, i) => v - baixo[i]))).toBeLessThan(1e-6)
  })
  it('sopro do "P": baixa os graves só no sopro', () => {
    const x = voz(sr, 10, 0.05, 0.001, PAL)
    const y = x.slice()
    const onde = PAL.filter((_, i) => i % 2).map((p) => Math.round((p.s + 0.1) * sr))
    for (const a of onde) for (let k = 0; k < 900; k++) y[a + k] += 0.5 * Math.sin((Math.PI * k) / 900) * Math.sin((2 * Math.PI * 55 * k) / sr)
    const an = daVoz(y, sr)
    expect(daVoz(x, sr).pops).toBe(0)
    expect(an.pops).toBeGreaterThan(5)
    const { l } = passa(y, sr, { pop: 100 })
    const sem = passa(y, sr, {}).l
    const em = (v: Float32Array, a: number) => rms(v, a + 200, a + 800)
    for (const a of onde) expect(db(em(l, a) / em(sem, a))).toBeLessThan(-6)
    // fora do sopro, a voz é a mesma
    const fora = Math.round(4.3 * sr)
    expect(Math.abs(db(rms(l, fora, fora + 3000) / rms(sem, fora, fora + 3000)))).toBeLessThan(0.5)
  })
  it('voz abafada: os agudos voltam', () => {
    const r = sorteio(21)
    // (uma voz de verdade tem chiado de fala: tons mais ruído, só nas palavras)
    const clara = Float32Array.from({ length: sr * 10 }, (_, i) => {
      const t = i / sr
      if (!PAL.some((p) => t >= p.s && t < p.e)) return r() * 1e-4
      let v = 0
      for (let h = 1; h <= 25; h++) v += Math.sin(2 * Math.PI * 140 * h * t + h) / h
      return v * 0.05 + r() * 0.02
    })
    const c = filtro('passa-baixas', 2200, 0, sr)
    let [x1, x2, y1, y2] = [0, 0, 0, 0]
    const abafada = clara.map((v) => {
      const y = c.b0 * v + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2
      ;[x2, x1, y2, y1] = [x1, v, y1, y]
      return y
    })
    const antes = daVoz(abafada, sr)
    expect(antes.brilho).toBeLessThan(daVoz(clara, sr).brilho - 5)
    expect(daVoz(passa(abafada, sr, { abafa: 100 }).l, sr).brilho).toBeGreaterThan(antes.brilho + 4)
  })
  it('som igual nos dois lados: filtrar um lado só dá o mesmo que filtrar os dois', () => {
    const x = voz(sr, 4, 0.2, 0.01, PAL)
    const tudo = { ruido: 40, eco: 20, ronco: 50, zumbido: 50, estouro: 100, sibilo: 40, pop: 60, abafa: 50, nivel: 60, eq: ESTILOS_AUDIO.radio.r.eq }
    const p = daVoz(voz(sr, 10, 0.2, 0.01, PAL), sr).partes[0]
    const mono = passa(x, sr, tudo, p)
    const est = passa(x, sr, tudo, p, x.slice())
    for (let i = 0; i < x.length; i += 53) {
      expect(mono.l[i]).toBeCloseTo(est.l[i], 5)
      expect(mono.r[i]).toBeCloseTo(est.r[i], 5)
    }
    // "voz nos dois lados": a média, igual nos dois
    const so = passa(x, sr, { centro: true }, undefined, new Float32Array(x.length))
    for (let i = 0; i < x.length; i += 97) {
      expect(so.l[i]).toBeCloseTo(x[i] / 2, 5)
      expect(so.r[i]).toBeCloseTo(x[i] / 2, 5)
    }
  })
  it('os estilos usam só os consertos que a gravação pede', () => {
    const a = { ...ajustesPadrao(), zumbido: 70, estouro: 100 }
    expect(comEstilo(a, 'podcast')).toMatchObject({ zumbido: 0, estouro: 0, pop: 0, abafa: 0, ligado: true, estilo: 'podcast', nivel: 60 })
    expect(comEstilo(a, 'podcast', { zumbido: 55 })).toMatchObject({ zumbido: 55, estouro: 0 })
    expect(Object.keys(ajustesPadrao())).toEqual(expect.arrayContaining([...CONTROLES_AUDIO]))
  })
})

describe('nota da voz', () => {
  const boa: Medidas = { limpeza: 50, variacao: 0.6, ronco: -38, sibilo: -12, eco: 0.3, estouros: 0, zumbido: -99, brilho: -16, pops: 0 }
  it('som bom no volume certo dá 100; cada defeito tira pontos', () => {
    expect(notaDaVoz(boa, -14)).toBe(100)
    expect(notaDaVoz(boa, -16, -16)).toBe(100)
    const piora: Partial<Medidas>[] = [{ limpeza: 20 }, { variacao: 4 }, { ronco: -10 }, { sibilo: -2 }, { eco: 0.8 }, { estouros: 8 }, { zumbido: -30 }, { brilho: -30 }, { pops: 6 }]
    for (const p of piora) {
      expect(notaDaVoz({ ...boa, ...p }, -14)).toBeLessThan(98)
      expect(diagnosticar({ ...boa, ...p }, -14).filter((d) => d.grau)).toHaveLength(1)
    }
    expect(notaDaVoz(boa, -30)).toBeLessThan(85)
    expect(notaDaVoz({ limpeza: 0, variacao: 9, ronco: 0, sibilo: 5, eco: 2, estouros: 90, zumbido: 0, brilho: -50, pops: 40 }, -60)).toBe(5)
    expect(diagnosticar(boa, -14).every((d) => d.grau === 0)).toBe(true)
  })
  it('o depois não inventa zumbido nem "P", e o estouro só some com o controle dele', () => {
    const m = medidasTratadas({ ...boa, estouros: 10 }, { ...boa, zumbido: -40, pops: 3, estouros: 0 }, 40)
    expect(m).toMatchObject({ zumbido: -99, pops: 0, estouros: 6 })
  })
  it('o 1 clique melhora a nota de uma gravação com ruído e volume baixo', () => {
    const sr = 16000
    const x = voz(sr, 10, 0.012, 0.0012, PAL)
    const falas = PAL.map((p, i) => ({ uid: i, ...p }))
    const an = analisar([{ x, sr, falas, palavras: PAL }])
    const a = { ...ajustesPadrao(), ...ajustesDaAnalise(an) }
    const items = falas.map((f) => fala(f.uid, f.s, f.e))
    const v = tratarVideo({ partes: [x], sr, perfis: an.partes, ajustes: a, agenda: montarAgenda(items, [{ off: 0, dur: 10 }], an, a), trechos: [{ s: 0, e: 10, parte: 0, off: 0 }], alvo: a.alvo })
    const r = fecharVolume(v, a.alvo)
    const antes = soMedidas(an)
    const depois = medidasTratadas(antes, soMedidas(analisar([{ x: r.sai, sr, falas, palavras: PAL }])), a.estouro)
    expect(depois.limpeza).toBeGreaterThan(antes.limpeza + 8)
    expect(notaDaVoz(depois, r.depoisLufs)).toBeGreaterThan(notaDaVoz(antes, r.antesLufs) + 15)
  })
  it('as falas vão para o tempo do vídeo editado, sem o que foi cortado', () => {
    const items = [
      fala(1, 1, 3, { words: [{ t: 'a', s: 1, e: 1.5, cut: false }, { t: 'b', s: 1.6, e: 2, cut: true }, { t: 'c', s: 2.5, e: 3, cut: false }] }),
      fala(2, 5, 6, { cut: true }),
      fala(3, 8, 9),
    ]
    const ranges = [{ s: 0.9, e: 1.55, acc: 0 }, { s: 2.4, e: 3.1, acc: 0.65 }, { s: 7.9, e: 9.1, acc: 1.35 }]
    const d = falasNoEditado(items, ranges)
    expect(d.falas.map((f) => f.uid)).toEqual([1, 3])
    const t = (v: number) => expect.closeTo(v, 6)
    expect(d.palavras).toEqual([{ s: t(0.1), e: t(0.6) }, { s: t(0.75), e: t(1.25) }, { s: t(1.45), e: t(2.45) }])
    expect(d.falas[0]).toEqual({ uid: 1, s: t(0.1), e: t(1.25) })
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
  it('trocar só o volume final não precisa tratar de novo', () => {
    const p = pedido(-14)
    const v = tratarVideo(p)
    for (const alvo of [-14, -23]) {
      const { sai, ...r } = fecharVolume(v, alvo)
      expect(r).toEqual(calcularVolume({ ...p, alvo }))
      expect(lufs(energiaK(sai, sr))).toBeCloseTo(alvo, 0)
    }
    // com o limitador mais baixo, nenhum pico passa dele
    expect(fecharVolume(v, -14, -10).sai.reduce((m, x) => Math.max(m, Math.abs(x)), 0)).toBeLessThanOrEqual(Math.pow(10, -10 / 20) + 1e-4)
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
  it('com a intensidade pela metade, entra metade da voz da IA e metade do original', () => {
    const l = new Float32Array(1000).fill(1)
    aplicarIA({ sr: 1000, pedacos: [{ s: 0, x: new Float32Array(1000).fill(0.2) }], faixas: [[0, 1]], forca: 0.5 }, l, l, 0, 1000, (i) => i / 1000, cursorIA())
    expect(l[500]).toBeCloseTo(0.6, 6)
  })
  it('misturada com o original, a voz não fica abafada: acima dos graves as duas não andam juntas', () => {
    const sr = 48000
    const n = sr / 2
    const tons = (fase: number) => Float32Array.from({ length: n }, (_, i) => 0.2 * Math.sin((2 * Math.PI * 200 * i) / sr) + 0.2 * Math.sin((2 * Math.PI * 3000 * i) / sr + fase))
    /** O volume de um tom no meio do som (dB, comparado com 0,2). */
    const tom = (x: Float32Array, f: number) => {
      let s = 0
      let c = 0
      const [a, b] = [sr / 10, (sr * 4) / 10]
      for (let i = a; i < b; i++) {
        s += x[i] * Math.sin((2 * Math.PI * f * i) / sr)
        c += x[i] * Math.cos((2 * Math.PI * f * i) / sr)
      }
      return db((2 * Math.hypot(s, c)) / (b - a) / 0.2)
    }
    const orig = tons(0)
    for (const forca of [0.25, 0.5, 0.8]) {
      for (const fase of [Math.PI / 2, -Math.PI / 2]) {
        const v = { sr, pedacos: [{ s: 0, x: tons(fase) }], faixas: [[0, 1]] as [number, number][], forca }
        const l = orig.slice()
        const r = orig.slice()
        aplicarIA(v, l, r, 0, n, (i) => i / sr, cursorIA())
        expect(Math.abs(tom(l, 200))).toBeLessThan(0.3)
        expect(Math.abs(tom(l, 3000))).toBeLessThan(0.7)
        expect(r).toEqual(l)
        // em blocos, como na prévia, e com um canal só: o mesmo som
        const c = cursorIA()
        const x = orig.slice()
        for (let i = 0; i < n; i += 128) aplicarIA(v, x, x, i, Math.min(n, i + 128), (k) => k / sr, c)
        expect(x).toEqual(l)
      }
    }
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
  it('na prévia, acha o ponto da gravação pela cópia menor dela', () => {
    const sr = 48000
    // (a altura da voz muda o tempo todo, como na fala)
    const r = sorteio(3)
    let f = 0
    const x = Float32Array.from({ length: sr * 3 }, (_, i) => {
      f += (2 * Math.PI * (130 + 40 * Math.sin(i / 9000) + 15 * Math.sin(i / 2300))) / sr
      let v = 0
      for (let h = 1; h <= 14; h++) v += Math.sin(f * h + h) / h
      return 0.1 * v * (0.6 + 0.4 * Math.sin(i / 3100)) + 0.002 * r()
    })
    const ref = menor(x)
    expect(ref.length).toBe((sr * 3) / 8 - 1)
    for (const certo of [20000, 47003, 81006, 100001.5]) {
      for (const erro of [0, 37, -1410, 2900, -6000]) {
        const trecho = Float32Array.from({ length: 5760 }, (_, i) => (x[Math.floor(certo) + i] + x[Math.ceil(certo) + i]) / 2 + 0.003 * r())
        const e = ondeEstaMenor(ref, trecho, certo + erro, 0.13 * sr)!
        expect(e.igual).toBeGreaterThan(0.95)
        expect(Math.abs(e.d + erro)).toBeLessThan(1)
      }
    }
    // fora dali não parece com nada, e no silêncio não dá para saber
    expect(ondeEstaMenor(ref, x.slice(100000, 105760), 20000, 0.13 * sr)!.igual).toBeLessThan(0.8)
    expect(ondeEstaMenor(ref, new Float32Array(5760), 20000, 0.13 * sr)).toBeNull()
  })
  it('põe a voz da IA na altura da gravação, sem contar o ruído dela', () => {
    const sr = 48000
    const falas = [{ s: 0.3, e: 1.2 }, { s: 1.6, e: 2.1 }, { s: 2.5, e: 3.6 }]
    const so = voz(sr, 4, 0.3, 0, falas)
    for (const ruido of [0, 0.01, 0.06]) {
      const orig = voz(sr, 4, 0.3, ruido, falas)
      const g = mesmaAltura(orig, so.map((v) => v * 0.7), sr)
      expect(Math.abs(20 * Math.log10(g * 0.7))).toBeLessThan(0.4)
    }
    // só silêncio: nada a comparar
    expect(mesmaAltura(new Float32Array(sr), new Float32Array(sr), sr)).toBe(1)
  })
})

describe('os pedidos da voz separada', () => {
  const inteira = (n: number): [number, number][] => Array.from({ length: n }, () => [0, 200])
  const dentro = (ps: ReturnType<typeof pedidosVoz>) => ps.map((p) => p.partes.map((q) => [q.iv, q.a, q.b, q.o]))

  it('os trechos curtos vão juntos num pedido só', () => {
    const ps = pedidosVoz([[0, 2], [5, 6.5], [20, 23]], inteira(3), 60, 0.5)
    expect(dentro(ps)).toEqual([[[0, 0, 2, 0], [1, 5, 6.5, 2], [2, 20, 23, 3.5]]])
    expect(ps[0].dur).toBeCloseTo(6.6, 9)
    expect(pedidosVoz([], [], 60, 0.5)).toEqual([])
  })
  it('o comprido é dividido em pedaços que se cruzam, e o resto curto vai com o pedido de antes', () => {
    const ps = pedidosVoz([[0, 150]], inteira(1), 60, 0.5)
    expect(dentro(ps)).toEqual([[[0, 0, 50.5, 0]], [[0, 49.5, 100.5, 0]], [[0, 99.5, 150, 0]]])
    expect(dentro(pedidosVoz([[0, 59], [70, 73]], inteira(2), 60, 0.5))).toEqual([[[0, 0, 59, 0], [1, 70, 73, 59]]])
  })
  it('nenhum pedido fica abaixo do mínimo da ElevenLabs (4,6 s)', () => {
    // sozinho e curto: cresce dentro da gravação
    expect(dentro(pedidosVoz([[10, 12]], [[0, 60]], 60, 0.5))).toEqual([[[0, 8.5, 13.5, 0]]])
    expect(dentro(pedidosVoz([[0, 2]], [[0, 60]], 60, 0.5))).toEqual([[[0, 0, 5, 0]]])
    expect(dentro(pedidosVoz([[59, 60]], [[0, 60]], 60, 0.5))).toEqual([[[0, 55, 60, 0]]])
    // a gravação toda é menor que isso: o resto é silêncio
    const [p] = pedidosVoz([[0.2, 2]], [[0, 2.5]], 60, 0.5)
    expect(p.partes[0]).toMatchObject({ a: 0, b: 2.5 })
    expect(p.dur).toBe(5)
    let semente = 7
    const acaso = () => (semente = (Math.imul(semente, 1103515245) + 12345) >>> 0) / 2 ** 32
    for (let n = 0; n < 300; n++) {
      const quer: [number, number][] = []
      let t = acaso() * 3
      while (t < 180 && quer.length < 1 + n % 30) {
        const d = 0.1 + acaso() ** 3 * 90
        quer.push([t, Math.min(200, t + d)])
        t += d + 0.4 + acaso() * 5
      }
      const ps = pedidosVoz(quer, inteira(quer.length), 60, 0.5)
      for (const p of ps) {
        expect(p.dur).toBeGreaterThanOrEqual(5)
        expect(p.dur).toBeLessThan(67)
        // os pedaços ficam em fila, sem um por cima do outro
        p.partes.reduce((o, q) => (expect(q.o).toBeCloseTo(o, 9), q.o + q.b - q.a), 0)
      }
    }
  })
  it('se a IA devolvesse o mesmo som, cada trecho voltaria igual ao original', () => {
    const sr = 8000
    const dur = 40
    const x = Float32Array.from({ length: sr * dur }, (_, i) => 0.4 * Math.sin(i * 0.05) + 0.2 * Math.sin(i * 0.0071))
    const quer: [number, number][] = [[0, 0.7], [1.3, 2.1], [3, 27.25], [30, 31.5], [39.2, 40]]
    const volta = quer.map((): PedacoIA[] => [])
    for (const p of pedidosVoz(quer, quer.map(() => [0, dur]), 10, 0.5)) {
      const sons = p.partes.map((q) => x.slice(Math.round(q.a * sr), Math.round(q.b * sr)))
      const y = somDoPedido(p, sons, sr)
      expect(y.length).toBe(Math.round(p.dur * sr))
      p.partes.forEach((q, k) => volta[q.iv].push({ s: q.a, x: y.subarray(Math.round(q.o * sr), Math.round(q.o * sr) + sons[k].length) }))
    }
    quer.forEach(([a, b], iv) => {
      const v = emendarVoz([a, b], volta[iv], sr)
      expect(v.length).toBe(Math.round((b - a) * sr))
      // (nas pontas, onde ainda toca o original, ele entra e sai suave)
      const borda = Math.ceil(TRANSICAO * sr)
      let pior = 0
      for (let i = borda; i < v.length - borda; i++) pior = Math.max(pior, Math.abs(v[i] - x[Math.round(a * sr) + i]))
      expect(pior).toBeLessThan(0.02)
    })
  })
})

describe('a emenda de duas respostas da IA', () => {
  const sr = 1000
  /** A fala (`v`), com uma pausa de 2,30 a 2,36 s. */
  const fala = (de: number, ate: number, v: number) => Float32Array.from({ length: (ate - de) * sr }, (_, i) => (de * sr + i >= 2300 && de * sr + i < 2360 ? v / 1000 : v))
  it('é rápida e na pausa: nunca as duas ao mesmo tempo', () => {
    // (uma é o contrário da outra: somadas, elas se apagariam)
    const y = emendarVoz([0, 5], [{ s: 2, x: fala(2, 5, -0.5) }, { s: 0, x: fala(0, 3, 0.5) }], sr)
    expect(y.length).toBe(5000)
    expect(y.slice(0, 2300).every((v) => v === 0.5)).toBe(true)
    expect(y.slice(2360).every((v) => v === -0.5)).toBe(true)
  })
  it('sem se cruzarem, cada pedaço entra inteiro', () => {
    const y = emendarVoz([1, 4], [{ s: 1, x: fala(1, 2, 0.5) }, { s: 3, x: fala(3, 4, -0.5) }], sr)
    expect([y[0], y[999], y[1000], y[1999], y[2000], y[2999]]).toEqual([0.5, 0.5, 0, 0, -0.5, -0.5])
  })
})

describe('palavras regravadas sem tratamento', () => {
  /** Uma palavra nova em [1, 1,1) s. */
  const nova = (sr: number): Remendo => ({ id: 'a', s: 1, x: new Float32Array(sr / 10).fill(0.25), fundo: new Float32Array(sr / 10), entra: 0.005, sai: 0.005, l: 1, r: 1 })

  it('com o tratamento desligado, o som sai como foi gravado, só com elas no lugar', () => {
    const sr = 48000
    const x = voz(sr, 2, 0.05, 0.002, [{ s: 0.2, e: 1.8 }])
    const ajustes = { ...neutro(), ruido: 90, sibilo: 80, nivel: 100, saidaDb: 12 }
    const t = new Tratador(sr, [], ajustes, [], [], { sr, pedacos: [], faixas: [], remendos: [nova(sr)] }, false)
    const at = t.cadeia.atraso
    const ent = new Float32Array(x.length + at)
    ent.set(x)
    const sl = new Float32Array(ent.length)
    const s2 = new Float32Array(ent.length)
    t.processar(ent.slice(), ent.slice(), sl, s2, (i) => i / sr)
    for (let i = 0; i < x.length; i += 7) {
      const seg = i / sr
      if (seg < 1 || seg >= 1.1) expect(sl[i + at]).toBeCloseTo(x[i], 5)
      else if (seg > 1.006 && seg < 1.094) expect(sl[i + at]).toBeCloseTo(0.25, 5)
      expect(s2[i + at]).toBe(sl[i + at])
    }
  })

  it('na conta do volume, o "antes" já tem elas, no tempo do vídeo editado', () => {
    const sr = 16000
    const quieto = voz(sr, 3, 0, 0.0005, [])
    const v = (remendos?: Remendo[]) =>
      tratarVideo({
        partes: [quieto], sr, perfis: [], ajustes: neutro(), agenda: [], iaRemendos: remendos,
        // o primeiro meio segundo foi cortado
        trechos: [{ s: 0.5, e: 3, parte: 0, off: 0 }], alvo: null,
      })
    expect(Math.max(...v().antes)).toBeLessThan(0.002)
    const { antes, x } = v([nova(sr)])
    expect(antes[Math.round(0.55 / 0.01)]).toBeCloseTo(0.25)
    expect(antes[Math.round(0.45 / 0.01)]).toBeLessThan(0.002)
    expect(antes[Math.round(0.65 / 0.01)]).toBeLessThan(0.002)
    expect(x[Math.round(0.55 * sr)]).toBeCloseTo(0.25)
    // e o som das partes continua como veio
    expect(Math.max(...quieto)).toBeLessThan(0.002)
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
