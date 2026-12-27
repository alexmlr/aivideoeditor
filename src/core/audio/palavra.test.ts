import { describe, expect, it } from 'vitest'
import { aplicarIA, cursorIA, ondeEsta, temIA, type Remendo } from './ia'
import { encaixar, esticar, palavrasDasLetras, tomDe, type PedidoEncaixe, type Tempo } from './palavra'

const SR = 48000
const rms = (x: Float32Array, a = 0, b = x.length) => {
  let s = 0
  for (let i = a; i < b; i++) s += x[i] * x[i]
  return Math.sqrt(s / Math.max(1, b - a))
}
const emDb = (v: number) => 20 * Math.log10(v + 1e-9)
let semente = 1
const acaso = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1

interface Voz {
  tom: number
  /** Volume (1 = o da gravação). */
  g: number
  /** Queda por harmônico: maior = voz mais abafada. */
  queda: number
  ruido: number
}
/** Uma "frase": cada palavra é um som com harmônicos e volume que sobe e desce; as pausas ficam só com o ruído. */
function frase(ws: (Tempo & { f: number })[], dur: number, v: Voz): Float32Array {
  semente = Math.round(v.tom * 7)
  const x = new Float32Array(Math.round(dur * SR))
  for (let i = 0; i < x.length; i++) x[i] = acaso() * v.ruido
  for (const w of ws) {
    const a = Math.round(w.s * SR)
    const n = Math.round((w.e - w.s) * SR)
    let fase = 0
    for (let i = 0; i < n; i++) {
      const u = i / n
      fase += (2 * Math.PI * v.tom * (1 + 0.03 * Math.sin(3 * u))) / SR
      const env = Math.min(1, u * 12, (1 - u) * 12) * v.g
      let s = 0
      for (let h = 1; h <= 24; h++) {
        const f = h * v.tom
        // um "formante" por palavra: é o que as diferencia
        const forma = 1 / (1 + ((f - w.f) / 350) ** 2) + 0.25
        s += Math.sin(h * fase) * forma * Math.exp(-f / v.queda)
      }
      x[a + i] += s * env * 0.09
    }
  }
  return x
}
/** Palavras em sequência: [duração, pausa depois, formante]. */
function emFila(ps: [number, number, number][], t0 = 0.5) {
  let t = t0
  return ps.map(([d, p, f]) => {
    const w = { s: t, e: t + d, f }
    t += d + p
    return w
  })
}
const GRAV: Voz = { tom: 120, g: 1, queda: 2600, ruido: 0.0006 }
const IA: Voz = { tom: 126, g: 0.35, queda: 5200, ruido: 0 }

/** Troca a palavra `k` da frase por uma de `dn` segundos e devolve o que saiu. */
function trocar(ps: [number, number, number][], k: number, dn: number, voz = IA, extra: Partial<PedidoEncaixe> = {}) {
  const o = emFila(ps)
  const dur = o[o.length - 1].e + 0.6
  const orig = frase(o, dur, GRAV)
  // a IA fala um pouco mais depressa
  const di = emFila(ps.map(([d, p, f], i) => (i === k ? [dn * 0.92, p * 0.92, 2100] : [d * 0.92, p * 0.92, f]) as [number, number, number]), 0.12)
  const fala = frase(di, di[di.length - 1].e + 0.2, voz)
  const p: PedidoEncaixe = { sr: SR, orig, palavras: o, de: k, ate: k, min: 0, max: o.length - 1, fala, ditas: di, novas: 1, ...extra }
  return { o, orig, r: encaixar(p) }
}
/** O som com a troca, como ele sai na exportação. */
function aplicar(orig: Float32Array, r: ReturnType<typeof encaixar>): Float32Array {
  const x = orig.slice()
  const m: Remendo = { id: 'a', s: r.ini / SR, x: r.voz, fundo: r.fundo, entra: r.entra / SR, sai: r.sai / SR, l: 1, r: 1 }
  const c = cursorIA()
  for (let i = 0; i < x.length; i += 128) aplicarIA({ sr: SR, pedacos: [], faixas: [], remendos: [m] }, x, x, i, Math.min(x.length, i + 128), (k) => k / SR, c)
  return x
}
/** O maior salto entre duas amostras seguidas (um estalo aparece aqui). */
const salto = (x: Float32Array, a: number, b: number) => {
  let m = 0
  for (let i = Math.max(1, a); i < b; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1]))
  return m
}
const PAUSAS: [number, number, number][] = [
  [0.3, 0.16, 500],
  [0.42, 0.18, 900],
  [0.38, 0.17, 700],
  [0.45, 0.2, 1200],
  [0.35, 0.15, 600],
]
/** Sem pausa entre as palavras do meio (só um instante mais baixo). */
const LIGADAS: [number, number, number][] = [
  [0.3, 0.16, 500],
  [0.34, 0.0, 900],
  [0.4, 0.0, 700],
  [0.36, 0.0, 1200],
  [0.35, 0.15, 600],
]

