// Medidas do som: volume percebido (LUFS, norma ITU-R BS.1770), ruído de fundo, ronco, zumbido, "S", "P", brilho, eco e a
// diferença entre as falas. Roda na cópia do áudio que já fica no navegador (mono, 16 kHz).
import type { Coefs } from './ajustes'
import { MAX_ZUMB, REF_LUFS, type Harmonico, type PerfilParte } from './cadeia'
import { FFT } from './fft'

/** Filtro K da norma (agudos +4 dB e corte dos graves), em qualquer taxa. */
function filtroK(sr: number): [Coefs, Coefs] {
  let K = Math.tan((Math.PI * 1681.974450955533) / sr)
  let Q = 0.7071752369554196
  const Vh = Math.pow(10, 3.999843853973347 / 20)
  const Vb = Math.pow(Vh, 0.4996667741545416)
  let a0 = 1 + K / Q + K * K
  const c1 = { b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 }
  K = Math.tan((Math.PI * 38.13547087602444) / sr)
  Q = 0.5003270373238773
  a0 = 1 + K / Q + K * K
  return [c1, { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 }]
}

/** A energia é medida a cada 100 ms; o volume usa blocos de 400 ms. */
export const PASSO_LUFS = 0.1

/** Energia (já com o filtro K) de cada 100 ms. */
export function energiaK(x: Float32Array, sr: number): Float32Array {
  const [c, d] = filtroK(sr)
  const M = Math.round(sr * PASSO_LUFS)
  const out = new Float32Array(Math.floor(x.length / M))
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  let z1 = 0
  let z2 = 0
  for (let j = 0; j < out.length; j++) {
    let s = 0
    for (let i = j * M; i < (j + 1) * M; i++) {
      const v = x[i]
      const y = c.b0 * v + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2
      const z = d.b0 * y + d.b1 * y1 + d.b2 * y2 - d.a1 * z1 - d.a2 * z2
      x2 = x1
      x1 = v
      y2 = y1
      y1 = y
      z2 = z1
      z1 = z
      s += z * z
    }
    out[j] = s / M
  }
  return out
}

/** LUFS de uma energia média (mono tocado nos dois lados, como sai no vídeo: soma L + R). */
const paraLufs = (e: number) => (e > 0 ? -0.691 + 10 * Math.log10(2 * e) : -Infinity)

/** Volume integrado (com as duas portas da norma) dos passos [de, ate). */
export function lufs(en: Float32Array, de = 0, ate = en.length): number {
  const bl: number[] = []
  for (let i = de; i + 4 <= ate; i++) bl.push((en[i] + en[i + 1] + en[i + 2] + en[i + 3]) / 4)
  const media = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)
  // trecho menor que 400 ms: a média do que tem
  if (!bl.length && ate > de) bl.push(media([...en.subarray(de, ate)]))
  const p1 = bl.filter((e) => paraLufs(e) > -70)
  const corte = paraLufs(media(p1)) - 10
  return paraLufs(media(p1.filter((e) => paraLufs(e) > corte)))
}

/** Maior valor (sem sinal) de cada `passo` segundos: o desenho da onda. */
export function picos(x: Float32Array, sr: number, passo: number): Float32Array {
  const M = sr * passo
  const out = new Float32Array(Math.ceil(x.length / M))
  for (let j = 0; j < out.length; j++) {
    let m = 0
    const b = Math.min(x.length, Math.round((j + 1) * M))
    for (let i = Math.round(j * M); i < b; i++) {
      const v = x[i] < 0 ? -x[i] : x[i]
      if (v > m) m = v
    }
    out[j] = m
  }
  return out
}

