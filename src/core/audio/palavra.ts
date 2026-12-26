// "Corrigir palavra": encaixa na gravação a palavra que a IA falou de novo. A IA fala a frase inteira, com a palavra certa, e
// daqui sai só o pedaço que entra: ele ganha o volume, o timbre, o tom e o ruído de fundo da gravação, cabe no tempo da
// palavra antiga e é emendado onde a voz está mais baixa. Quando a palavra nova não cabe sem esticar demais (ou a emenda
// cairia no meio de um som forte), as palavras vizinhas da mesma frase nova entram junto.
import { Limitador } from './cadeia'
import { FFT } from './fft'

export interface Tempo {
  s: number
  e: number
}
/** O tempo de cada letra do texto falado (como a ElevenLabs devolve). */
export interface Letras {
  c: string[]
  s: number[]
  e: number[]
}

/** As palavras do texto falado, com o tempo de cada uma (sem contar a pontuação, que leva a pausa junto). */
export function palavrasDasLetras(l: Letras): (Tempo & { t: string })[] {
  const out: (Tempo & { t: string })[] = []
  let u: (Tempo & { t: string }) | null = null
  let som = false
  l.c.forEach((c, i) => {
    if (/^\s*$/.test(c)) {
      u = null
      return
    }
    const letra = /[\p{L}\p{N}]/u.test(c)
    if (!u) {
      u = { t: c, s: l.s[i], e: l.e[i] }
      som = letra
      out.push(u)
      return
    }
    u.t += c
    if (!letra) return
    if (!som) u.s = l.s[i]
    som = true
    u.e = l.e[i]
  })
  return out
}

// ---------- medidas ----------

const db = (e: number) => 10 * Math.log10(e + 1e-12)
const meio = (v: number[]) => (v.length ? v.slice().sort((a, b) => a - b)[v.length >> 1] : NaN)
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** Volume do som a cada 5 ms (dB, janela de 12 ms), sem o ronco dos graves. */
const PASSO = 0.005
function nivelDe(x: Float32Array, sr: number): Float32Array {
  const M = Math.round(sr * PASSO)
  const n = Math.max(1, Math.floor(x.length / M))
  const en = new Float32Array(n)
  const k = Math.exp((-2 * Math.PI * 90) / sr)
  let lp = 0
  for (let j = 0; j < n; j++) {
    let s = 0
    for (let i = j * M; i < (j + 1) * M; i++) {
      lp = x[i] * (1 - k) + lp * k
      const v = x[i] - lp
      s += v * v
    }
    en[j] = s / M
  }
  const out = new Float32Array(n)
  for (let j = 0; j < n; j++) out[j] = db((en[Math.max(0, j - 1)] * 0.7 + en[j] + en[Math.min(n - 1, j + 1)] * 0.7) / 2.4)
  return out
}

/** Tom da voz (Hz) de um pedaço: a mediana dos quadros com voz; 0 = não deu para medir. */
export function tomDe(x: Float32Array, sr: number, s: number, e: number): number {
  const dec = Math.max(1, Math.round(sr / 8000))
  const r = sr / dec
  const a0 = Math.max(0, Math.round(s * sr))
  const n = Math.floor((Math.min(x.length, Math.round(e * sr)) - a0) / dec)
  if (n <= 0) return 0
  const y = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let v = 0
    for (let k = 0; k < dec; k++) v += x[a0 + i * dec + k]
    y[i] = v / dec
  }
  const W = Math.round(0.03 * r)
  const lo = Math.floor(r / 380)
  const hi = Math.ceil(r / 65)
  const tons: number[] = []
  const c = new Float32Array(hi + 1)
  for (let a = 0; a + W + hi < n; a += Math.round(0.01 * r)) {
    let e0 = 0
    for (let i = 0; i < W; i++) e0 += y[a + i] * y[a + i]
    if (e0 / W < 1e-6) continue
    let best = 0
    for (let l = lo; l <= hi; l++) {
      let v = 0
      let el = 0
      for (let i = 0; i < W; i++) {
        v += y[a + i] * y[a + i + l]
        el += y[a + i + l] * y[a + i + l]
      }
      c[l] = v / Math.sqrt(e0 * el + 1e-12)
      if (c[l] > best) best = c[l]
    }
    if (best < 0.7) continue
    // o primeiro pico quase tão alto quanto o maior: o maior pode ser o dobro do período
    for (let l = lo + 1; l < hi; l++)
      if (c[l] > 0.88 * best && c[l] >= c[l - 1] && c[l] >= c[l + 1]) {
        tons.push(r / l)
        break
      }
  }
  return tons.length >= 3 ? meio(tons) : 0
}