describe('palavras do texto falado', () => {
  it('separa pelo espaço e não conta a pontuação no tempo', () => {
    const c = [...'Oi, tudo “bem”?']
    const l = { c, s: c.map((_, i) => i / 10), e: c.map((_, i) => (i + 1) / 10) }
    const ws = palavrasDasLetras(l)
    expect(ws.map((w) => w.t)).toEqual(['Oi,', 'tudo', '“bem”?'])
    expect(ws[0]).toMatchObject({ s: 0, e: 0.2 })
    expect(ws[1]).toMatchObject({ s: 0.4, e: 0.8 })
    // as aspas do começo ficam de fora
    expect(ws[2].s).toBeCloseTo(1)
    expect(ws[2].e).toBeCloseTo(1.3)
  })
})

describe('esticar sem mudar o tom', () => {
  const x = Float32Array.from({ length: SR }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 140 * i) / SR) + 0.15 * Math.sin((2 * Math.PI * 420 * i) / SR))
  for (const r of [0.8, 0.93, 1.07, 1.25])
    it('×' + r, () => {
      const y = esticar(x, Math.round(SR * r), SR)
      expect(y.length).toBe(Math.round(SR * r))
      expect(tomDe(y, SR, 0.1, r - 0.1)).toBeCloseTo(140, -0.3)
      // sem buraco nem estouro no meio
      const M = 2400
      for (let a = M; a + M < y.length - M; a += M) expect(Math.abs(emDb(rms(y, a, a + M)) - emDb(rms(x)))).toBeLessThan(1.2)
      expect(salto(y, 1, y.length)).toBeLessThan(salto(x, 1, x.length) * 1.4)
      // as pontas ficam como eram
      for (let i = 0; i < 200; i++) expect(y[i]).toBeCloseTo(x[i], 4)
      for (let i = 1; i < 200; i++) expect(y[y.length - i]).toBeCloseTo(x[x.length - i], 4)
    })
})

