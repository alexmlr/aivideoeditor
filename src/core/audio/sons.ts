// A trilha e os efeitos sonoros criados pela IA ("Trilha e efeitos", no Tratamento de áudio): onde cada um toca no vídeo
// editado e com que volume. A prévia, o MP4 e os WAVs do XML usam as contas daqui, e por isso soam iguais.
//   trilha: do começo ao fim do vídeo. Se for mais curta que ele, repete, com uma volta passando para a outra. O volume é
//           contado a partir do da voz, e sobe quando ninguém fala.
//   efeito: preso a um ponto de uma parte do vídeo. Se o ponto for cortado, toca no começo do próximo trecho mantido.
import { fonteDe } from '../partes'
import { ed2src, src2ed } from '../trechos'
import type { Fonte, Intervalo } from '../tipos'
import { FFT } from './fft'
import { energiaK, lufs } from './medir'

export interface SomExtra {
  id: string
  tipo: 'trilha' | 'efeito'
  /** O áudio (fica na memória, em editor/sonsVideo.ts). */
  som: string
  nome: string
  /** Volume (dB) a partir do da voz. */
  vol: number
  /** Trilha: sobe quando ninguém fala (sem o campo: sobe). */
  sobe?: boolean
  /** Efeito: a parte (arquivo) em que ele está e o ponto dela em que ele entra (s). */
  fonte?: number
  t?: number
}

/** Volume a partir do da voz (dB): até onde o controle vai e como o som entra. */
export const VOL_SOM = {
  trilha: { min: -30, max: -6, padrao: -18 },
  efeito: { min: -24, max: 6, padrao: -6 },
}
/** Quanto a trilha sobe quando ninguém fala (dB). */
export const SOBE = 8
/** Pausa menor que isto não levanta a trilha (s). */
const PAUSA = 1.4
/** Depois da última palavra: a espera e a subida; antes da próxima, a descida (s). */
const ESPERA = 0.2
const SUBIDA = 0.9
const DESCIDA = 0.35
/** Entrada e saída da trilha (s), menores num vídeo curto. */
const ENTRA = 0.5
const SAI = 2.5
/** A passagem de uma volta da trilha para a seguinte (s). */
const PASSAGEM = 3
/** Faltando só isto para o fim do vídeo, a trilha não repete: acaba sozinha (s). */
const SOBRA = 1.5
/** Nenhum som sozinho passa deste pico. */
const PICO = { trilha: 0.9, efeito: 0.7 }

export const dB = (x: number) => Math.pow(10, x / 20)
const de0a1 = (x: number) => Math.max(0, Math.min(1, x))
const suave = (x: number) => x * x * (3 - 2 * x)

/** Um som pronto para entrar no vídeo. */
export interface SomPronto {
  l: Float32Array
  r: Float32Array
  /** O volume dele: o da música inteira ou o do pedaço mais forte do efeito. */
  lufs: number
  pico: number
  /** Música: até onde ela está cheia (amostras). É perto dali que ela volta ao começo quando precisa repetir. */
  cheia: number
}