/** Bandas de 1/3 de oitava onde o timbre é comparado. */
const BANDAS = Array.from({ length: 24 }, (_, i) => 100 * Math.pow(2, i / 3)).filter((f) => f < 20000)
const NF = 2048
/** Energia média por banda nos pedaços dados. */
function espectro(x: Float32Array, sr: number, ps: Tempo[]): Float64Array {
  const fft = new FFT(NF)
  const re = new Float32Array(NF)
  const im = new Float32Array(NF)
  const soma = new Float64Array(NF / 2)
  let m = 0
  for (const p of ps) {
    const b = Math.min(x.length, Math.round(p.e * sr))
    for (let a = Math.max(0, Math.round(p.s * sr)); a < b; a += NF / 2) {
      for (let i = 0; i < NF; i++) {
        re[i] = a + i < b ? x[a + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NF)) : 0
        im[i] = 0
      }
      fft.direta(re, im)
      for (let k = 0; k < NF / 2; k++) soma[k] += re[k] * re[k] + im[k] * im[k]
      m++
    }
  }
  return Float64Array.from(BANDAS, (f) => {
    const a = Math.max(1, Math.round((f / 1.122) * (NF / sr)))
    const b = Math.min(NF / 2 - 1, Math.max(a, Math.round(f * 1.122 * (NF / sr))))
    if (a >= NF / 2) return 0
    let s = 0
    for (let k = a; k <= b; k++) s += soma[k]
    return m ? s / (b - a + 1) / m : 0
  })
}

// ---------- mexer no som ----------

/** Filtra com um ganho (dB) por banda, sem atrasar nem mudar a fase. */
function filtrar(x: Float32Array, sr: number, ganhos: ArrayLike<number>): Float32Array {
  // o filtro: a resposta pedida, de volta ao tempo, com 1024 pontos em volta do centro
  const N = 4096
  const T = 1024
  const fft = new FFT(N)
  const hr = new Float32Array(N)
  const hi = new Float32Array(N)
  for (let k = 0; k <= N / 2; k++) {
    const f = Math.max(1, (k * sr) / N)
    const p = entre(Math.log2(f / BANDAS[0]) * 3, 0, BANDAS.length - 1)
    const j = Math.min(BANDAS.length - 2, Math.floor(p))
    const g = Math.pow(10, (ganhos[j] + (ganhos[j + 1] - ganhos[j]) * (p - j)) / 20)
    hr[k] = g
    if (k && k < N / 2) hr[N - k] = g
  }
  fft.inversa(hr, hi)
  const fr = new Float32Array(N)
  const fi = new Float32Array(N)
  for (let i = -T / 2; i <= T / 2; i++) fr[i + T / 2] = hr[(i + N) % N] * (0.5 + 0.5 * Math.cos((2 * Math.PI * i) / (T + 2)))
  fft.direta(fr, fi)
  const L = N - T
  const out = new Float32Array(x.length)
  const re = new Float32Array(N)
  const im = new Float32Array(N)
  for (let a = 0; a < x.length; a += L) {
    re.fill(0)
    im.fill(0)
    re.set(x.subarray(a, Math.min(x.length, a + L)))
    fft.direta(re, im)
    for (let k = 0; k < N; k++) {
      const r = re[k] * fr[k] - im[k] * fi[k]
      im[k] = re[k] * fi[k] + im[k] * fr[k]
      re[k] = r
    }
    fft.inversa(re, im)
    for (let i = 0; i < N; i++) {
      const j = a + i - T / 2
      if (j >= 0 && j < out.length) out[j] += re[i]
    }
  }
  return out
}

/** Lê x na posição p (entre duas amostras: curva de 4 pontos). */
function ler(x: Float32Array, p: number): number {
  const i = Math.floor(p)
  const f = p - i
  const b = x[i] ?? 0
  if (!f) return b
  const a = x[i - 1] ?? b
  const c = x[i + 1] ?? 0
  const d = x[i + 2] ?? c
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}
/** Toca x mais depressa (r > 1: mais curto e mais agudo) ou mais devagar. */
function acelerar(x: Float32Array, n: number): Float32Array {
  const out = new Float32Array(n)
  const k = n > 1 ? (x.length - 1) / (n - 1) : 0
  for (let i = 0; i < n; i++) out[i] = ler(x, i * k)
  return out
}

/**
 * Estica ou encolhe para `n` amostras sem mudar o tom (WSOLA): os quadros são repetidos ou pulados onde a onda se repete.
 * O começo e o fim ficam como em x.
 */
export function esticar(x: Float32Array, n: number, sr: number): Float32Array {
  const M = 2 * Math.round(0.0125 * sr)
  const H = M / 2
  // quase igual (ou curto demais para dividir): só anda um pouco mais depressa ou devagar, sem ninguém notar
  if (Math.abs(n / x.length - 1) < 0.006 || x.length < M * 2 || n < M * 2) return acelerar(x, n)
  const B = Math.round(0.009 * sr)
  const jan = Float32Array.from({ length: M }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / M))
  const out = new Float32Array(n)
  const peso = new Float32Array(n)
  const Q = Math.ceil((n - M) / H)
  const passo = (x.length - M) / Q
  const passoSai = (n - M) / Q
  let ant = 0
  let saiu = 0
  for (let q = 0; q <= Q; q++) {
    const o = Math.round(q * passoSai)
    const nom = Math.round(q * passo)
    let p = nom
    if (q && q < Q) {
      // o quadro que melhor continua o anterior
      const cont = ant + o - saiu
      let melhor = -Infinity
      const mede = (c: number, pulo: number) => {
        let v = 0
        let e = 1e-9
        for (let i = 0; i < M; i += pulo) {
          v += (x[cont + i] ?? 0) * x[c + i]
          e += x[c + i] * x[c + i]
        }
        return v / Math.sqrt(e)
      }
      const a = Math.max(0, nom - B)
      const b = Math.min(x.length - M, nom + B)
      for (let c = a; c <= b; c += 4) {
        const v = mede(c, 4)
        if (v > melhor) {
          melhor = v
          p = c
        }
      }
      const meioP = p
      melhor = -Infinity
      for (let c = Math.max(a, meioP - 4); c <= Math.min(b, meioP + 4); c++) {
        const v = mede(c, 2)
        if (v > melhor) {
          melhor = v
          p = c
        }
      }
    }
    for (let i = 0; i < M; i++) {
      // (nas pontas a janela não some: o som começa e termina inteiro)
      const w = (!q && i < H) || (q === Q && i >= H) ? 1 : jan[i]
      out[o + i] += x[p + i] * w
      peso[o + i] += w
    }
    ant = p
    saiu = o
  }
  for (let i = 0; i < n; i++) if (peso[i] > 1e-4) out[i] /= peso[i]
  return out
}

