import { describe, expect, it } from 'vitest'
import type { Intervalo } from '../tipos'
import { energiaK, lufs } from './medir'
import { emLaco, ganhoDaTrilha, misturar, montarMistura, naVolta, ondeEntra, ondeFala, prender, prepararSom, SOBE, solta, temPausa, voltaDa, type Mistura, type PedidoMistura, type SomExtra } from './sons'

const SR = 16000
const tom = (f: number, dur: number, g = 0.3) => Float32Array.from({ length: Math.round(dur * SR) }, (_, i) => g * Math.sin((2 * Math.PI * f * i) / SR))
/** Chiado (sempre o mesmo): dois pedaços dele somados não se reforçam, como numa música. */
const chiado = (dur: number, g = 0.2) => {
  let s = 7
  return Float32Array.from({ length: Math.round(dur * SR) }, () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) / 0x80000000) * g)
}
const emDb = (v: number) => 20 * Math.log10(v)
const trechos = (...xs: [number, number][]): { ranges: Intervalo[]; edDur: number } => {
  let acc = 0
  const ranges = xs.map(([s, e]) => {
    const r = { s, e, he: false, acc }
    acc += e - s
    return r
  })
  return { ranges, edDur: acc }
}
const volume = (l: Float32Array, r: Float32Array, a = 0, b = l.length) => {
  const [x, y] = [energiaK(l.subarray(a, b), SR), energiaK(r.subarray(a, b), SR)]
  return lufs(x.map((v, i) => (v + y[i]) / 2))
}
const TRILHA: SomExtra = { id: 't', tipo: 'trilha', som: 'm', nome: 'Calma', vol: -18, sobe: true }

describe('prepararSom', () => {
  it('tira o silêncio das pontas e mede o volume do som, não o do silêncio', () => {
    const x = new Float32Array(3 * SR)
    x.set(tom(440, 1), SR)
    const s = prepararSom(x, x, SR, 'efeito')
    expect(s.l.length / SR).toBeGreaterThan(0.98)
    expect(s.l.length / SR).toBeLessThan(1.05)
    expect(s.pico).toBeCloseTo(0.3, 2)
    expect(s.lufs).toBeCloseTo(volume(tom(440, 1), tom(440, 1)), 0)
  })
  it('um estalo de 60 ms também tem volume', () => {
    const s = prepararSom(tom(900, 0.06), tom(900, 0.06), SR, 'efeito')
    expect(s.lufs).toBeGreaterThan(-40)
    expect(s.lufs).toBeLessThan(-10)
  })
  it('a música que some no fim volta ao começo antes de sumir', () => {
    const x = tom(300, 20)
    for (let i = 14 * SR; i < x.length; i++) x[i] *= Math.max(0, 1 - (i / SR - 14) / 5.5) ** 2
    const s = prepararSom(x, x, SR, 'trilha')
    expect(s.cheia / SR).toBeGreaterThan(14.5)
    expect(s.cheia / SR).toBeLessThan(18)
    // e a que vai até o fim usa tudo
    const y = prepararSom(tom(300, 20), tom(300, 20), SR, 'trilha')
    expect(y.cheia / SR).toBeGreaterThan(19.8)
  })
  it('som vazio é erro', () => {
    expect(() => prepararSom(new Float32Array(SR), new Float32Array(SR), SR, 'trilha')).toThrow(/vazio/)
  })
})

/** Música de mentira: um acorde por compasso (quatro acordes, quatro batidas cada) e uma nota por batida. */
const musica = (dur: number, batida: number) => {
  const x = new Float32Array(Math.round(dur * SR))
  const acordes = [[220, 277, 330], [175, 220, 262], [147, 185, 220], [165, 208, 247]]
  for (let i = 0; i < x.length; i++) {
    const t = i / SR
    const b = Math.floor(t / batida)
    const ac = acordes[Math.floor(b / 4) % 4]
    const u = t - b * batida
    x[i] = 0.05 * ac.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t), 0) + 0.3 * Math.exp(-u * 9) * Math.min(1, u / 0.002) * Math.sin(2 * Math.PI * ac[[0, 1, 2, 1][b % 4]] * 4 * t)
  }
  return x
}

