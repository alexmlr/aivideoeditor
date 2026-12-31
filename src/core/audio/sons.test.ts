import { describe, expect, it } from 'vitest'
import type { Intervalo } from '../tipos'
import { comVinhetas, trechoVinheta, type TempoVinheta, type TrilhaVinheta } from '../vinheta'
import { energiaK, lufs } from './medir'
import { cortarMistura, duraNoVideo, emLaco, ganhoDaTrilha, misturar, montarMistura, naVolta, ondeEntra, ondeFala, prender, prepararSom, SOBE, solta, subidaEm, temPausa, trocaDe, TRILHA_MIN, voltaDa, type Mistura, type PedidoMistura, type SomExtra, type Subida, type VinhetaNaMistura } from './sons'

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

describe('a trilha que sobe com uma mídia', () => {
  const m = (a: number, b: number, db = 9, s = 0.8): Subida => ({ a, b, db, s })
  const em = (lista: Subida[], ...ts: number[]) => ts.map((t) => +subidaEm(lista)(t).toFixed(3))
  it('sobe quando a mídia entra e já voltou quando ela acaba', () => {
    expect(em([m(10, 20)], 9.9, 10, 10.4, 10.8, 15, 19.2, 19.6, 20, 21)).toEqual([0, 0, 4.5, 9, 9, 9, 4.5, 0, 0])
    expect(em([], 0, 5)).toEqual([0, 0])
    // (uma mídia sem duração não muda nada)
    expect(em([m(10, 10), m(20, 15)], 10, 17)).toEqual([0, 0])
  })
  it('numa mídia curta, a transição é o que cabe nela; de uma vez, não estala', () => {
    expect(em([m(10, 11, 9, 3)], 10, 10.25, 10.5, 10.75)).toEqual([0, 4.5, 9, 4.5])
    expect(em([m(10, 20, 9, 0)], 10, 10.005, 10.01, 19.99, 19.995)).toEqual([0, 4.5, 9, 9, 4.5])
  })
  it('de uma mídia para a outra, colada nela, a música não desce', () => {
    const direto = subidaEm([m(10, 20), m(20, 30)])
    for (let t = 10.8; t < 29.2; t += 0.05) expect(direto(t), t + '').toBeCloseTo(9, 6)
    expect(direto(29.6)).toBeCloseTo(4.5, 6)
    // (nem com um espaço bem curto entre elas; com um maior, volta e sobe de novo)
    const perto = subidaEm([m(20.3, 30), m(10, 20)])
    for (let t = 10.8; t < 29.2; t += 0.05) expect(perto(t), t + '').toBeCloseTo(9, 6)
    expect(em([m(10, 20), m(21, 30)], 19.6, 20, 20.5, 21, 21.4)).toEqual([4.5, 0, 0, 0, 4.5])
  })
  it('entre duas forças diferentes, vai direto de uma para a outra', () => {
    const f = subidaEm([m(10, 20, 6), m(20, 30, 14)])
    expect([f(19.9), f(20), f(20.4), f(20.8), f(29)].map((x) => +x.toFixed(3))).toEqual([6, 6, 10, 14, +subidaEm([m(20, 30, 14)])(29).toFixed(3)])
    const g = subidaEm([m(10, 20, 14), m(20, 30, 6)])
    expect([g(19.2), g(19.6), g(20), g(25)].map((x) => +x.toFixed(3))).toEqual([14, 10, 6, 6])
  })
  it('uma por cima da outra: vale a maior, e nunca há um buraco no meio', () => {
    const f = subidaEm([m(10, 30, 9), m(15, 20, 15)])
    for (let t = 10.8; t < 29.2; t += 0.05) expect(f(t), t + '').toBeGreaterThan(8.999)
    expect([f(17), f(25)]).toEqual([15, 9])
    const meio = subidaEm([m(10, 20), m(18, 30)])
    for (let t = 10.8; t < 29.2; t += 0.05) expect(meio(t), t + '').toBeCloseTo(9, 6)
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
  it('com uma mídia que sobe a trilha, o volume cresce só enquanto ela aparece', () => {
    const [sem, com] = [undefined, [{ a: 5, b: 15, db: 9, s: 1 }]].map((subidas) => montarMistura({ ...base, sons: [TRILHA], subidas }))
    const mais = (t: number) => emDb(com.trilha!.ganho(t) / sem.trilha!.ganho(t))
    expect([4, 5, 5.5, 6, 10, 14, 14.5, 15, 25].map((t) => Math.round(mais(t) * 100) / 100 || 0)).toEqual([0, 0, 4.5, 9, 9, 9, 4.5, 0, 0])
    const [l, r] = inteira(com)
    expect(volume(l, r, 6.5 * SR, 13.5 * SR)).toBeCloseTo(-32 + 9, 0)
    expect(volume(l, r, 16 * SR, 19 * SR)).toBeCloseTo(-32, 0)
    // (alta como for, ela nunca passa do limite de pico)
    const alta = montarMistura({ ...base, sons: [{ ...TRILHA, vol: 0 }], subidas: [{ a: 5, b: 15, db: 18, s: 1 }] })
    expect(alta.trilha!.ganho(10) * audios.m.pico).toBeCloseTo(0.9, 5)
    expect(alta.trilha!.ganho(18) * audios.m.pico).toBeLessThan(0.9)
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
  it('só no pedaço escolhido, a partir da primeira nota, com a entrada e a saída da pessoa', () => {
    const m = montarMistura({ ...base, sons: [{ ...TRILHA, ini: 5, fim: 15, entra: 2, sai: 4 }] })
    const t = m.trilha!
    expect([t.desde, t.ate, t.zero]).toEqual([5, 15, 5])
    // (dez segundos cabem na música de doze: ela não repete)
    expect(t.volta).toBeNull()
    expect(t.ganho(4.99)).toBe(0)
    expect(t.ganho(6)).toBeCloseTo(t.ganho(8) / 2, 3)
    expect(t.ganho(13)).toBeCloseTo(t.ganho(8) / 2, 3)
    expect(t.ganho(15)).toBe(0)
    const [l] = inteira(m)
    const mudo = (a: number, b?: number) => l.subarray(a * SR, b && b * SR).every((x) => x === 0)
    expect([mudo(0, 5), mudo(5, 15), mudo(15)]).toEqual([true, false, true])
    expect(l[8 * SR]).toBeCloseTo(audios.m.l[3 * SR] * t.ganho(8), 4)
  })
  it('sem o começo da música: ela já entra no ponto escolhido, e repete antes', () => {
    const m = montarMistura({ ...base, sons: [{ ...TRILHA, ini: 5, fim: 15, pula: 4 }] })
    const t = m.trilha!
    expect(t.zero).toBe(1)
    expect(t.volta).not.toBeNull()
    const [l] = inteira(m)
    expect(l[7 * SR]).toBeCloseTo(audios.m.l[6 * SR] * t.ganho(7), 4)
    // (nunca tira a música inteira)
    expect(montarMistura({ ...base, sons: [{ ...TRILHA, pula: 99 }] }).trilha!.zero).toBeCloseTo(1 - audios.m.l.length / SR, 5)
  })
  it('o pedaço fica dentro do vídeo e nunca some', () => {
    const pontas = (p: Partial<SomExtra>) => {
      const t = montarMistura({ ...base, sons: [{ ...TRILHA, ...p }] }).trilha!
      return [t.desde, t.ate]
    }
    expect(pontas({ ini: 99 })).toEqual([40 - TRILHA_MIN, 40])
    expect(pontas({ ini: -3, fim: 200 })).toEqual([0, 40])
    expect(pontas({ ini: 10, fim: 2 })).toEqual([10, 10 + TRILHA_MIN])
    expect(pontas({ fim: 12 })).toEqual([0, 12])
  })
  it('som que não está mais na memória fica de fora', () => {
    expect(montarMistura({ ...base, sons: [{ ...TRILHA, som: 'sumiu' }] })).toMatchObject({ trilha: null, efeitos: [] })
  })
})

describe('a vinheta e a trilha', () => {
  const musica = prepararSom(chiado(50), chiado(50), SR, 'trilha')
  const abertura = prepararSom(tom(500, 6), tom(500, 6), SR, 'efeito')
  const fontes = [{ id: 1, off: 0, dur: 60 }]
  /** Uma fala só, de 0,2 a 29,8 s da gravação, com a vinheta pedida no vídeo. */
  const monta = (v: Partial<TempoVinheta> & Pick<TempoVinheta, 'lado'>, trilha: TrilhaVinheta, mais: { som?: boolean; musica?: boolean; de?: number; ganchoEm?: number } = {}) => {
    const reais = mais.ganchoEm ? trechos([0, mais.ganchoEm], [mais.ganchoEm + 1, 30]) : trechos([0, 30])
    const t: TempoVinheta = { dur: 4, passa: { tipo: 'dissolve', quadros: 15 }, ...v }
    const { ranges, edDur } = comVinhetas(reais, [t], () => mais.ganchoEm ?? null)
    const r = trechoVinheta(ranges, v.lado)!
    const vin: VinhetaNaMistura = { lado: v.lado, trilha, som: mais.som === false ? undefined : { id: 'a', nome: 'Abertura', vol: 0, audio: abertura, de: mais.de } }
    const fala = v.lado === 'abre' && !mais.ganchoEm ? [{ s: r.acc + 4 - (r.pos ?? 0) + 0.2, e: edDur - 0.2 }] : [{ s: 0.2, e: r.acc + (r.pre ?? 0) - 0.2 }]
    const m = montarMistura({ sons: mais.musica === false ? [] : [TRILHA], audio: () => musica, sr: SR, fontes, ranges, edDur, palavras: fala, voz: -16, vinhetas: [vin] })
    return { m, r, edDur, ranges }
  }
  const ouvir = (m: Mistura, a: number, b: number) => {
    const n = Math.round((b - a) * SR)
    const [l, r] = [new Float32Array(n), new Float32Array(n)]
    misturar(m, SR, Math.round(a * SR), l, r)
    return [l, r] as const
  }
  const som = (m: Mistura) => m.efeitos[0]
  const forca = (m: Mistura, t: number) => som(m).curva!(t)
  const CRUZA: TrilhaVinheta = { modo: 'cruza', s: 1.2 }

  it('a trilha parte da primeira nota no meio da abertura e está inteira quando a fala começa', () => {
    const { m, r } = monta({ lado: 'abre' }, CRUZA)
    const [a, b] = trocaDe(r, 1.2)
    const fala = r.acc + 4 - r.pos!
    expect(b).toBeCloseTo(fala + 0.25, 5)
    expect(a).toBeCloseTo(b - 1.2, 5)
    expect(m.trilha!.desde).toBeCloseTo(a, 5)
    // antes da troca só há abertura; depois, só trilha
    expect(m.trilha!.ganho(a - 0.01)).toBe(0)
    expect(m.trilha!.ganho(b + 0.3)).toBeGreaterThan(0)
    expect(forca(m, a - 0.01)).toBe(1)
    expect(forca(m, b)).toBeCloseTo(0, 6)
    expect(forca(m, b + 1)).toBeCloseTo(0, 6)
    // a música que toca é a do começo dela
    const [x] = ouvir({ ...m, efeitos: [] }, a + 2, a + 2.01)
    const g = m.trilha!.ganho(a + 2)
    expect(x[0]).toBeCloseTo(musica.l[Math.round((a + 2) * SR) - Math.round(a * SR)] * g, 3)
  })
  it('na troca, um sobe tanto quanto o outro desce', () => {
    const { m, r } = monta({ lado: 'abre' }, CRUZA)
    const [a, b] = trocaDe(r, 1.2)
    // (a trilha sem a subida das pausas, para comparar só a troca)
    const { m: reta } = monta({ lado: 'abre' }, CRUZA)
    const cheio = reta.trilha!.ganho(b - 0.36)
    for (const p of [0.2, 0.5, 0.7]) {
      const t = a + p * (b - a)
      const x = m.trilha!.ganho(t) / (cheio / Math.sin(((b - 0.36 - a) / (b - a)) * (Math.PI / 2)))
      expect(x * x + forca(m, t) ** 2).toBeCloseTo(1, 1)
    }
  })
  it('troca maior que a abertura não passa do começo dela, e a troca seca não tem espera', () => {
    const { r } = monta({ lado: 'abre', dur: 2 }, { modo: 'cruza', s: 3 })
    expect(trocaDe(r, 3)[0]).toBe(0)
    const { m, r: q } = monta({ lado: 'abre', passa: { tipo: 'corte', quadros: 15 } }, { modo: 'cruza', s: 0 })
    expect(m.trilha!.desde).toBeCloseTo(4 - 0.01, 5)
    expect(trocaDe(q, 0)[1]).toBeCloseTo(4, 5)
  })
  it('trilha por baixo da vinheta: começa com o vídeo, e o som da abertura só acaba macio', () => {
    const { m, r } = monta({ lado: 'abre' }, { modo: 'junto', s: 1.2 })
    expect(m.trilha!.desde).toBe(0)
    expect(m.trilha!.ganho(1)).toBeGreaterThan(0)
    const b = trocaDe(r, 0)[1]
    expect(forca(m, b - 0.41)).toBe(1)
    expect(forca(m, b)).toBeCloseTo(0, 6)
  })
  it('sem trilha no vídeo, o fim da abertura não é comido por uma troca que não existe', () => {
    const { m, r } = monta({ lado: 'abre' }, CRUZA, { musica: false })
    expect(m.trilha).toBeNull()
    expect(forca(m, trocaDe(r, 0)[1] - 0.41)).toBe(1)
  })
  it('abertura depois de um gancho: a música do começo sai, e volta na troca, no ponto em que estaria', () => {
    const { m, r } = monta({ lado: 'abre', depois: 1 }, CRUZA, { ganchoEm: 6 })
    expect(r.acc).toBeCloseTo(6 - r.pre!, 5)
    expect(m.trilha!.desde).toBe(0)
    const [a, b] = trocaDe(r, 1.2)
    expect(m.trilha!.ganho(3)).toBeGreaterThan(0)
    expect(m.trilha!.ganho((r.acc + 1 + a) / 2)).toBeCloseTo(0, 6)
    expect(m.trilha!.ganho(b + 0.5)).toBeGreaterThan(0)
    // o som da abertura entra com a imagem dela
    expect(forca(m, r.acc)).toBeCloseTo(0, 6)
    expect(forca(m, r.acc + 0.4)).toBe(1)
  })
  it('o começo escolhido pela pessoa vale mais que a troca com a abertura, e o fim dela continua sendo o de sempre', () => {
    const { m, r } = monta({ lado: 'abre' }, CRUZA)
    const { ranges, edDur } = monta({ lado: 'abre' }, CRUZA)
    const com = montarMistura({ sons: [{ ...TRILHA, ini: 1 }], audio: () => musica, sr: SR, fontes, ranges, edDur, palavras: [], voz: -16, vinhetas: [{ lado: 'abre', trilha: CRUZA }] })
    expect(m.trilha!.desde).toBeGreaterThan(r.acc + 1.5)
    expect(com.trilha!.desde).toBe(1)
    expect([m.trilha!.entra, com.trilha!.entra]).toEqual([null, 0.5])
    expect(com.trilha!.livre).toEqual([m.trilha!.desde, m.trilha!.ate])
    expect(com.trilha!.ate).toBe(m.trilha!.ate)
  })
  it('encerramento: a trilha sai quando a fala acaba, e o som dele acaba com o vídeo', () => {
    const { m, r, edDur } = monta({ lado: 'fecha', dur: 6 }, CRUZA)
    const [a, b] = trocaDe(r, 1.2)
    expect(a).toBeCloseTo(r.acc + r.pre! - 0.25, 5)
    expect(m.trilha!.ganho(a - 0.5)).toBeGreaterThan(0)
    expect(m.trilha!.ganho(b + 0.01)).toBe(0)
    expect(forca(m, r.acc + 1)).toBe(1)
    expect(forca(m, edDur - 0.3)).toBeLessThan(0.8)
    expect(forca(m, edDur)).toBeCloseTo(0, 6)
    const { m: junto } = monta({ lado: 'fecha', dur: 6 }, { modo: 'junto', s: 1.2 })
    expect(junto.trilha!.ganho(edDur - 3)).toBeGreaterThan(0)
  })
  it('o vídeo da pessoa que entra andando leva o som do mesmo ponto, e nada toca depois da vinheta', () => {
    const { m } = monta({ lado: 'abre' }, CRUZA, { de: 1.5, musica: false })
    const e = som(m)
    expect(duraNoVideo(e, SR)).toBeCloseTo(4, 5)
    const [l] = ouvir(m, 0, 6)
    const i = Math.round(1 * SR)
    expect(l[i]).toBeCloseTo(abertura.l[i + 1.5 * SR] * e.g, 4)
    expect(l.subarray(4 * SR).every((v) => v === 0)).toBe(true)
    // o arquivo é mais curto que a vinheta: o som acaba nele
    expect(duraNoVideo(som(monta({ lado: 'abre', dur: 8 }, CRUZA, { musica: false }).m), SR)).toBeCloseTo(6, 1)
  })
  it('no volume 0, o ponto mais forte dela fica no volume da voz; muda não toca, mas a troca continua', () => {
    const { m } = monta({ lado: 'abre' }, CRUZA, { musica: false })
    const [l, r] = ouvir(m, 0.5, 3)
    expect(volume(l, r)).toBeCloseTo(-16, 0)
    const muda = monta({ lado: 'abre' }, CRUZA, { som: false }).m
    expect(muda.efeitos).toHaveLength(0)
    expect(muda.trilha!.desde).toBeGreaterThan(2)
  })
})

describe('o som de um pedaço do vídeo', () => {
  const sr = 1000
  const cheio = (n: number, v: number) => new Float32Array(n).fill(v)
  const m: Mistura = {
    dur: 20,
    trilha: { som: 't', nome: 't', l: cheio(20000, 1), r: cheio(20000, 1), volta: null, desde: 0, ate: 20, zero: 0, livre: [0, 20], entra: 0, sai: 0, ganho: (t) => (t < 10 ? 0.2 : 0.4), pausas: false },
    efeitos: [
      { id: 'a', som: 'a', nome: 'a', l: cheio(1000, 0.5), r: cheio(1000, 0.5), t: 2, g: 1 },
      { id: 'b', som: 'b', nome: 'b', l: cheio(2000, 0.5), r: cheio(2000, 0.5), t: 7, g: 1 },
      { id: 'c', som: 'c', nome: 'c', l: cheio(1000, 0.5), r: cheio(1000, 0.5), t: 14, g: 1 },
    ],
  }
  const tocar = (x: Mistura) => {
    const l = new Float32Array(Math.round(x.dur * sr))
    misturar(x, sr, 0, l, new Float32Array(l.length))
    return l
  }
  it('é o mesmo som do vídeo inteiro, com a música entrando e saindo sem estalo', () => {
    const todo = tocar(m)
    const p = cortarMistura(m, 8, 13, sr)
    expect(p.efeitos.map((e) => e.id)).toEqual(['b'])
    const l = tocar(p)
    expect(l).toHaveLength(5000)
    for (const t of [0.3, 0.8, 1.5, 2.5, 3.9]) expect(l[t * sr]).toBeCloseTo(todo[(8 + t) * sr], 2)
    expect(l[0]).toBeLessThan(0.55)
    expect(Math.abs(l[4999])).toBeLessThan(0.02)
  })
  it('no começo do vídeo, a música já entra inteira', () => {
    expect(tocar(cortarMistura(m, 0, 5, sr))[0]).toBeCloseTo(0.2, 2)
  })
  it('sem trilha naquele pedaço, só os efeitos', () => {
    const p = cortarMistura({ ...m, trilha: { ...m.trilha!, ate: 5 } }, 6, 10, sr)
    expect(p.trilha).toBeNull()
    expect(tocar(p)[1500]).toBeCloseTo(0.5, 3)
  })
})