/** Tira o silêncio das pontas e mede o volume. */
export function prepararSom(l: Float32Array, r: Float32Array, sr: number, tipo: SomExtra['tipo']): SomPronto {
  const total = Math.min(l.length, r.length)
  const alto = (i: number) => Math.max(Math.abs(l[i]), Math.abs(r[i]))
  let pico = 0
  for (let i = 0; i < total; i++) pico = Math.max(pico, alto(i))
  if (!(pico > 1e-3)) throw new Error('O som veio vazio. Tente de novo ou mude a descrição.')
  const min = pico * 0.006
  let a = 0
  while (alto(a) < min) a++
  let b = total
  while (alto(b - 1) < min) b--
  a = Math.max(0, a - Math.round(0.004 * sr))
  b = Math.min(total, b + Math.round(0.03 * sr))
  const L = l.slice(a, b)
  const R = r.slice(a, b)
  const n = b - a
  // pontas sem estalo
  const borda = Math.min(Math.round(0.004 * sr), n >> 2)
  for (let i = 0; i < borda; i++) {
    const w = (i + 0.5) / borda
    L[i] *= w
    R[i] *= w
    L[n - 1 - i] *= w
    R[n - 1 - i] *= w
  }
  // (o som mais curto que a janela da medida ganha silêncio depois dele só na conta)
  const medir = (x: Float32Array) => {
    if (n >= 0.4 * sr) return energiaK(x, sr)
    const y = new Float32Array(Math.round(0.4 * sr))
    y.set(x)
    return energiaK(y, sr)
  }
  const el = medir(L)
  const er = medir(R)
  const en = el.map((v, i) => (v + er[i]) / 2)
  let vol = lufs(en)
  if (tipo === 'efeito') for (let i = 0; i + 4 <= en.length; i++) vol = Math.max(vol, lufs(en, i, i + 4))
  let cheia = n
  if (tipo === 'trilha') {
    // o fim que vai sumindo fica fora da volta
    let j = en.length - 1
    while (j > 0 && lufs(en, j, j + 1) < vol - 12) j--
    const ate = Math.min(n, Math.round((j + 1) * 0.1 * sr))
    if (ate > n * 0.6) cheia = ate
  }
  return { l: L, r: R, lufs: isFinite(vol) ? vol : -70, pico, cheia }
}

// ---------- a trilha repetida ----------
/** Uma volta da trilha e a passagem no fim dela (amostras). */
export interface Volta {
  n: number
  x: number
}
const passagemDe = (n: number, sr: number) => Math.round(Math.min(PASSAGEM * sr, n / 4))
const voltas = new WeakMap<Float32Array, Volta>()
/** Como a trilha repete num vídeo de `dur` segundos (null = uma vez basta). */
export function voltaDa(som: Pick<SomPronto, 'l' | 'r' | 'cheia'>, sr: number, dur: number): Volta | null {
  if (dur * sr <= som.l.length + SOBRA * sr) return null
  let v = voltas.get(som.l)
  if (!v) voltas.set(som.l, (v = noCompasso(som, sr)))
  return v
}

/** Até quanto antes do fim (s) a volta pode cair, para o ritmo bater. */
const RECUO = 8
/**
 * Onde a música volta ao começo: perto do fim, o ponto em que os últimos segundos mais se parecem com os primeiros. Ali as
 * batidas das duas voltas caem juntas e o acorde é o mesmo; em outro ponto, uma tropeça na outra durante a passagem.
 */