export interface ParteMedir {
  x: Float32Array
  sr: number
  /** Falas desta parte (tempos dentro do arquivo, em segundos). */
  falas: { uid: number; s: number; e: number; cortada?: boolean }[]
  /** Palavras ditas nesta parte, em ordem (também as cortadas). */
  palavras: { s: number; e: number }[]
}
export interface AnaliseParte extends PerfilParte {
  /** Volume da voz e do ruído de fundo (LUFS). */
  voz: number
  fundo: number
}
export interface Analise {
  partes: AnaliseParte[]
  /** Volume de cada fala (uid → LUFS). */
  falas: Record<number, number>
  voz: number
  /** Diferença entre a voz e o ruído de fundo (dB): quanto maior, mais limpa. */
  limpeza: number
  /** Diferença típica de volume entre as falas (dB). */
  variacao: number
  /** Graves que não são voz, em relação a ela (dB). */
  ronco: number
  /** Volume dos "S" mais fortes, em relação ao volume médio da voz (dB). */
  sibilo: number
  /** Tempo estimado para o som da sala sumir (s); 0 = não deu para estimar. */
  eco: number
  /** Trechos estourados por minuto. */
  estouros: number
  /** Zumbido da rede elétrica, em relação à voz (dB); −99 = nenhum. */
  zumbido: number
  /** Agudos da voz em relação aos médios (dB): quanto menor, mais abafada. */
  brilho: number
  /** Sopros de "P" no microfone, por minuto de fala. */
  pops: number
}

/**
 * Zumbido da tomada (50 ou 60 Hz) no som em que ninguém fala: os harmônicos que passam do som em volta, e a energia deles.
 * Precisa de janelas longas (0,26 s) para separar as frequências.
 */
export function acharZumbido(x: Float32Array, sr: number, livres: [number, number][]): { h: Harmonico[]; energia: number } {
  const N = 4096
  const fft = new FFT(N)
  const jan = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))
  const re = new Float32Array(N)
  const im = new Float32Array(N)
  const K = Math.round((620 * N) / sr)
  const psd = new Float64Array(K + 20)
  const onde: number[] = []
  for (const [a, b] of livres) for (let i = Math.ceil(a * sr); i + N <= Math.min(x.length, b * sr); i += N / 2) onde.push(i)
  // (até 200 janelas, espalhadas: bastam para o que não muda no vídeo inteiro)
  const usa = onde.filter((_, i) => i % Math.max(1, Math.ceil(onde.length / 200)) === 0)
  if (usa.length < 3) return { h: [], energia: 0 }
  for (const i of usa) {
    for (let k = 0; k < N; k++) {
      re[k] = x[i + k] * jan[k]
      im[k] = 0
    }
    fft.direta(re, im)
    // (a energia de um tom na janela de Hann: 8/3 ÷ N² leva o pico à potência dele)
    for (let k = 0; k < psd.length; k++) psd[k] += (re[k] * re[k] + im[k] * im[k]) / usa.length
  }
  const hz = sr / N
  let melhor: { h: Harmonico[]; energia: number } = { h: [], energia: 0 }
  for (const f0 of [60, 50]) {
    const h: Harmonico[] = []
    let energia = 0
    for (let n = 1; n <= MAX_ZUMB; n++) {
      const c = (f0 * n) / hz
      const k0 = Math.round(c)
      let pico = 0
      for (let k = k0 - 1; k <= k0 + 1; k++) pico = Math.max(pico, psd[k])
      const volta: number[] = []
      for (let k = Math.max(2, k0 - 14); k <= k0 + 14; k++) if (Math.abs(k - c) >= 4) volta.push(psd[k])
      const passa = emDb(pico) - emDb(pct(volta, 0.5))
      if (passa < 8) continue
      h.push({ f: f0 * n, db: Math.round(passa * 10) / 10 })
      energia += (pico * 8) / (N * N)
    }
    // (um tom sozinho pode ser qualquer coisa: o zumbido da tomada vem com os harmônicos)
    if (h.length > 1 && energia > melhor.energia) melhor = { h, energia }
  }
  return melhor
}

const pct = (v: number[], p: number) => (v.length ? v.slice().sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(p * v.length))] : 0)
const emDb = (e: number) => 10 * Math.log10(e + 1e-12)