// (o som é feito e medido amostra por amostra: num computador ocupado, passa dos 5 s de costume)
describe('encaixar a palavra nova', { timeout: 30_000 }, () => {
  it('só muda o som da troca, sem estalo nas emendas', () => {
    for (const ps of [PAUSAS, LIGADAS]) {
      const { orig, r } = trocar(ps, 2, 0.4)
      const y = aplicar(orig, r)
      const fim = r.ini + r.voz.length
      for (let i = 0; i < r.ini; i++) if (y[i] !== orig[i]) throw new Error('mudou antes: ' + i)
      for (let i = fim + 1; i < y.length; i++) if (y[i] !== orig[i]) throw new Error('mudou depois: ' + i)
      const normal = salto(orig, 0, orig.length)
      expect(salto(y, r.ini - 200, r.ini + r.entra + 200)).toBeLessThan(normal * 1.6)
      expect(salto(y, fim - r.sai - 200, fim + 200)).toBeLessThan(normal * 1.6)
    }
  })

  it('a palavra nova fica com o volume e o tom da gravação', () => {
    const { o, orig, r } = trocar(PAUSAS, 2, 0.4)
    const y = aplicar(orig, r)
    const w = r.palavras[0]
    const nova = emDb(rms(y, Math.round((w.s + 0.05) * SR), Math.round((w.e - 0.05) * SR)))
    const vizinha = emDb(rms(orig, Math.round((o[1].s + 0.05) * SR), Math.round((o[1].e - 0.05) * SR)))
    // (a voz da IA chegou 9 dB mais baixa)
    expect(Math.abs(nova - vizinha)).toBeLessThan(3)
    expect(r.conta.ganho).toBeGreaterThan(5)
    expect(r.conta.tom).toBeCloseTo(120 / 126, 1)
    expect(tomDe(y, SR, w.s, w.e)).toBeCloseTo(121, -0.8)
  })

  it('gravação comprimida e alta: a palavra nova não estoura nem fica mais baixa', () => {
    const o = emFila(PAUSAS)
    // a gravação no talo: os picos cortados perto do máximo
    const orig = frase(o, 2.8, { ...GRAV, g: 3 }).map((v) => 0.8 * Math.tanh(v / 0.8))
    const di = emFila(PAUSAS.map(([d, p, f], i) => (i === 2 ? [0.37, p, 2100] : [d, p, f]) as [number, number, number]), 0.12)
    const fala = frase(di, 2.4, IA)
    const r = encaixar({ sr: SR, orig, palavras: o, de: 2, ate: 2, min: 0, max: 4, fala, ditas: di, novas: 1 })
    const forca = (x: Float32Array, t: Tempo) => emDb(rms(x, Math.round((t.s + 0.05) * SR), Math.round((t.e - 0.05) * SR)))
    const pico = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    expect(pico(r.voz)).toBeLessThan(pico(orig) * 1.02)
    // (uma palavra pode ser mais forte que a outra: vale a diferença que elas têm na fala da IA)
    const nova = forca(aplicar(orig, r), r.palavras[0]) - forca(orig, o[1])
    const naIA = forca(fala, di[2]) - forca(fala, di[1])
    expect(Math.abs(nova - naIA)).toBeLessThan(3)
  })

  it('entre duas versões, a de tom mais parecido com o da gravação sai na frente', () => {
    // (a voz da IA mais aguda que o alcance do acerto de tom)
    const igual = trocar(PAUSAS, 2, 0.4).r
    const aguda = trocar(PAUSAS, 2, 0.4, { ...IA, tom: 165 }).r
    expect(aguda.custo).toBeGreaterThan(igual.custo + 0.3)
  })
  it('tira a palavra antiga inteira', () => {
    // a nova é bem mais curta: sobra pausa, só com o ruído da gravação
    const { o, orig, r } = trocar(PAUSAS, 3, 0.22)
    const y = aplicar(orig, r)
    const fimNova = r.palavras[0].e
    expect(fimNova).toBeLessThan(o[3].e - 0.1)
    const resto = emDb(rms(y, Math.round((fimNova + 0.04) * SR), Math.round((o[3].e + 0.1) * SR)))
    const pausa = emDb(rms(orig, Math.round((o[3].e + 0.06) * SR), Math.round((o[4].s - 0.04) * SR)))
    expect(Math.abs(resto - pausa)).toBeLessThan(3)
  })

  it('com pausa em volta, troca só a palavra e não estica à toa', () => {
    const { o, r } = trocar(PAUSAS, 2, 0.46)
    expect([r.de, r.ate]).toEqual([2, 2])
    expect(r.conta.pausas).toEqual([true, true])
    // (a IA fala 8% mais depressa: o ritmo é o da gravação)
    expect(r.conta.estica).toBeGreaterThan(1.0)
    expect(r.conta.estica).toBeLessThan(1.2)
    expect(r.palavras).toHaveLength(1)
    expect(r.palavras[0].s).toBeCloseTo(o[2].s, 1)
    // não passa por cima da palavra seguinte
    expect(r.palavras[0].e).toBeLessThan(o[3].s - 0.03)
  })

  it('com pausa em volta, o tempo da palavra é o do som dela, nem antes nem depois', () => {
    for (const [k, dn] of [[2, 0.25], [2, 0.46], [1, 0.3], [3, 0.6], [0, 0.5], [4, 0.3]]) {
      const { o, orig, r } = trocar(PAUSAS, k, dn)
      const y = aplicar(orig, r)
      const piso = emDb(rms(orig, 0, Math.round(0.4 * SR))) + 14
      // onde há som entre a vizinha de antes e a de depois
      const a = Math.round(((o[r.de - 1]?.e ?? 0.2) + 0.03) * SR)
      const b = Math.round(((o[r.ate + 1]?.s ?? o[o.length - 1].e + 0.5) - 0.03) * SR)
      const J = Math.round(0.005 * SR)
      let s = -1
      let e = -1
      for (let i = a; i + J <= b; i += J)
        if (emDb(rms(y, i, i + J)) > piso) {
          if (s < 0) s = i / SR
          e = (i + J) / SR
        }
      const ws = r.palavras
      expect(Math.abs(ws[0].s - s)).toBeLessThan(0.05)
      expect(Math.abs(ws[ws.length - 1].e - e)).toBeLessThan(0.05)
    }
  })

  it('o tempo das letras veio atrasado: a palavra vai até onde o som dela começa e termina', () => {
    const o = emFila(PAUSAS)
    const orig = frase(o, o[4].e + 0.6, GRAV)
    // duas palavras no lugar de uma, com uma pausa curta entre elas
    const di = emFila([...PAUSAS.slice(0, 2), [0.24, 0.07, 2100], [0.26, 0.17, 1500], ...PAUSAS.slice(3)] as [number, number, number][], 0.12)
    const fala = frase(di, di[5].e + 0.2, { ...IA, tom: 120, g: 1 })
    const certo = encaixar({ sr: SR, orig, palavras: o, de: 2, ate: 2, min: 0, max: 4, fala, ditas: di, novas: 2 })
    const ditas = di.map((w, i) => (i === 3 ? { s: w.s + 0.09, e: w.e } : i === 2 ? { s: w.s, e: w.e - 0.06 } : w))
    const torto = encaixar({ sr: SR, orig, palavras: o, de: 2, ate: 2, min: 0, max: 4, fala, ditas, novas: 2 })
    expect(torto.palavras).toHaveLength(certo.palavras.length)
    const [a, b] = [torto.palavras.length - 2, torto.palavras.length - 1]
    expect(Math.abs(torto.palavras[a].e - certo.palavras[a].e)).toBeLessThan(0.03)
    expect(Math.abs(torto.palavras[b].s - certo.palavras[b].s)).toBeLessThan(0.03)
    // e uma não passa por cima da outra
    expect(torto.palavras[b].s).toBeGreaterThanOrEqual(torto.palavras[a].e)
  })
  it('sem pausa, as palavras de antes e de depois continuam no mesmo lugar', () => {
    const { o, r } = trocar(LIGADAS, 2, 0.42)
    const ult = r.palavras[r.palavras.length - 1]
    expect(r.palavras).toHaveLength(r.ate - r.de + 1)
    if (r.ate < 4) expect(ult.e).toBeLessThan(o[r.ate + 1].s + 0.03)
    expect(r.palavras[0].s).toBeGreaterThan(o[r.de].s - 0.04)
    for (let i = 1; i < r.palavras.length; i++) expect(r.palavras[i].s).toBeGreaterThan(r.palavras[i - 1].s)
  })

  it('a palavra que não cabe leva as vizinhas junto, em vez de espremer', () => {
    const { r } = trocar(LIGADAS, 2, 0.75)
    expect(r.ate - r.de).toBeGreaterThan(0)
    expect(r.conta.estica).toBeGreaterThan(0.7)
  })

  it('não passa do limite pedido (um corte no meio)', () => {
    const { r } = trocar(LIGADAS, 2, 0.75, IA, { min: 2, max: 3 })
    expect(r.de).toBe(2)
    expect(r.ate).toBeLessThanOrEqual(3)
  })

  it('na primeira e na última palavra da frase', () => {
    for (const k of [0, 4]) {
      const { orig, r } = trocar(PAUSAS, k, 0.5)
      expect(r.de).toBeLessThanOrEqual(k)
      expect(r.ate).toBeGreaterThanOrEqual(k)
      expect(r.ini).toBeGreaterThan(0)
      expect(r.ini + r.voz.length).toBeLessThan(orig.length)
    }
  })

  it('o ruído de fundo continua embaixo da palavra nova', () => {
    const { orig, r } = trocar(PAUSAS, 2, 0.4)
    const pausa = emDb(rms(orig, 0, Math.round(0.4 * SR)))
    expect(Math.abs(emDb(rms(r.fundo)) - pausa)).toBeLessThan(1.5)
  })
})