/** Ruído de fundo do tamanho pedido, feito dos pedaços mais quietos da gravação. */
function fundoDe(x: Float32Array, sr: number, nivel: Float32Array, limite: number, n: number): Float32Array {
  const out = new Float32Array(n)
  const J = Math.round(0.04 * sr)
  const M = Math.round(sr * PASSO)
  // onde cabe um pedaço inteiro de som quieto
  const q = Math.ceil(J / M)
  const onde: number[] = []
  for (let j = 0, ate = 0; j < nivel.length; j++) {
    ate = nivel[j] <= limite && nivel[j] > -110 ? ate + 1 : 0
    if (ate >= q && (j - q + 1) * M + J <= x.length) onde.push((j - q + 1) * M)
  }
  if (!onde.length) return out
  let s = 7
  const sorte = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
  for (let o = -J / 2; o < n; o += J / 2) {
    const a = onde[Math.floor(sorte() * onde.length)]
    for (let i = 0; i < J; i++) {
      const k = Math.round(o) + i
      // (os pedaços não têm relação um com o outro: o que se mantém é a energia)
      if (k >= 0 && k < n) out[k] += x[a + i] * Math.sin((Math.PI * (i + 0.5)) / J)
    }
  }
  return out
}

// ---------- as emendas ----------

/** Entre duas palavras: o melhor ponto para emendar. */
interface Junta {
  t: number
  /** O volume ali, em relação à fala (dB). */
  db: number
  /** A pausa em volta (a = b = t: não há pausa, a voz segue de uma palavra para a outra). */
  a: number
  b: number
}
interface Som {
  x: Float32Array
  sr: number
  nivel: Float32Array
  /** Volume da fala e do fundo (dB). */
  voz: number
  fundo: number
}
function ouvir(x: Float32Array, sr: number, ws: Tempo[]): Som {
  const nivel = nivelDe(x, sr)
  const dentro: number[] = []
  for (const w of ws) for (let j = Math.max(0, Math.round(w.s / PASSO)); j < Math.min(nivel.length, w.e / PASSO); j++) dentro.push(nivel[j])
  dentro.sort((a, b) => a - b)
  const tudo = [...nivel].filter((v) => v > -110).sort((a, b) => a - b)
  return { x, sr, nivel, voz: dentro[Math.floor(dentro.length * 0.75)] ?? -30, fundo: tudo[Math.floor(tudo.length * 0.04)] ?? -90 }
}
/** Abaixo disto é pausa. */
const silencio = (m: Som) => Math.min(m.voz - 18, Math.max(m.fundo + 9, m.voz - 34))

/** A emenda entre a palavra que termina em `ant` e a que começa em `prox` (sem uma delas: a borda da frase). */
function junta(m: Som, ant: Tempo | undefined, prox: Tempo | undefined): Junta {
  const n = m.nivel.length
  const fim = ant ? ant.e : prox!.s - 0.15
  const ini = prox ? prox.s : ant!.e + 0.15
  const [p, q] = fim < ini ? [fim, ini] : [ini, fim]
  const a = Math.max(0, Math.ceil(Math.max(p - 0.07, ant ? (ant.s + ant.e) / 2 : 0) / PASSO))
  const b = Math.min(n - 1, Math.floor(Math.min(q + 0.07, prox ? (prox.s + prox.e) / 2 : Infinity) / PASSO))
  let k = entre(Math.round((p + q) / 2 / PASSO), 0, n - 1)
  let melhor = Infinity
  for (let j = a; j <= b; j++) {
    const t = j * PASSO
    const v = m.nivel[j] + 140 * Math.max(0, p - t, t - q)
    if (v < melhor) {
      melhor = v
      k = j
    }
  }
  const quieto = silencio(m)
  let i = k
  let j = k
  if (m.nivel[k] < quieto) {
    const l0 = ant ? Math.round((ant.s + ant.e) / 2 / PASSO) : 0
    const l1 = prox ? Math.round((prox.s + prox.e) / 2 / PASSO) : n - 1
    while (i > l0 && m.nivel[i - 1] < quieto) i--
    while (j < l1 && m.nivel[j + 1] < quieto) j++
  }
  return { t: (k + 0.5) * PASSO, db: m.nivel[k] - m.voz, a: i * PASSO, b: (j + 1) * PASSO }
}
/** Uma pausa de verdade (e não só o instante fechado de um "p" ou de um "t"). */
const PAUSA = 0.09
const temPausa = (j: Junta) => j.b - j.a >= PAUSA