export function analisar(partes: ParteMedir[]): Analise {
  const N = 512
  const fft = new FFT(N)
  const jan = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))
  const somaJan = jan.reduce((a, w) => a + w * w, 0)
  const re = new Float32Array(N)
  const im = new Float32Array(N)
  const hop = N / 2
  const falas: Record<number, number> = {}
  const sib: number[] = []
  const quedas: number[] = []
  let estouros = 0
  let durTotal = 0
  let eRonco = 0
  let eVoz = 0
  let eMedio = 0
  let eAgudo = 0
  let nPop = 0
  let sFala = 0
  let piorZumb = -99
  const out: AnaliseParte[] = []
  for (const { x, sr, falas: fs, palavras } of partes) {
    const K = N / 2 + 1
    const passo = sr / N
    const en = energiaK(x, sr)
    durTotal += x.length / sr
    const espectro = (q: number) => {
      for (let i = 0; i < N; i++) {
        re[i] = x[q * hop + i] * jan[i]
        im[i] = 0
      }
      fft.direta(re, im)
    }
    // ---- volume da voz: só onde há fala ----
    const idx = (t: number) => Math.max(0, Math.min(en.length, Math.round(t / PASSO_LUFS)))
    const dentro: number[] = []
    // as cortadas (erros, conversa de bastidor) não entram na média da voz
    const vale = fs.some((f) => !f.cortada) ? (f: (typeof fs)[number]) => !f.cortada : () => true
    for (const f of fs) {
      const a = idx(f.s)
      const b = Math.min(en.length, Math.max(a + 1, idx(f.e)))
      falas[f.uid] = lufs(en, a, b)
      if (vale(f)) for (let i = a; i < b; i++) dentro.push(en[i])
    }
    const voz = lufs(dentro.length ? Float32Array.from(dentro) : en)
    // ---- quadros de 32 ms, a cada 16 ms ----
    const nq = Math.max(0, Math.floor((x.length - N) / hop) + 1)
    const nivel = new Float32Array(nq)
    const fala = new Uint8Array(nq)
    let ip = 0
    for (let q = 0; q < nq; q++) {
      const a = (q * hop) / sr
      while (ip < palavras.length && palavras[ip].e + 0.08 < a) ip++
      if (ip < palavras.length && palavras[ip].s - 0.08 < a + N / sr) fala[q] = 1
      let s = 0
      let est = 0
      for (let i = q * hop; i < q * hop + N; i++) {
        s += x[i] * x[i]
        if (x[i] > 0.985 || x[i] < -0.985) est++
      }
      nivel[q] = s / N
      if (est > 2) estouros++
    }
    // ---- ruído de fundo: a metade mais baixa do que não é fala (sem pausa nenhuma: os 5% mais baixos de tudo) ----
    const porNivel = (v: number[]) => v.sort((a, b) => nivel[a] - nivel[b])
    const todos = [...nivel.keys()].filter((q) => nivel[q] > 1e-11)
    const semFala = porNivel(todos.filter((q) => !fala[q]))
    const quietos = semFala.length >= 24 ? semFala.slice(Math.floor(semFala.length * 0.05), Math.ceil(semFala.length * 0.55)) : porNivel(todos).slice(0, Math.max(8, Math.ceil(nq * 0.05)))
    const usa = quietos.filter((_, i) => i % Math.max(1, Math.ceil(quietos.length / 1500)) === 0)
    const psd = new Float32Array(K)
    for (const q of usa) {
      espectro(q)
      for (let k = 0; k < K; k++) psd[k] += (re[k] * re[k] + im[k] * im[k]) / (sr * somaJan * usa.length)
    }
    // acima de 7 kHz a cópia de 16 kHz já não mostra o ruído: segue com o nível de 5,5 a 7 kHz
    const k1 = Math.round(5500 / passo)
    const k2 = Math.min(K, Math.round(7000 / passo))
    let fim = 0
    for (let k = k1; k < k2; k++) fim += psd[k] / (k2 - k1)
    psd.fill(fim, k2)
    const nivelFundo = usa.length ? usa.reduce((a, q) => a + nivel[q], 0) / usa.length : 1e-9
    // ---- ronco e "S": quadros de fala ----
    const comFala = [...nivel.keys()].filter((q) => fala[q])
    const amostra = comFala.filter((_, i) => i % Math.max(1, Math.ceil(comFala.length / 3000)) === 0)
    const ags: number[] = []
    const gravs: number[] = []
    let soma = 0
    for (const q of amostra) {
      espectro(q)
      let gr = 0
      let meio = 0
      let ag = 0
      let g130 = 0
      for (let k = 1; k < K; k++) {
        const f = k * passo
        const P = re[k] * re[k] + im[k] * im[k]
        if (f < 55) gr += P
        else if (f < 4500) meio += P
        else if (f < 7600) ag += P
        if (f < 130) g130 += P
        else if (f < 3500) eMedio += P
        else if (f < 7600) eAgudo += P
      }
      eRonco += gr
      eVoz += meio
      soma += gr + meio + ag
      ags.push(emDb(ag))
      gravs.push(emDb(g130))
    }
    const medio = emDb(soma / Math.max(1, amostra.length))
    for (const v of ags) sib.push(v - medio)
    // ---- sopro do "P": os graves passam da voz inteira por um instante, e bem do normal deles ----
    const gTip = pct(gravs, 0.5)
    const cada = amostra.length ? comFala.length / amostra.length : 1
    let ant = -9
    amostra.forEach((q, i) => {
      if (gravs[i] < medio + 2 || gravs[i] < gTip + 14) return
      if (q - ant > 6) nPop += cada
      ant = q
    })
    sFala += (comFala.length * hop) / sr
    // ---- zumbido: onde ninguém fala ----
    const livres: [number, number][] = []
    let fimFala = 0
    for (const w of [...palavras, { s: x.length / sr, e: x.length / sr }]) {
      if (w.s - 0.1 - fimFala > 0.27) livres.push([fimFala, w.s - 0.1])
      fimFala = Math.max(fimFala, w.e + 0.12)
    }
    const zumb = acharZumbido(x, sr, livres)
    if (zumb.energia > 0 && isFinite(voz)) piorZumb = Math.max(piorZumb, paraLufs(zumb.energia) - voz)
    // ---- eco: as quedas mais rápidas do volume (numa sala seca a voz some depressa) ----
    const lis = new Float32Array(nq)
    for (let q = 0; q < nq; q++) lis[q] = emDb((nivel[Math.max(0, q - 1)] + nivel[q] + nivel[Math.min(nq - 1, q + 1)]) / 3)
    const piso = emDb(nivelFundo) + 8
    for (let q = 0; q < nq; ) {
      let j = q
      while (j + 1 < nq && lis[j + 1] < lis[j] && lis[j + 1] > piso) j++
      const seg = ((j - q) * hop) / sr
      const cai = lis[q] - lis[j]
      if (seg >= 0.06 && cai >= 12) quedas.push(cai / seg)
      q = Math.max(q + 1, j)
    }
    out.push({ psd, passo, zumb: zumb.h, voz, fundo: paraLufs(nivelFundo), entradaDb: isFinite(voz) ? Math.max(-24, Math.min(36, REF_LUFS - voz)) : 0 })
  }
  const dif = partes.flatMap((p, i) => p.falas.filter((f) => !f.cortada && f.e - f.s > 0.5 && isFinite(falas[f.uid])).map((f) => falas[f.uid] - out[i].voz))
  const med = pct(dif, 0.5)
  const pesos = partes.map((p) => Math.max(1, p.falas.length))
  const tot = pesos.reduce((a, b) => a + b, 0) || 1
  const media = (v: (p: AnaliseParte) => number) => out.reduce((a, p, i) => a + (isFinite(v(p)) ? v(p) : -60) * pesos[i], 0) / tot
  return {
    partes: out,
    falas,
    voz: media((p) => p.voz),
    limpeza: media((p) => p.voz - p.fundo),
    variacao: dif.length ? Math.sqrt(dif.reduce((a, v) => a + (v - med) ** 2, 0) / dif.length) : 0,
    ronco: emDb(eRonco) - emDb(eVoz),
    sibilo: pct(sib, 0.95),
    eco: quedas.length >= 8 ? 60 / pct(quedas, 0.8) : 0,
    estouros: durTotal ? estouros / (durTotal / 60) : 0,
    zumbido: piorZumb,
    brilho: eMedio > 0 ? emDb(eAgudo) - emDb(eMedio) : 0,
    pops: sFala > 1 ? nPop / (sFala / 60) : 0,
  }
}
