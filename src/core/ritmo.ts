// O ritmo de um vídeo já editado, medido de fora: quantas vezes a imagem troca (um corte, uma imagem nova, uma arte que entra) e se há
// música por baixo da voz. Recebe só números: a diferença entre um quadro e o anterior e o som já decodificado.
import { FFT } from './audio/fft'

const mediana = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[s.length >> 1] : 0
}

/** Diferença a partir da qual um quadro é outra imagem (0 a 1, a média dos três canais), e quantas vezes a do movimento em volta. */
const TROCA_MIN = 0.055
const TROCA_VEZES = 3.5
/** Duas trocas não ficam mais perto que isto (s): uma transição de vários quadros conta como uma. */
const ESPACO = 0.4
/** Quantos quadros de cada lado dizem o movimento normal da cena. */
const EM_VOLTA = 6
/** Os instantes (s) em que a imagem troca. `difs[i]` = a diferença entre o quadro i e o anterior; os quadros vêm a cada `passo` s. */
export function trocasDeImagem(difs: number[], passo: number): number[] {
  const out: number[] = []
  let ultima = -Infinity
  difs.forEach((d, i) => {
    if (d < TROCA_MIN) return
    const volta = difs.slice(Math.max(0, i - EM_VOLTA), i + EM_VOLTA + 1).filter((_, j) => j !== Math.min(i, EM_VOLTA))
    if (d < TROCA_VEZES * mediana(volta)) return
    const t = i * passo
    if (t - ultima < ESPACO) return
    ultima = t
    out.push(t)
  })
  return out
}

/** O que se ouve num trecho: o volume (dB) a cada 20 ms e, a cada quadro, quantas notas estão paradas no mesmo lugar. */
export interface Ouvido {
  db: number[]
  notas: number[]
  /** Quantos quadros por segundo em `notas`. */
  porS: number
}
/** As notas procuradas ficam nesta faixa (Hz): abaixo dela, a voz também para um pouco num tom só. */
const NOTA_DE = 700
const NOTA_ATE = 5000
/** Uma nota é um pico deste tamanho sobre o que há em volta (dB), que não sai do lugar por este tempo (s). A voz sobe e desce sem parar. */
const NOTA_ALTA = 7
const NOTA_S = 0.38
export function ouvirTrecho(x: Float32Array, sr: number): Ouvido {
  const db: number[] = []
  const w = Math.max(1, Math.round(sr * 0.02))
  for (let i = 0; i + w <= x.length; i += w) {
    let e = 0
    for (let j = i; j < i + w; j++) e += x[j] * x[j]
    db.push(e > 0 ? 10 * Math.log10(e / w) : -Infinity)
  }
  const n = sr > 32000 ? 4096 : 2048
  const passo = n / 2
  const [de, ate] = [Math.floor((NOTA_DE * n) / sr), Math.min(passo - 10, Math.floor((NOTA_ATE * n) / sr))]
  const quadros = Math.round((NOTA_S * sr) / passo)
  const fft = new FFT(n)
  const [re, im, m] = [new Float32Array(n), new Float32Array(n), new Float32Array(passo)]
  const janela = Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n))
  const notas: number[] = []
  // há quantos quadros cada ponto do espectro é um pico
  let ha = new Uint16Array(passo)
  for (let a = 0; a + n <= x.length; a += passo) {
    for (let i = 0; i < n; i++) re[i] = x[a + i] * janela[i]
    im.fill(0)
    fft.direta(re, im)
    for (let k = de - 9; k <= ate + 9; k++) m[k] = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-12)
    const novo = new Uint16Array(passo)
    let quantas = 0
    for (let k = de; k < ate; k++) {
      if (m[k] <= m[k - 1] || m[k] < m[k + 1]) continue
      let volta = 0
      for (let j = 3; j <= 9; j++) volta += m[k - j] + m[k + j]
      if (m[k] - volta / 14 < NOTA_ALTA) continue
      novo[k] = Math.max(ha[k], ha[k - 1], ha[k + 1]) + 1
      if (novo[k] >= quadros) quantas++
    }
    ha = novo
    notas.push(quantas)
  }
  return { db, notas, porS: sr / passo }
}

const SILENCIO = -52
/** No melhor pedaço de 2 s, quantas notas paradas ao mesmo tempo já são música. (medido: só voz, até 0,11; com música, de 0,4 a 6) */
const COM_NOTAS = 0.3
/** A voz sem nada por baixo cai mais do que isto entre as palavras (dB), nesta parte dos instantes. */
const BURACO = 42
const COM_BURACOS = 0.03
/** Tem música de fundo? null = não dá para saber: quase não há som, ou o fundo é um ruído ou uma batida baixa demais. */
export function temMusica(trechos: Ouvido[]): boolean | null {
  // (o silêncio digital chega como −Infinity: é um buraco como os outros)
  const db = trechos.flatMap((t) => t.db).map((x) => (Number.isFinite(x) ? x : -120))
  if (db.length < 100) return null
  const s = [...db].sort((a, b) => a - b)
  if (s[Math.floor(0.95 * s.length)] < SILENCIO) return null
  for (const { notas, porS } of trechos) {
    const w = Math.round(2 * porS)
    let soma = 0
    for (let i = 0; i < notas.length; i++) {
      soma += notas[i] - (i >= w ? notas[i - w] : 0)
      if (i >= w - 1 && soma / w >= COM_NOTAS) return true
    }
  }
  const voz = s[Math.floor(0.8 * s.length)]
  return db.filter((x) => x < voz - BURACO).length >= db.length * COM_BURACOS ? false : null
}

/** Os trechos (s) em que o ritmo é medido: um vídeo curto, inteiro; um longo, o começo, o meio e o fim, com `max` segundos ao todo. */
export function trechosDeAmostra(dur: number, max = 60): [number, number][] {
  if (dur <= max * 1.25) return [[0, dur]]
  const [a, b] = [max / 2, max / 4]
  return [
    [0, a],
    [dur / 2 - b / 2, dur / 2 + b / 2],
    [dur - b, dur],
  ]
}
/** Os instantes dos quadros do mosaico: os primeiros segundos (o gancho) e o resto do vídeo por igual. */
export function temposDoMosaico(dur: number, n = 12): number[] {
  const fim = Math.max(0, dur - 0.1)
  if (dur < n * 1.5) return Array.from({ length: n }, (_, i) => ((i + 0.5) * fim) / n)
  const comeco = [0.4, 1.8, 3.5]
  const resto = n - comeco.length
  const de = 5
  return [...comeco, ...Array.from({ length: resto }, (_, i) => de + ((i + 0.5) * (fim - de)) / resto)]
}