// ---------- o encaixe ----------

export interface PedidoEncaixe {
  sr: number
  /** A gravação em volta da frase (um canal). */
  orig: Float32Array
  /** As palavras da frase na gravação (tempos dentro de `orig`). */
  palavras: Tempo[]
  /** As que dão lugar às novas (da primeira à última). */
  de: number
  ate: number
  /** Até onde a troca pode crescer: as palavras vizinhas ligadas a elas sem nenhum corte no meio. */
  min: number
  max: number
  /** A frase falada pela IA e as palavras dela: as mesmas, com `novas` palavras no lugar das trocadas. */
  fala: Float32Array
  ditas: Tempo[]
  novas: number
}
export interface Encaixe {
  /** Onde começa em `orig` (amostras). */
  ini: number
  voz: Float32Array
  /** O ruído de fundo da gravação, embaixo da voz nova. */
  fundo: Float32Array
  /** Quanto dura a passagem em cada ponta (amostras). */
  entra: number
  sai: number
  /** As palavras da gravação que saíram (as pedidas e as vizinhas que foram junto). */
  de: number
  ate: number
  /** O tempo das palavras que entraram no lugar delas, em `orig`. */
  palavras: Tempo[]
  /** Quanto menor, melhor ficou: serve para comparar as versões. */
  custo: number
  /** O que foi feito, para conferir. */
  conta: { estica: number; tom: number; ganho: number; juntas: [number, number]; pausas: [boolean, boolean] }
}

const q2 = (v: number) => v * v
/** Passagem de um som para o outro: no meio da voz e numa pausa (s). */
const CRUZA = 0.01
const CRUZA_PAUSA = 0.02
/** O menor silêncio entre a palavra nova e a vizinha, quando havia uma pausa, e o que se tenta deixar (s). */
const RESPIRO = 0.05
const PAUSA_BOA = 0.22

/** Quanto o som de `y` em volta de `b` se parece com o de `x` em volta de `a`: acha o ajuste (amostras) que melhor emenda. */
function emendar(x: Float32Array, a: number, y: Float32Array, b: number, n: number, sr: number): number {
  const L = Math.round(0.005 * sr)
  let melhor = 0.35
  let d = 0
  for (let k = -L; k <= L; k += 2) {
    let v = 0
    let ex = 1e-9
    let ey = 1e-9
    for (let i = -n; i < n; i += 2) {
      const p = x[a + i] ?? 0
      const q = y[b + k + i] ?? 0
      v += p * q
      ex += p * p
      ey += q * q
    }
    const c = v / Math.sqrt(ex * ey)
    if (c > melhor) {
      melhor = c
      d = k
    }
  }
  return d
}

/** O maior pico (linear) do som das palavras. */
function picoDe(x: Float32Array, sr: number, ws: Tempo[]): number {
  let m = 0
  for (const w of ws) for (let i = Math.max(0, Math.round(w.s * sr)); i < Math.min(x.length, w.e * sr); i++) m = Math.max(m, Math.abs(x[i]))
  return m
}
/** O som com `g` dB a mais, sem nenhum pico passar de `teto` (linear). */
function comTeto(x: Float32Array, sr: number, g: number, teto: number): Float32Array {
  const lim = new Limitador(sr, 20 * Math.log10(teto))
  const k = Math.pow(10, g / 20)
  const out = new Float32Array(x.length)
  for (let i = 0; i < x.length + lim.atraso; i++) {
    const v = i < x.length ? x[i] * k : 0
    lim.passar(v, v)
    if (i >= lim.atraso) out[i - lim.atraso] = lim.saiL
  }
  return out
}