function noCompasso({ l, r, cheia }: Pick<SomPronto, 'l' | 'r' | 'cheia'>, sr: number): Volta {
  const H = Math.round(0.01 * sr)
  const recuo = Math.min(RECUO * sr, cheia * 0.3)
  const maior = passagemDe(cheia, sr)
  if (maior < 0.5 * sr) return { n: cheia, x: maior }
  // o retrato do começo e o do fim: a cada 10 ms, o volume em 36 faixas (110 Hz a 7 kHz)
  const ini = Math.max(0, Math.floor((cheia - recuo - maior) / H) * H)
  const comeco = retrato(l, r, sr, 0, maior, H)
  const final = retrato(l, r, sr, ini, cheia, H)
  const tudo = [...comeco, ...final]
  const max = tudo.reduce((m, v) => v.reduce((x, y) => Math.max(x, y), m), 1e-9)
  const media = new Float64Array(FAIXAS)
  for (const v of tudo) for (let b = 0; b < FAIXAS; b++) media[b] += (v[b] = 10 * Math.log10(v[b] + max * 1e-5)) / tudo.length
  for (const v of tudo) for (let b = 0; b < FAIXAS; b++) v[b] -= media[b]
  const notas: number[] = []
  for (let m = cheia; m >= cheia - recuo; m -= H) {
    const x = passagemDe(m, sr)
    const k0 = Math.round((m - x - ini) / H)
    const K = Math.min(Math.floor(x / H), final.length - k0)
    // (o que mal varia, como uma nota parada, não conta como parecido)
    let aa = K * FAIXAS * 0.25
    let bb = aa
    let ab = 0
    for (let k = 0; k < K; k++) {
      const a = final[k0 + k]
      const b = comeco[k]
      for (let f = 0; f < FAIXAS; f++) {
        ab += a[f] * b[f]
        aa += a[f] * a[f]
        bb += b[f] * b[f]
      }
    }
    notas.push(ab / Math.sqrt(aa * bb) - (0.012 * (cheia - m)) / sr)
  }
  // (só um pico serve: na beirada da procura, as batidas ainda podem estar chegando perto)
  let q = -1
  notas.forEach((v, i) => {
    if (v > 0.25 && v >= notas[i - 1] && v >= notas[i + 1] && (q < 0 || v > notas[q])) q = i
  })
  if (q < 0) return { n: cheia, x: maior }
  const n = cheia - q * H
  // e, em volta dele, o milésimo de segundo em que os ataques das notas caem juntos
  const x = passagemDe(n, sr)
  const ms = Math.round(sr / 1000)
  const F = 25
  const a = ataques(l, r, sr, n - x - F * ms, n + F * ms)
  const b = ataques(l, r, sr, 0, x)
  let d = 0
  let alto = 0
  for (let k = -F; k <= F; k++) {
    let v = 0
    for (let j = 0; j < b.length; j++) v += (a[j + k + F] ?? 0) * b[j]
    if (v > alto * 1.001) {
      alto = v
      d = k
    }
  }
  return { n: Math.min(cheia, n + d * ms), x }
}
const FAIXAS = 36
/** A energia em cada faixa, um quadro a cada H amostras. */
function retrato(l: Float32Array, r: Float32Array, sr: number, de: number, ate: number, H: number): Float32Array[] {
  // (metade das amostras basta para ir até 7 kHz)
  const D = sr >= 32000 ? 2 : 1
  const N = 1024
  const fft = new FFT(N)
  const re = new Float32Array(N)
  const im = new Float32Array(N)
  const jan = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))
  const lim = Array.from({ length: FAIXAS + 1 }, (_, k) => Math.round((110 * Math.pow(2, k / 6) * N * D) / sr))
  const out: Float32Array[] = []
  for (let c = de; c < ate; c += H) {
    for (let i = 0, j = c - (N * D) / 2; i < N; i++, j += D) {
      const v = D > 1 ? (l[j] ?? 0) + (r[j] ?? 0) + (l[j + 1] ?? 0) + (r[j + 1] ?? 0) : (l[j] ?? 0) + (r[j] ?? 0)
      re[i] = v * jan[i]
      im[i] = 0
    }
    fft.direta(re, im)
    out.push(
      Float32Array.from({ length: FAIXAS }, (_, k) => {
        const b = Math.min(N / 2, Math.max(lim[k] + 1, lim[k + 1]))
        let s = 0
        for (let i = lim[k]; i < b; i++) s += re[i] * re[i] + im[i] * im[i]
        return b > lim[k] ? s / (b - lim[k]) : 0
      }),
    )
  }
  return out
}
/** Quanto o volume sobe em cada milésimo de segundo (dB): os ataques das notas. */
function ataques(l: Float32Array, r: Float32Array, sr: number, de: number, ate: number): Float32Array {
  const M = Math.round(sr / 1000)
  const n = Math.floor((ate - de) / M)
  const e = new Float32Array(n)
  const k = Math.exp((-2 * Math.PI * 200) / sr)
  let grave = 0
  for (let j = -50; j < n; j++) {
    let s = 0
    for (let i = de + j * M; i < de + (j + 1) * M; i++) {
      const v = (l[i] ?? 0) + (r[i] ?? 0)
      grave = v * (1 - k) + grave * k
      s += (v - grave) * (v - grave)
    }
    if (j >= 0) e[j] = 10 * Math.log10(s / M + 1e-9)
  }
  const W = 12
  return e.map((_, j) => {
    let s = 0
    for (let i = 0; i < W; i++) s += e[Math.min(n - 1, j + i)] - e[Math.max(0, j - 1 - i)]
    return Math.max(0, s / W - 1)
  })
}
/** A amostra da trilha que toca na amostra i do vídeo. */
export const naVolta = (v: Volta | null, i: number) => (!v || i < v.n ? i : v.x + ((i - v.x) % (v.n - v.x)))