describe('a trilha repetida', () => {
  const l = tom(200, 10)
  const som = { l, r: l, cheia: 10 * SR }
  it('só repete quando falta música', () => {
    expect(voltaDa(som, SR, 9)).toBeNull()
    expect(voltaDa(som, SR, 11)).toBeNull()
    expect(voltaDa(som, SR, 30)).toEqual({ n: 10 * SR, x: 2.5 * SR })
    const y = tom(200, 60)
    expect(voltaDa({ l: y, r: y, cheia: 60 * SR }, SR, 100)).toEqual({ n: 60 * SR, x: 3 * SR })
  })
  it('as batidas das duas voltas caem juntas, no mesmo acorde', () => {
    // (a música para no meio de uma batida: sem procurar, uma volta tropeçaria na outra)
    for (const [dur, batida] of [[33.3, 0.42], [41.1, 0.5], [60, 0.61]]) {
      const x = musica(dur, batida)
      const v = voltaDa({ l: x, r: x, cheia: x.length }, SR, 200)!
      const pulo = (v.n - v.x) / SR
      const erro = (cada: number) => Math.abs(pulo - Math.round(pulo / cada) * cada)
      expect(erro(batida)).toBeLessThan(0.006)
      // (os quatro acordes da terceira duram 9,8 s: não cabem na procura, e fica só a batida)
      if (batida < 0.6) expect(erro(batida * 16)).toBeLessThan(0.006)
      expect(v.n).toBeLessThanOrEqual(x.length)
      expect(v.n / SR).toBeGreaterThan(dur - 0.3 * dur - 0.1)
      // pedida de novo, é a mesma
      expect(voltaDa({ l: x, r: x, cheia: x.length }, SR, 300)).toBe(v)
    }
  })
  it('sem ritmo nenhum, a volta é no fim', () => {
    const x = chiado(30)
    expect(voltaDa({ l: x, r: x, cheia: x.length }, SR, 100)).toEqual({ n: 30 * SR, x: 3 * SR })
  })
  it('segue sem pulo: cada amostra vem depois da anterior, e a volta cai onde a passagem terminou', () => {
    const v = voltaDa(som, SR, 30)!
    expect(naVolta(v, v.n - 1)).toBe(v.n - 1)
    expect(naVolta(v, v.n)).toBe(v.x)
    expect(naVolta(v, v.n + (v.n - v.x))).toBe(v.x)
    expect(naVolta(null, 123456)).toBe(123456)
  })
  it('a emenda não estala nem perde volume', () => {
    const x = chiado(10)
    const v = voltaDa({ l: x, r: x, cheia: x.length }, SR, 30)!
    const y = emLaco(x, v)
    const rms = (a: number, b: number) => Math.sqrt(y.subarray(a, b).reduce((m, q) => m + q * q, 0) / (b - a))
    expect(emDb(rms(v.n - v.x, v.n) / rms(0, v.x))).toBeGreaterThan(-0.6)
    expect(emDb(rms(v.n - v.x, v.n) / rms(0, v.x))).toBeLessThan(0.6)
    // a última amostra da volta é quase a que vem antes do ponto em que ela continua
    expect(Math.abs(y[v.n - 1] - x[v.x - 1])).toBeLessThan(0.001)
    // pedida de novo, é a mesma (a conta não se repete)
    expect(emLaco(x, v)).toBe(y)
  })
})