/** Deixa a fala da IA com o volume, o timbre e o tom da gravação, medidos nas palavras que as duas têm. */
function aproximar(p: PedidoEncaixe) {
  const { sr, orig, palavras, ditas, de, ate, novas } = p
  const pares = palavras.flatMap((w, i) => {
    if (i >= de && i <= ate) return []
    const d = ditas[i < de ? i : i - (ate - de + 1) + novas]
    return d ? [{ o: w, d, longe: i < de ? de - i : i - ate }] : []
  })
  const om = ouvir(orig, sr, palavras)
  let fala = p.fala
  let tempos = ditas
  let tom = 1
  let outroTom = 0
  let ganho = 0
  if (pares.length) {
    // tom: o das palavras mais perto da troca
    const perto = pares.filter((x) => x.longe <= 3)
    const tons = perto.flatMap(({ o, d }) => {
      const a = tomDe(orig, sr, o.s - 0.02, o.e + 0.02)
      const b = tomDe(fala, sr, d.s - 0.02, d.e + 0.02)
      return a && b ? [a / b] : []
    })
    if (tons.length) tom = entre(meio(tons), 0.93, 1.075)
    if (Math.abs(tom - 1) > 0.012) {
      fala = acelerar(fala, Math.round(fala.length / tom))
      tempos = ditas.map((w) => ({ s: w.s / tom, e: w.e / tom }))
    } else tom = 1
    // a IA às vezes lê com mais ênfase: quanto o tom das mesmas palavras ainda fica longe (semitons)
    if (tons.length) outroTom = tons.reduce((s, r) => s + Math.min(5, Math.abs(12 * Math.log2(r / tom))), 0) / tons.length
    const ds = pares.map((x) => ({ s: x.d.s / tom, e: x.d.e / tom }))
    // timbre: a diferença média entre as duas falas, banda por banda (sem contar o ruído da gravação)
    const eo = espectro(orig, sr, pares.map((x) => x.o))
    const ef = espectro(fala, sr, ds)
    const quietos: Tempo[] = []
    for (let j = 0, i0 = -1; j <= om.nivel.length; j++) {
      const q = j < om.nivel.length && om.nivel[j] <= om.fundo + 6
      if (q && i0 < 0) i0 = j
      if (!q && i0 >= 0) {
        if ((j - i0) * PASSO >= 0.045) quietos.push({ s: i0 * PASSO, e: j * PASSO })
        i0 = -1
      }
    }
    const er = quietos.length ? espectro(orig, sr, quietos) : new Float64Array(BANDAS.length)
    const cru = BANDAS.map((_, k) => {
      const v = Math.max(eo[k] - er[k], eo[k] * 0.05)
      return ef[k] > 0 && eo[k] > er[k] * 2 ? db(v) - db(ef[k]) : NaN
    })
    // (onde só há ruído, vale a banda de baixo)
    const cheio = cru.map((v, k) => {
      for (let i = k; i >= 0; i--) if (!isNaN(cru[i])) return isNaN(v) ? cru[i] : v
      return cru.find((x) => !isNaN(x)) ?? 0
    })
    const liso = cheio.map((v, k) => (cheio[Math.max(0, k - 1)] + 2 * v + cheio[Math.min(cheio.length - 1, k + 1)]) / 4)
    const base = meio(liso.slice(3, 17))
    const curva = liso.map((v) => entre(v - base, -30, 9))
    fala = filtrar(fala, sr, curva)
    // volume: o das palavras vizinhas (as mais perto contam mais)
    const forte = (m: Float32Array, w: Tempo) => {
      let e = 0
      let n = 0
      for (let j = Math.max(0, Math.round(w.s / PASSO)); j < Math.min(m.length, w.e / PASSO); j++, n++) e += Math.pow(10, m[j] / 10)
      return db(n ? e / n : 0)
    }
    const falta = (x: Float32Array) => {
      const nf = nivelDe(x, sr)
      const v = meio(
        pares.flatMap(({ o, longe }, k) => {
          const d = forte(om.nivel, o) - forte(nf, ds[k])
          return Array.from({ length: longe <= 2 ? 3 : longe <= 5 ? 2 : 1 }, () => d)
        }),
      )
      return isFinite(v) ? v : 0
    }
    ganho = falta(fala)
    // os picos também são os da gravação: ela costuma vir comprimida, e a voz da IA, no mesmo volume, estouraria
    const teto = Math.min(0.97, picoDe(orig, sr, palavras))
    if (teto > 0) {
      const crua = fala
      const livre = ganho
      for (let v = 0; v < 4; v++) {
        fala = comTeto(crua, sr, ganho, teto)
        const f = falta(fala)
        if (Math.abs(f) < 0.25 || ganho + f > livre + 8) break
        ganho += f
      }
    }
  }
  // ritmo: quanto a gravação é mais lenta (> 1) ou mais rápida que a fala da IA
  const ritmos = pares.filter((x) => x.longe <= 6).map(({ o, d }) => ((o.e - o.s) * tom) / Math.max(0.03, d.e - d.s))
  return { om, fala, ditas: tempos, tom, outroTom, ganho, ritmo: ritmos.length ? entre(meio(ritmos), 0.82, 1.2) : 1 }
}

// ---------- as duas falas, som a som ----------

const NB = 1024
/** Como o som é, a cada 5 ms: o volume (dB) em 18 faixas da voz, sem descer abaixo do que se ouve. */
function retrato(m: Som, s: number, e: number): { i0: number; v: Float32Array[] } {
  const { x, sr } = m
  const fft = new FFT(NB)
  const re = new Float32Array(NB)
  const im = new Float32Array(NB)
  const i0 = Math.max(0, Math.round(s / PASSO))
  const n = Math.max(0, Math.min(m.nivel.length - 1, Math.round(e / PASSO)) - i0 + 1)
  const lim = Array.from({ length: 19 }, (_, k) => Math.round((110 * Math.pow(2, k / 3) * NB) / sr))
  const v: Float32Array[] = []
  for (let q = 0; q < n; q++) {
    const a = Math.round((i0 + q + 0.5) * PASSO * sr) - NB / 2
    for (let i = 0; i < NB; i++) {
      re[i] = (x[a + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / NB))
      im[i] = 0
    }
    fft.direta(re, im)
    v.push(
      Float32Array.from({ length: 18 }, (_, k) => {
        let t = 0
        const b = Math.max(lim[k] + 1, lim[k + 1])
        for (let j = lim[k]; j < b; j++) t += re[j] * re[j] + im[j] * im[j]
        // (a janela tira 4,3 dB; cada faixa fica perto do volume dela na voz inteira)
        return Math.max(m.voz - 48, db(t / (NB * NB * 0.19)))
      }),
    )
  }
  // o timbre que ainda sobra de diferença sai com a média de cada faixa
  if (n)
    for (let k = 0; k < 18; k++) {
      const media = v.reduce((t, c) => t + c[k], 0) / n
      for (const c of v) c[k] -= media
    }
  return { i0, v }
}
/**
 * O caminho que casa as mesmas palavras nas duas falas (cada quadro da gravação com o da IA). Do lado da troca o fim é
 * livre: ali o som já muda por causa da palavra ao lado.
 */