describe('o ponto exato na prévia', () => {
  const ps = emFila(PAUSAS)
  const ref = frase(ps, 2.6, GRAV)
  const N = 2880
  it('acha onde o som que chega está, mesmo com o relógio do vídeo errado', () => {
    for (const a of [ps[1].s, ps[2].s + 0.1, ps[3].s + 0.05].map((t) => Math.round(t * SR)))
      for (const d of [-5000, -700, 0, 33, 1200, 6000]) {
        const x = ref.slice(a, a + N)
        expect(a + d + ondeEsta(ref, x, a + d, 0.13 * SR)!).toBe(a)
        // o som do vídeo passa por outra conversão: um pouco mais baixo e com ruído
        semente = 5
        expect(Math.abs(ondeEsta(ref, x.map((v) => v * 0.8 + acaso() * 0.002), a + d, 0.13 * SR)! + d)).toBeLessThanOrEqual(1)
      }
  })
  it('no silêncio, com outro som ou fora do alcance, não chuta', () => {
    const a = Math.round((ps[2].s + 0.1) * SR)
    expect(ondeEsta(ref, new Float32Array(N), a, 6240)).toBeNull()
    semente = 11
    expect(ondeEsta(ref, Float32Array.from({ length: N }, () => acaso() * 0.2), a, 6240)).toBeNull()
    expect(ondeEsta(ref, ref.slice(a, a + N), ref.length + 9000, 6240)).toBeNull()
  })
})