describe('o volume da trilha', () => {
  const falas = ondeFala([
    { s: 1, e: 1.4 }, { s: 1.5, e: 2 }, { s: 2.9, e: 3.5 }, // pausas curtas: uma fala só
    { s: 8, e: 9 },
  ])
  it('pausa curta não levanta a música', () => expect(falas).toEqual([[1, 3.5], [8, 9]]))
  it('desce antes da voz, sobe depois dela, e pode ser perguntado fora de ordem', () => {
    const q = solta(falas)
    for (const t of [0.2, 6, 11]) expect(q(t)).toBe(1)
    for (const t of [1, 2, 2.5, 3.4, 8.5]) expect(q(t)).toBe(0)
    expect(q(0.9)).toBeGreaterThan(0)
    expect(q(0.9)).toBeLessThan(1)
    expect(q(3.6)).toBe(0)
    expect(q(4.2)).toBeGreaterThan(0.2)
    expect(q(6)).toBe(1)
    expect(q(2)).toBe(0)
  })
  it('sabe se há pausa: no começo, entre as falas ou no fim', () => {
    expect(temPausa(falas, 9.5)).toBe(true)
    expect(temPausa([[0.2, 9]], 9.5)).toBe(false)
    expect(temPausa([[2, 9]], 9.5)).toBe(true)
    expect(temPausa([[0.2, 9]], 12)).toBe(true)
    expect(temPausa([], 9.5)).toBe(true)
  })
  it('fica tantos dB abaixo da voz, sobe quando ninguém fala e, sem essa subida, não muda', () => {
    const som = { lufs: -20, pico: 0.3 }
    const g = ganhoDaTrilha(TRILHA, som, -14, 40, falas)
    // −14 (voz) − 18 = −32: de −20 até lá são −12 dB
    expect(emDb(g(2))).toBeCloseTo(-12, 5)
    expect(emDb(g(6))).toBeCloseTo(-12 + SOBE, 5)
    const h = ganhoDaTrilha({ ...TRILHA, sobe: false }, som, -14, 40, falas)
    expect(h(2)).toBeCloseTo(h(6), 9)
  })
  it('entra e sai de mansinho, e não toca depois do fim', () => {
    const g = ganhoDaTrilha(TRILHA, { lufs: -20, pico: 0.3 }, -14, 40, [])
    expect(g(0)).toBe(0)
    expect(g(0.25)).toBeLessThan(g(1))
    expect(g(38.5)).toBeLessThan(g(37))
    expect(g(39.99)).toBeLessThan(g(37) * 0.01)
    expect(g(40)).toBe(0)
  })
  it('música gravada baixinho não passa do limite de pico', () => {
    const g = ganhoDaTrilha({ vol: -6 }, { lufs: -50, pico: 0.05 }, -10, 40, [])
    expect(g(10) * 0.05).toBeCloseTo(0.9, 5)
  })
})

describe('onde o efeito toca', () => {
  // duas partes: [0, 10) e, com o intervalo entre elas, [12, 20)
  const fontes = [{ id: 7, off: 0, dur: 10 }, { id: 9, off: 12, dur: 8 }]
  const { ranges, edDur } = trechos([1, 4], [6, 9], [13, 18])
  it('prende o ponto à parte e volta para o mesmo lugar', () => {
    for (const x of [0.5, 2.9, 4, 7, 10.5]) {
      const p = prender(x, fontes, ranges)
      expect(ondeEntra(p, fontes, ranges, edDur)).toBeCloseTo(x, 6)
    }
    expect(prender(7, fontes, ranges)).toEqual({ fonte: 9, t: 2 })
  })
  it('ponto cortado: entra no começo do próximo trecho; tudo cortado dali em diante: não toca', () => {
    expect(ondeEntra({ fonte: 7, t: 5 }, fontes, ranges, edDur)).toBe(3)
    expect(ondeEntra({ fonte: 9, t: 7.5 }, fontes, ranges, edDur)).toBeNull()
    expect(ondeEntra({ fonte: 1, t: 2 }, fontes, ranges, edDur)).toBeNull()
  })
  it('as partes trocaram de ordem: o efeito vai junto com a dele', () => {
    const p = prender(7, fontes, ranges)
    const novas = [{ id: 7, off: 10, dur: 10 }, { id: 9, off: 0, dur: 8 }]
    const r = trechos([1, 6], [11, 14], [16, 19])
    expect(ondeEntra(p, novas, r.ranges, r.edDur)).toBeCloseTo(1, 6)
  })
})