function casar(a: Float32Array[], b: Float32Array[], livre: 'fim' | 'comeco'): { i: number; j: number; d: number }[] {
  if (livre === 'comeco') {
    const c = casar(a.slice().reverse(), b.slice().reverse(), 'fim')
    return c.map((p) => ({ i: a.length - 1 - p.i, j: b.length - 1 - p.j, d: p.d })).reverse()
  }
  const n = a.length
  const m = b.length
  if (n < 4 || m < 4) return []
  const dist = new Float32Array(n * m)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      let t = 0
      for (let k = 0; k < 18; k++) t += q2(a[i][k] - b[j][k])
      dist[i * m + j] = Math.sqrt(t / 18)
    }
  const ac = new Float32Array(n * m)
  const de = new Uint8Array(n * m)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const o = i * m + j
      if (!o) {
        ac[o] = dist[o]
        continue
      }
      // (andar só numa das duas custa um pouco: sem isso, um som comprido casa com um instante)
      const x = i && j ? ac[o - m - 1] + dist[o] * 1.6 : Infinity
      const y = i ? ac[o - m] + dist[o] + 1.2 : Infinity
      const z = j ? ac[o - 1] + dist[o] + 1.2 : Infinity
      ac[o] = Math.min(x, y, z)
      de[o] = x <= y && x <= z ? 0 : y <= z ? 1 : 2
    }
  const solto = 14
  let fim = n * m - 1
  const nota = (o: number) => ac[o] / (Math.floor(o / m) + (o % m) + 2)
  for (let k = 1; k <= solto; k++) {
    if (n - 1 - k > n / 2 && nota((n - k) * m - 1) < nota(fim)) fim = (n - k) * m - 1
    if (m - 1 - k > m / 2 && nota(n * m - 1 - k) < nota(fim)) fim = n * m - 1 - k
  }
  const out: { i: number; j: number; d: number }[] = []
  for (let o = fim; ; ) {
    out.push({ i: Math.floor(o / m), j: o % m, d: dist[o] })
    if (!o) break
    o -= de[o] === 0 ? m + 1 : de[o] === 1 ? m : 1
  }
  return out.reverse()
}
/** O tom (Hz) a cada 10 ms. */
function tons(m: Som, s: number, e: number): (t: number) => number {
  const v = new Map<number, number>()
  return (t) => {
    if (t < s || t > e) return 0
    const k = Math.round(t / 0.01)
    let x = v.get(k)
    if (x == null) v.set(k, (x = tomDe(m.x, m.sr, k * 0.01 - 0.035, k * 0.01 + 0.035)))
    return x
  }
}

/** Um lugar para emendar: onde fica na gravação (`o`) e na fala da IA (`f`), e quanto a emenda aparece. */
interface Borda {
  o: number
  f: number
  custo: number
  /** Numa pausa: ela vai de `a` a `b` na gravação, e a palavra nova pode andar dentro dela. */
  pausa: { a: number; b: number } | null
  db: number
}