describe('a palavra regravada no caminho do som', () => {
  const m: Remendo = { id: 'x', s: 1, x: new Float32Array(4800).fill(0.5), fundo: new Float32Array(4800).fill(0.1), entra: 0.01, sai: 0.01, l: 1, r: 1 }
  const passar = (v: Parameters<typeof aplicarIA>[0], l: Float32Array, r: Float32Array, t0 = 0.9) => {
    const c = cursorIA()
    for (let i = 0; i < l.length; i += 128) aplicarIA(v, l, r, i, Math.min(l.length, i + 128), (k) => t0 + k / SR, c)
  }
  it('vale sem a voz separada, e só no lugar dela', () => {
    const v = { sr: SR, pedacos: [], faixas: [], remendos: [m] }
    expect(temIA(v)).toBe(true)
    expect(temIA({ sr: SR, pedacos: [], faixas: [] })).toBe(false)
    const l = new Float32Array(SR * 0.3).fill(-0.2)
    const r = l.slice()
    passar(v, l, r)
    expect(l[100]).toBeCloseTo(-0.2)
    expect(l[Math.round(0.15 * SR)]).toBeCloseTo(0.6)
    expect(r[Math.round(0.15 * SR)]).toBeCloseTo(0.6)
    expect(l[Math.round(0.25 * SR)]).toBeCloseTo(-0.2)
  })
  it('a voz gravada num lado só continua nele', () => {
    const l = new Float32Array(SR * 0.3).fill(-0.2)
    const r = new Float32Array(l.length)
    passar({ sr: SR, pedacos: [], faixas: [], remendos: [{ ...m, l: 2, r: 0 }] }, l, r)
    expect(l[Math.round(0.15 * SR)]).toBeCloseTo(1.2)
    expect(r[Math.round(0.15 * SR)]).toBeCloseTo(0)
  })
  it('com a voz separada pela IA, entra por cima dela e sem o ruído da gravação', () => {
    const l = new Float32Array(SR * 0.3).fill(-0.2)
    const ia = { s: 0, x: new Float32Array(SR * 2).fill(0.3) }
    passar({ sr: SR, pedacos: [ia], faixas: [[0, 2]], remendos: [m] }, l, l)
    expect(l[Math.round(0.05 * SR)]).toBeCloseTo(0.3)
    expect(l[Math.round(0.15 * SR)]).toBeCloseTo(0.5)
  })
  it('a mais nova vale por cima da outra', () => {
    const l = new Float32Array(SR * 0.3)
    passar({ sr: SR, pedacos: [], faixas: [], remendos: [m, { ...m, id: 'y', s: 1.02, x: new Float32Array(1920).fill(-0.5), fundo: new Float32Array(1920) }] }, l, l)
    expect(l[Math.round(0.115 * SR)]).toBeCloseTo(0.6)
    expect(l[Math.round(0.14 * SR)]).toBeCloseTo(-0.5)
    expect(l[Math.round(0.18 * SR)]).toBeCloseTo(0.6)
  })
})