const lacos = new WeakMap<Float32Array, { v: Volta; y: Float32Array }>()
/** O som com a passagem já feita no fim: tocado em círculo de v.x até v.n, ele não tem emenda. */
export function emLaco(x: Float32Array, v: Volta): Float32Array {
  const feito = lacos.get(x)
  if (feito?.v.n === v.n && feito.v.x === v.x) return feito.y
  const y = x.slice(0, v.n)
  for (let k = 0; k < v.x; k++) {
    const w = (((k + 0.5) / v.x) * Math.PI) / 2
    const i = v.n - v.x + k
    y[i] = x[i] * Math.cos(w) + x[k] * Math.sin(w)
  }
  lacos.set(x, { v, y })
  return y
}

// ---------- o volume da trilha ----------
/** Onde há voz (as pausas curtas contam como voz). */
export function ondeFala(palavras: { s: number; e: number }[]): [number, number][] {
  const out: [number, number][] = []
  for (const { s, e } of palavras) {
    const u = out[out.length - 1]
    if (u && s - u[1] < PAUSA) u[1] = Math.max(u[1], e)
    else out.push([s, e])
  }
  return out
}
/** Sobra algum momento sem voz (antes, entre as falas ou no fim) em que a trilha sobe. */
export const temPausa = (falas: [number, number][], dur: number) => falas.length !== 1 || falas[0][0] > PAUSA || dur - falas[0][1] > PAUSA
/** Quanto a trilha está solta em cada instante: 0 com voz, 1 longe dela. */
export function solta(falas: [number, number][]): (t: number) => number {
  let k = 0
  return (t) => {
    // (quase sempre é a mesma fala de antes, ou a seguinte)
    if (k && t < falas[k - 1][1]) k = 0
    while (k < falas.length && t >= falas[k][1]) k++
    const antes = falas[k - 1]
    const depois = falas[k]
    if (depois && t >= depois[0]) return 0
    const sobe = antes ? de0a1((t - antes[1] - ESPERA) / SUBIDA) : 1
    const desce = depois ? de0a1((depois[0] - t) / DESCIDA) : 1
    return suave(Math.min(sobe, desce))
  }
}
/** O ganho da trilha em cada instante do vídeo editado. */
export function ganhoDaTrilha(s: Pick<SomExtra, 'vol' | 'sobe'>, som: Pick<SomPronto, 'lufs' | 'pico'>, voz: number, dur: number, falas: [number, number][]): (t: number) => number {
  const base = voz + s.vol - som.lufs
  const teto = PICO.trilha / som.pico
  const livre = solta(falas)
  const entra = Math.min(ENTRA, dur / 8)
  const sai = Math.min(SAI, dur / 4)
  return (t) => {
    if (t < 0 || t >= dur) return 0
    const g = Math.min(teto, dB(base + (s.sobe === false ? 0 : SOBE * livre(t))))
    return g * de0a1(t / entra) * suave(de0a1((dur - t) / sai))
  }
}