/** Onde dá para emendar de um lado da troca (−1 = antes, 1 = depois). */
function bordas(lado: -1 | 1, om: Som, fm: Som, p: PedidoEncaixe, ditas: Tempo[], dita: (i: number) => number): Borda[] {
  const { palavras, de, ate, novas } = p
  const k = lado < 0 ? de : ate
  const kd = lado < 0 ? de : de + novas - 1
  const lim = lado < 0 ? Math.max(p.min, de - 4) : Math.min(p.max, ate + 4)
  const out: Borda[] = []
  /** O que se perde da gravação ao começar (ou terminar) mais longe da palavra trocada. */
  const longe = (t: number) => 1.5 * Math.max(0, lado < 0 ? palavras[de].s - t : t - palavras[ate].e)
  // as pausas entre as palavras
  for (let i = k; lado < 0 ? i >= lim : i <= lim; i += lado) {
    const o = lado < 0 ? junta(om, palavras[i - 1], palavras[i]) : junta(om, palavras[i], palavras[i + 1])
    const d = i === k ? kd : dita(i)
    const f = lado < 0 ? junta(fm, ditas[d - 1], ditas[d]) : junta(fm, ditas[d], ditas[d + 1])
    const pf = temPausa(f)
    const po = temPausa(o)
    // (na ponta permitida, sem pausa, a emenda é ali mesmo)
    if (!po && i !== lim) continue
    const uf = !pf ? f.t : lado < 0 ? f.b - 0.012 : f.a + 0.02
    const v = Math.max(o.db, pf ? -99 : f.db)
    out.push({
      o: o.t,
      f: uf,
      db: v,
      pausa: po ? { a: o.a, b: o.b } : null,
      custo: longe(lado < 0 ? o.b : o.a) + (po ? 0 : 0.6 + 1.2 * q2(entre((v + 26) / 16, 0, 1.6))),
    })
  }
  // no meio do som das palavras vizinhas, que são as mesmas nas duas falas: onde elas mais se parecem e a voz está mais baixa
  if (lim !== k) {
    const [ro, rf] =
      lado < 0
        ? [{ s: palavras[lim].s - 0.03, e: palavras[de - 1].e + 0.05 }, { s: ditas[dita(lim)].s - 0.03, e: ditas[de - 1].e + 0.05 }]
        : [{ s: palavras[ate + 1].s - 0.05, e: palavras[lim].e + 0.03 }, { s: ditas[de + novas].s - 0.05, e: ditas[dita(lim)].e + 0.03 }]
    const a = retrato(om, ro.s, ro.e)
    const b = retrato(fm, rf.s, rf.e)
    const c = casar(a.v, b.v, lado < 0 ? 'fim' : 'comeco')
    const to = tons(om, ro.s, ro.e)
    const tf = tons(fm, rf.s, rf.e)
    c.forEach((x, q) => {
      const o = (a.i0 + x.i + 0.5) * PASSO
      const f = (b.i0 + x.j + 0.5) * PASSO
      if (lado < 0 ? o > palavras[de].s + 0.02 : o < palavras[ate].e - 0.02) return
      const v = Math.max(om.nivel[a.i0 + x.i] - om.voz, fm.nivel[b.i0 + x.j] - fm.voz)
      const alto = q2(entre((v + 26) / 16, 0, 1.6))
      let d = 0
      let n = 0
      for (let r = Math.max(0, q - 3); r <= Math.min(c.length - 1, q + 3); r++, n++) d += c[r].d
      let custo = longe(o) + 0.15 + alto * (0.35 + q2(d / n / 6.5))
      if (alto > 0.2 && custo < 4) {
        const h = to(o)
        const g = tf(f)
        if (h && g) custo += alto * q2((12 * Math.log2(g / h)) / 3)
      }
      out.push({ o, f, custo, pausa: null, db: v })
    })
  }
  return out.sort((x, y) => x.custo - y.custo).slice(0, 60)
}

