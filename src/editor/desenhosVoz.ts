// Os desenhos dos controles do Tratamento de áudio. Cada um tem a mesma voz duas vezes: com o defeito que o controle resolve
// (antes) e sem ele (depois). O cartão mostra as duas, divididas no valor do controle (DesenhoVoz): arrastar limpa o desenho.
import type { ControleAudio } from '../core/audio/ajustes'

/** O quadro do desenho. Ele estica para o tamanho do cartão; a grossura dos traços não muda. */
export const LARG = 240
export const ALT = 100
const MEIO = ALT / 2
/** Meia altura da barra mais alta. */
const MAX = 43
/** Barras da voz: uma a cada 8 pontos. */
export const BARRAS = 30

export interface Cena {
  /** A voz. */
  v: string
  /** Detalhe fino da voz. */
  t?: string
  /** O defeito (ganha cor quando a gravação tem ele) e a parte mais fraca dele. */
  s?: string
  s2?: string
  /** Linhas de referência. */
  g?: string
}
export interface Desenho {
  antes: Cena
  depois: Cena
}

/** Sorteio sempre igual, de 0 a 1: o desenho não muda de uma vez para outra. */
export const sorte = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const p = (v: number) => String(Math.round(v * 10) / 10)
const posX = (i: number) => 4 + i * 8
/** Barra em pé em volta de y; sem altura, vira um pontinho (silêncio). */
export const barra = (x: number, h: number, y = MEIO) => `M${p(x)} ${p(y - h)}v${p(Math.max(0.1, h * 2))}`
export const circulo = (x: number, y: number, r: number) => `M${p(x - r)} ${p(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
/** Estrelinha de quatro pontas. */
export function estrela(x: number, y: number, r: number) {
  const k = r * 0.16
  return `M${p(x)} ${p(y - r)}Q${p(x + k)} ${p(y - k)} ${p(x + r)} ${p(y)}Q${p(x + k)} ${p(y + k)} ${p(x)} ${p(y + r)}Q${p(x - k)} ${p(y + k)} ${p(x - r)} ${p(y)}Q${p(x - k)} ${p(y - k)} ${p(x)} ${p(y - r)}z`
}
/** Linha contínua. */
export function linha(y: (x: number) => number, passo = 2, de = 0, ate = LARG) {
  let d = ''
  for (let x = de; x <= ate; x += passo) d += (d ? 'L' : 'M') + p(x) + ' ' + p(y(x))
  return d
}
/** As barras da voz: `h` de 0 a 1. Sem `pausas`, o silêncio entre as palavras fica vazio. */
function barras(h: (i: number) => number, y: (x: number) => number = () => MEIO, pausas = true) {
  let d = ''
  for (let i = 0; i < BARRAS; i++) if (pausas || h(i) > 0) d += barra(posX(i), h(i) * MAX, y(posX(i)))
  return d
}

/** Palavras: primeira barra, última barra e altura (0 a 1). */
type Palavra = [number, number, number]
/** A altura da voz na barra i: cada palavra sobe e desce, com a variação da fala. */
export const fala = (palavras: Palavra[]) => (i: number) => {
  const w = palavras.find(([a, b]) => i >= a && i <= b)
  if (!w) return 0
  const [a, b, alto] = w
  return alto * Math.sin((Math.PI * (i - a + 0.5)) / (b - a + 1)) ** 0.6 * (0.58 + 0.42 * sorte(i * 5 + a))
}
const VOZ = fala([[0, 5, 0.74], [8, 15, 1], [18, 22, 0.66], [25, 29, 0.88]])

/** Grãos espalhados em volta da voz, mais juntos no meio. */
export const graos = (n: number, semente: number, larg = LARG, meio = MEIO, espalha = 47) => {
  let d = ''
  for (let j = 0; j < n; j++) d += `M${p(sorte(j * 3 + semente) * larg)} ${p(meio + (sorte(j * 3 + 1 + semente) + sorte(j * 3 + 2 + semente) - 1) * espalha)}h.1`
  return d
}

// ---------- limpeza ----------
const limpa: Cena = { v: barras(VOZ) }

/** O som bate e volta duas vezes, cada vez mais fraco. */
const BATIDA = [0.64, 1, 0.8, 0.46]
const VOLTA = [0.4, 0.5, 0.32, 0.2, 0.26, 0.12]
const batida = (i: number) => BATIDA[i % 10] ?? 0
const volta = (i: number) => VOLTA[(i % 10) - 4] ?? 0

/** O balanço lento do ronco, que leva a voz junto. */
const balanco = (x: number) => MEIO + 19 * Math.sin(x / 17 + 0.9)
const baixa = (i: number) => VOZ(i) * 0.66

/** Três palavras com respiro entre elas. */
const COM_RESPIRO = fala([[0, 6, 0.86], [12, 18, 1], [24, 29, 0.84]])
const sopro = (y: number) => [62, 158].map((x) => `M${x} ${y}q4-8 8 0t8 0t8 0`).join('')

/** A onda que passou do máximo: cortada no topo (antes) ou com a ponta redonda e dentro do limite (depois). */
const onda = (x: number) => Math.sin(x / 7.4 + 0.3) * (0.86 + 0.34 * Math.sin(x / 31 + 0.5))
const TOPO = 0.72
const cortada = (x: number) => Math.max(-TOPO, Math.min(TOPO, onda(x) * 1.7))
/** Só os pedaços retos, onde a onda foi cortada. */
function retos() {
  let d = ''
  let dentro = false
  for (let x = 0; x <= LARG; x += 2) {
    const c = Math.abs(cortada(x)) >= TOPO
    if (c) d += (dentro ? 'L' : 'M') + p(x) + ' ' + p(MEIO - cortada(x) * MAX)
    dentro = c
  }
  return d
}
const guia = (h: number) => `M0 ${p(MEIO - h * MAX)}H${LARG}M0 ${p(MEIO + h * MAX)}H${LARG}`

// ---------- voz ----------
/** Cinco falas de cinco barras, cada uma num volume. */
const VOLUMES = [0.98, 0.34, 0.74, 0.2, 0.9]
const IGUAL = 0.66
const emFalas = (vol: (k: number) => number) => (i: number) => {
  const k = Math.floor(i / 6)
  const j = i % 6
  return j === 5 ? 0 : vol(k) * [0.62, 0.9, 1, 0.82, 0.56][j]
}

/** Voz que salta e some (antes) ou sempre dentro da faixa (depois). */
const FAIXA = 0.62
const SALTOS = new Map([[3, 0.86], [4, 1], [11, 0.92], [18, 0.8], [19, 1], [20, 0.74], [26, 0.96]])
const solta = (i: number) => SALTOS.get(i) ?? 0.1 + 0.2 * sorte(i * 7)
const firme = (i: number) => 0.42 + 0.16 * sorte(i * 7)
/** O que passa da faixa. */
const sobra = [...SALTOS].filter(([, h]) => h > FAIXA).map(([i, h]) => `M${posX(i)} ${p(MEIO - h * MAX)}V${p(MEIO - FAIXA * MAX - 3)}M${posX(i)} ${p(MEIO + h * MAX)}V${p(MEIO + FAIXA * MAX + 3)}`).join('')

/** O "S": riscos finos e altos no meio da palavra. */
const COM_S = fala([[0, 6, 0.7], [13, 18, 0.78], [25, 29, 0.66]])
const chiado = (h: number) =>
  [62, 157].map((x) => Array.from({ length: 13 }, (_, j) => barra(x + j * 3, MAX * h * (0.62 + 0.38 * sorte(j * 11 + x)) * Math.sin((Math.PI * (j + 1)) / 14) ** 0.4)).join('')).join('')

/** O "P": um sopro que balança a onda antes da palavra. */
const COM_P = fala([[6, 13, 0.7], [20, 27, 0.78]])
const estalo = [14, 126].map((x) => `M${x} ${MEIO}c6 0 6-44 13-44s6 86 13 86 5-42 10-42`).join('')

const ABAFADA = barras((i) => VOZ(i) * 0.6, undefined, false)

/** Voz de um lado só (antes) ou igual nos dois (depois). */
const LADO = fala([[1, 5, 0.66], [7, 13, 1]])

// ---------- volume ----------
/** Uma frase inteira, para a aba Volume: no volume de agora e, meio passo ao lado, no da gravação. A altura cheia é o máximo do som digital. */
export const LARG_FRASE = 592
const FRASE = fala([[0, 5, 0.66], [7, 14, 1], [16, 20, 0.6], [23, 31, 1], [33, 38, 0.74], [41, 47, 0.94], [49, 53, 0.56], [56, 64, 1], [66, 73, 0.78]])
const ALTURAS = Array.from({ length: 74 }, (_, i) => FRASE(i))
const PICO = Math.max(...ALTURAS)
const frase = (x: number, pausas: boolean) => ALTURAS.map((h, i) => (pausas || h ? barra(x + i * 8, (h / PICO) * MEIO) : '')).join('')
export const FRASE_AGORA = frase(4, true)
export const FRASE_ANTES = frase(8, false)

export const DESENHOS: Record<ControleAudio | 'centro', Desenho> = {
  ruido: { antes: { v: barras(VOZ, undefined, false), s: graos(64, 1), s2: graos(120, 500) }, depois: limpa },
  eco: { antes: { v: barras(batida, undefined, false), s: barras(volta, undefined, false) }, depois: { v: barras(batida) } },
  ronco: { antes: { v: barras(baixa, balanco, false), s: linha(balanco) }, depois: { v: barras(baixa) } },
  zumbido: { antes: { v: barras(VOZ, undefined, false), s: linha((x) => MEIO + 10 * Math.sin((x * 2 * Math.PI) / 10), 1.25) }, depois: limpa },
  respiros: { antes: { v: barras(COM_RESPIRO, undefined, false), s: sopro(MEIO), s2: sopro(MEIO - 13) + sopro(MEIO + 13) }, depois: { v: barras(COM_RESPIRO) } },
  estouro: {
    antes: { v: linha((x) => MEIO - cortada(x) * MAX), s: retos(), g: guia(TOPO) },
    depois: { v: linha((x) => MEIO - onda(x) * 0.56 * MAX), g: guia(TOPO) },
  },
  falas: { antes: { v: barras(emFalas((k) => VOLUMES[k])), g: guia(IGUAL + 0.08) }, depois: { v: barras(emFalas(() => IGUAL)), g: guia(IGUAL + 0.08) } },
  nivel: { antes: { v: barras((i) => Math.min(FAIXA, solta(i))), s: sobra, g: guia(FAIXA + 0.03) }, depois: { v: barras(firme), g: guia(FAIXA + 0.03) } },
  sibilo: { antes: { v: barras(COM_S, undefined, false), s2: chiado(1) }, depois: { v: barras(COM_S, undefined, false), t: chiado(0.3) } },
  pop: { antes: { v: barras(COM_P, undefined, false), s: estalo }, depois: { v: barras(COM_P) } },
  // (a voz abafada: as mesmas barras três vezes, cada vez mais gordas e apagadas, para parecer desfocada)
  abafa: { antes: { v: ABAFADA, t: ABAFADA, s2: ABAFADA }, depois: { v: barras((i) => VOZ(i) && Math.min(1, VOZ(i) * (0.7 + 0.5 * sorte(i * 13)))) } },
  centro: { antes: { v: barras((i) => (i < 15 ? LADO(i) : 0)), g: `M${LARG / 2} 8V92` }, depois: { v: barras((i) => LADO(i < 15 ? i : 29 - i)), g: `M${LARG / 2} 8V92` } },
}