// ---------- onde o efeito toca ----------
type Parte = Fonte & { id: number }
/** O ponto do vídeo editado em que o efeito entra (null = tudo dali em diante foi cortado). */
export function ondeEntra(s: Pick<SomExtra, 'fonte' | 't'>, fontes: Parte[], ranges: Intervalo[], edDur: number): number | null {
  const f = fontes.find((x) => x.id === s.fonte)
  if (!f || s.t == null) return null
  const x = src2ed(ranges, edDur, f.off + s.t)
  return x < edDur - 0.02 ? x : null
}
/** Prende um ponto do vídeo editado à parte que está tocando nele. */
export function prender(x: number, fontes: Parte[], ranges: Intervalo[]): { fonte: number; t: number } {
  const T = ed2src(ranges, x)
  const f = fontes[fontes.length > 1 ? fonteDe(fontes, T) : 0]
  return { fonte: f.id, t: T - f.off }
}

// ---------- a mistura ----------
export interface EfeitoNoVideo {
  id: string
  som: string
  nome: string
  l: Float32Array
  r: Float32Array
  /** Onde entra no vídeo editado (s). */
  t: number
  g: number
}
export interface Mistura {
  /** Duração do vídeo editado (s). */
  dur: number
  trilha: {
    som: string
    nome: string
    l: Float32Array
    r: Float32Array
    volta: Volta | null
    ganho: (t: number) => number
    /** Há pausas em que ela sobe. */
    pausas: boolean
  } | null
  efeitos: EfeitoNoVideo[]
}
export interface PedidoMistura {
  sons: SomExtra[]
  /** O áudio de um som. */
  audio: (som: string) => SomPronto | undefined
  sr: number
  fontes: Parte[]
  ranges: Intervalo[]
  edDur: number
  /** As palavras que ficam, no tempo do vídeo editado (falasNoEditado). */
  palavras: { s: number; e: number }[]
  /** O volume da voz no vídeo (LUFS). */
  voz: number
}
export function montarMistura({ sons, audio, sr, fontes, ranges, edDur, palavras, voz }: PedidoMistura): Mistura {
  const m: Mistura = { dur: edDur, trilha: null, efeitos: [] }
  for (const s of sons) {
    const som = audio(s.som)
    if (!som) continue
    if (s.tipo === 'trilha') {
      const volta = voltaDa(som, sr, edDur)
      const [l, r] = volta ? [emLaco(som.l, volta), emLaco(som.r, volta)] : [som.l, som.r]
      const falas = ondeFala(palavras)
      m.trilha = { som: s.som, nome: s.nome, l, r, volta, ganho: ganhoDaTrilha(s, som, voz, edDur, falas), pausas: temPausa(falas, edDur) }
    } else {
      const t = ondeEntra(s, fontes, ranges, edDur)
      if (t != null) m.efeitos.push({ id: s.id, som: s.som, nome: s.nome, l: som.l, r: som.r, t, g: Math.min(PICO.efeito / som.pico, dB(voz + s.vol - som.lufs)) })
    }
  }
  return m
}

/** De quantas em quantas amostras o volume da trilha é refeito. */
const PASSO = 64
/** Soma a trilha e os efeitos no pedaço do vídeo editado que começa na amostra `de`. */
export function misturar(m: Mistura, sr: number, de: number, l: Float32Array, r: Float32Array) {
  const n = l.length
  const { trilha } = m
  if (trilha) {
    const { volta, ganho } = trilha
    let g0 = ganho(de / sr)
    for (let i = 0; i < n; i += PASSO) {
      const ate = Math.min(n, i + PASSO)
      const g1 = ganho((de + ate) / sr)
      if (g0 || g1)
        for (let j = i; j < ate; j++) {
          const q = naVolta(volta, de + j)
          if (q >= trilha.l.length) break
          const g = g0 + ((g1 - g0) * (j - i)) / (ate - i)
          l[j] += trilha.l[q] * g
          r[j] += trilha.r[q] * g
        }
      g0 = g1
    }
  }
  for (const e of m.efeitos) {
    const i0 = Math.round(e.t * sr) - de
    for (let j = Math.max(0, i0); j < Math.min(n, i0 + e.l.length); j++) {
      l[j] += e.l[j - i0] * e.g
      r[j] += e.r[j - i0] * e.g
    }
  }
}