/** Encaixa a palavra nova na gravação, do melhor jeito que achar. */
export function encaixar(p: PedidoEncaixe): Encaixe {
  const { sr, orig, palavras, de, ate, novas } = p
  const { om, fala, ditas, tom, outroTom, ganho, ritmo } = aproximar(p)
  const fm = ouvir(fala, sr, ditas)
  /** Nas palavras da IA: a que corresponde à palavra i da gravação (fora das trocadas). */
  const dita = (i: number) => (i < de ? i : i - (ate - de + 1) + novas)
  const durO = orig.length / sr
  interface Plano {
    custo: number
    b0: Borda
    b1: Borda
    /** Quanto a fala nova vai durar, onde ela começa e o que é trocado na gravação (s). */
    dura: number
    em: number
    z0: number
    z1: number
  }
  let plano: Plano | null = null
  const antesDela = bordas(-1, om, fm, p, ditas, dita)
  const depoisDela = bordas(1, om, fm, p, ditas, dita)
  for (const b0 of antesDela)
    for (const b1 of depoisDela) {
      if (plano && b0.custo + b1.custo >= plano.custo) break
      const L = b1.f - b0.f
      const p0 = b0.pausa
      const p1 = b1.pausa
      // (na pausa, a troca vai de uma palavra vizinha até a outra; sem pausa, de emenda a emenda)
      const z0 = Math.max(0.03, p0 ? p0.a + 0.015 : b0.o)
      const z1 = Math.min(durO - 0.03, p1 ? p1.b - 0.015 : b1.o)
      if (L < 0.05 || z1 - z0 < 0.05) continue
      const natural = L * ritmo
      const livre = z1 - z0 - (p0 ? RESPIRO * 0.5 : 0)
      // a palavra maior entra na pausa seguinte, mas sem acabar com ela: antes disso, ela anda um pouco mais depressa
      const boa = p1 ? Math.min(PAUSA_BOA, (p1.b - p1.a) * 0.6) : 0
      const dura = p0 || p1 ? Math.max(0.05, Math.min(natural, Math.max(livre - boa, natural * 0.9), livre - (p1 ? RESPIRO : 0))) : z1 - z0
      const falta = p1 ? Math.max(0, boa - (livre - dura)) : 0
      const em = !p0 ? z0 : !p1 ? z1 - dura : entre(p0.b - 0.012, z0 + 0.01, Math.max(z0 + 0.01, z1 - RESPIRO - dura))
      // o silêncio que sobra (ou falta) onde a palavra antiga ficava
      const sobra = p1 ? Math.abs(p1.a - em - dura) : p0 ? Math.abs(p0.b - em) : 0
      const custo =
        b0.custo + b1.custo + q2(Math.max(0, Math.abs(Math.log(dura / L)) - 0.07) / 0.12) + q2(Math.log(dura / natural) / 0.22) + q2(Math.max(0, sobra - 0.12) / 0.3) + q2(falta / 0.15)
      if (!plano || custo < plano.custo) plano = { custo, b0, b1, dura, em, z0, z1 }
    }
  if (!plano) throw new Error('Não deu para encaixar a palavra nesta frase.')
  const { b0, b1, dura, em, z0, z1 } = plano
  const p0 = !!b0.pausa
  const p1 = !!b1.pausa
  const am = (t: number) => Math.round(t * sr)
  const c0 = am(p0 ? CRUZA_PAUSA : CRUZA)
  const c1 = am(p1 ? CRUZA_PAUSA : CRUZA)
  const ini = am(z0) - (c0 >> 1)
  const N = am(z1) + (c1 >> 1) - ini
  // na emenda sem pausa, as duas ondas se encontram no mesmo ponto do ciclo
  let i0 = am(b0.f)
  let i1 = am(b1.f)
  const M = am(0.008)
  if (!p0) i0 += emendar(orig, am(z0), fala, i0, M, sr)
  if (!p1) i1 += emendar(orig, am(z1), fala, i1, M, sr)
  // o pedaço, com um pouco a mais nas pontas para a passagem
  const antes = p0 ? am(0.006) : c0 >> 1
  const depois = p1 ? am(0.012) : c1 >> 1
  const seg = new Float32Array(Math.max(1, i1 - i0 + antes + depois))
  for (let i = 0; i < seg.length; i++) seg[i] = fala[i0 - antes + i] ?? 0
  const n = am(dura) + antes + depois
  const som = esticar(seg, n, sr)
  if (p0) for (let i = 0; i < antes; i++) som[i] *= i / antes
  if (p1) for (let i = 0; i < depois; i++) som[n - 1 - i] *= i / depois
  const voz = new Float32Array(N)
  const o = am(em) - antes - ini
  for (let i = 0; i < n; i++) if (o + i >= 0 && o + i < N) voz[o + i] = som[i]
  // as palavras que ficaram com o som novo (as das pontas, às vezes só um pedaço)
  const u0 = b0.f
  const u1 = b1.f
  const k = dura / (u1 - u0)
  const ultima = de + novas - 1
  let w0 = de
  let w1 = ultima
  while (w0 > 0 && ditas[w0 - 1].e > u0 + 0.02) w0--
  while (w1 < ditas.length - 1 && ditas[w1 + 1].s < u1 - 0.02) w1++
  const antiga = (i: number) => (i < de ? i : i > ultima ? i - novas + (ate - de + 1) : -1)
  const tempos: Tempo[] = []
  for (let i = w0; i <= w1; i++) {
    const w = ditas[i]
    const g = palavras[antiga(i)]
    // (numa pausa, a palavra da ponta é inteira do som novo: vai de onde ele começa até onde termina)
    const s = p0 && i === w0 ? em : g && w.s < u0 - 0.02 ? g.s : entre(em + (w.s - u0) * k, z0, z1)
    const e = p1 && i === w1 ? em + dura : g && w.e > u1 + 0.02 ? g.e : entre(em + (w.e - u0) * k, s + 0.02, Math.max(s + 0.02, z1))
    tempos.push({ s, e })
  }
  const nv = nivelDe(voz, sr)
  const quieto = silencio(om)
  const quadro = (t: number) => entre(Math.floor((t - ini / sr) / PASSO), 0, nv.length - 1)
  // o tempo das letras às vezes deixa de fora um pedaço do som: entre duas palavras, cada uma vai até a pausa do meio
  for (let i = 1; i < tempos.length; i++) {
    const a = tempos[i - 1]
    const b = tempos[i]
    if (b.s - a.e < 0.03) continue
    const j = quadro(a.e)
    const k = quadro(b.s)
    let m = j
    for (let q = j; q <= k; q++) if (nv[q] < nv[m]) m = q
    let x = m
    let y = m
    while (x > j && nv[x - 1] < quieto) x--
    while (y < k && nv[y + 1] < quieto) y++
    a.e = entre(ini / sr + x * PASSO, a.e, b.s)
    b.s = entre(ini / sr + (y + 1) * PASSO, a.e, b.s)
  }
  // e sem o silêncio que sobrou nas pontas: ele contaria como fala
  if (p0) {
    const w = tempos[0]
    let j = quadro(w.s)
    while (j < quadro(w.e) && nv[j] < quieto) j++
    w.s = entre(ini / sr + j * PASSO - 0.02, w.s, w.e - 0.02)
  }
  if (p1) {
    const w = tempos[tempos.length - 1]
    let j = quadro(w.e)
    while (j > quadro(w.s) && nv[j] < quieto) j--
    w.e = entre(ini / sr + (j + 1) * PASSO + 0.02, w.s + 0.02, w.e)
  }
  return {
    ini,
    voz,
    fundo: fundoDe(orig, sr, om.nivel, om.fundo + 6, N),
    entra: c0,
    sai: c1,
    de: w0 < de ? w0 : de,
    ate: w1 > ultima ? antiga(w1) : ate,
    palavras: tempos,
    // (entre as versões, sai na frente a que lê mais como a gravação)
    custo: plano.custo + q2(outroTom / 3),
    conta: { estica: k, tom, ganho, juntas: [b0.db, b1.db], pausas: [p0, p1] },
  }
}