describe('a mistura', () => {
  const audios = {
    m: prepararSom(chiado(12), chiado(12), SR, 'trilha'),
    e: prepararSom(tom(900, 0.5, 0.5), tom(700, 0.5, 0.5), SR, 'efeito'),
  }
  const fontes = [{ id: 1, off: 0, dur: 60 }]
  const base: PedidoMistura = { sons: [], audio: (k) => audios[k as 'm'], sr: SR, fontes, ...trechos([0, 40]), palavras: [{ s: 0.2, e: 20 }], voz: -14 }
  const inteira = (m: Mistura, bloco = 40 * SR) => {
    const L: number[] = []
    const R: number[] = []
    for (let i = 0; i < 40 * SR; i += bloco) {
      const n = Math.min(bloco, 40 * SR - i)
      const l = new Float32Array(n)
      const r = new Float32Array(n)
      misturar(m, SR, i, l, r)
      for (const v of l) L.push(v)
      for (const v of r) R.push(v)
    }
    return [Float32Array.from(L), Float32Array.from(R)]
  }
  it('o volume que sai é o pedido, com voz e sem ela, repetindo a música', () => {
    const m = montarMistura({ ...base, sons: [TRILHA] })
    expect(m.trilha!.volta).not.toBeNull()
    const [l, r] = inteira(m)
    expect(volume(l, r, 3 * SR, 19 * SR)).toBeCloseTo(-32, 0)
    expect(volume(l, r, 23 * SR, 36 * SR)).toBeCloseTo(-32 + SOBE, 0)
  })
  it('em pedaços sai igual a de uma vez só', () => {
    const m = montarMistura({ ...base, sons: [TRILHA, { id: 'x', tipo: 'efeito', som: 'e', nome: 'Pop', vol: -6, fonte: 1, t: 9.9 }] })
    const [l, r] = inteira(m)
    const [a, b] = inteira(m, 10 * SR)
    const [c] = inteira(m, 7 * SR + 13)
    const dif = (x: Float32Array, y: Float32Array) => x.reduce((q, v, i) => Math.max(q, Math.abs(v - y[i])), 0)
    expect(dif(l, a)).toBeLessThan(1e-6)
    expect(dif(r, b)).toBeLessThan(1e-6)
    // (com outra divisão, os pontos em que o volume é refeito mudam de lugar)
    expect(dif(l, c)).toBeLessThan(1e-3)
  })
  it('o efeito entra na amostra certa, com o volume a partir do da voz e sem passar do pico', () => {
    const m = montarMistura({ ...base, sons: [{ id: 'x', tipo: 'efeito', som: 'e', nome: 'Pop', vol: -6, fonte: 1, t: 5 }] })
    expect(m.efeitos).toHaveLength(1)
    const [l, r] = inteira(m)
    const i0 = l.findIndex((v) => v !== 0)
    expect(Math.abs(i0 - 5 * SR)).toBeLessThan(3)
    expect(volume(l, r, 5 * SR, 5.4 * SR)).toBeCloseTo(-20, 0)
    const alto = montarMistura({ ...base, voz: 0, sons: [{ id: 'x', tipo: 'efeito', som: 'e', nome: 'Pop', vol: 6, fonte: 1, t: 5 }] })
    const [p] = inteira(alto)
    expect(Math.max(...p.subarray(5 * SR, 5.5 * SR))).toBeLessThanOrEqual(0.701)
  })
  it('som que não está mais na memória fica de fora', () => {
    expect(montarMistura({ ...base, sons: [{ ...TRILHA, som: 'sumiu' }] })).toMatchObject({ trilha: null, efeitos: [] })
  })
})
