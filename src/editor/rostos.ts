// Onde está o rosto de quem fala enquanto cada motion está na tela: o lugar dele desvia (motionLugar.ts), e a legenda que sai do caminho
// dele também (legendas.ts). Cada quadro olhado fica guardado pelo arquivo do vídeo. A prévia não espera: enquanto os quadros certos não
// chegam, valem os já vistos mais perto deles. A exportação espera (olharRostos), e por isso cada motion sai no mesmo lugar em que a prévia
// o mostra.
import { create } from 'zustand'
import type { Campos } from '../core/motion'
import { quadroNoTempo, src2ed } from '../core/trechos'
import type { Trechos } from '../core/vinheta'
import { rostosNosTempos } from '../media/rosto'
import { geoMidia, girarPonto, quadroFinal } from './enquadramento'
import { cabecaToda, juntarCaixas, type Caixa } from './motionLugar'
import { previaAtual } from './previa'
import { ehVertical, type FonteVideo } from './store'

export type Cena = Trechos & { fontes: FonteVideo[] }
interface NaTela {
  campos: Campos
  srcT: number
  dur: number
}

/** Muda quando mais quadros foram olhados: os lugares são refeitos. */
export const useRostos = create<{ v: number }>(() => ({ v: 0 }))

/** Um quadro olhado vale por este pedaço do arquivo (s). */
const PEDACO = 0.8
/** Um pedaço do arquivo: o n-ésimo. */
interface Pedaco {
  f: FonteVideo
  n: number
}
const vistos = new WeakMap<File, Map<number, Caixa[]>>()
/** Os arquivos que não abriram e como eles estavam: quando a cópia leve fica pronta, vale tentar de novo. */
const fechados = new WeakMap<File, string>()
const comoEsta = (f: FonteVideo) => [f.url, f.ok, f.proxy].join()
const falta = ({ f, n }: Pedaco) => !vistos.get(f.file)?.has(n) && fechados.get(f.file) !== comoEsta(f)

/** Os pedaços dos arquivos que aparecem nestes instantes do vídeo editado. */
const pedacosEm = (xs: number[], { fontes, ranges, edDur }: Cena): Pedaco[] =>
  xs.flatMap((x) => {
    const { k, t } = quadroNoTempo(fontes, ranges, Math.max(0, Math.min(edDur, x)))
    return fontes[k] ? { f: fontes[k], n: Math.floor(t / PEDACO) } : []
  })
/** n instantes espalhados de a até b. */
const espalhados = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
/** Os pedaços a olhar para um motion, de quando ele entra até quando ele sai. */
function pedacosDe({ srcT, dur }: Omit<NaTela, 'campos'>, cena: Cena): Pedaco[] {
  const x = src2ed(cena.ranges, cena.edDur, srcT)
  return pedacosEm(espalhados(x + 0.1, x + Math.max(0.1, dur - 0.1), Math.max(2, Math.min(7, Math.ceil(dur / 1.6) + 1))), cena)
}

/** O que se vê neste pedaço; se ele ainda não foi olhado, no mais perto dele. */
function rostosNo({ f, n }: Pedaco): Caixa[] {
  const m = vistos.get(f.file)
  let perto = m?.get(n)
  if (!m || perto) return perto ?? []
  let d = Infinity
  for (const [k, cs] of m)
    if (Math.abs(k - n) < d) {
      d = Math.abs(k - n)
      perto = cs
    }
  return perto ?? []
}
/** Uma caixa do arquivo (0 a 1) no quadro do vídeo (px), com o enquadramento da parte. */
export function noQuadro(c: Caixa, { enq, w, h }: Pick<FonteVideo, 'enq' | 'w' | 'h'>, Q: { w: number; h: number }): Caixa {
  const { full: g, cx, cy, r } = geoMidia(enq, w, h, Q.w, Q.h)
  const ps = [c.x0, c.x1].flatMap((x) => [c.y0, c.y1].map((y) => girarPonto(g.left + x * g.width, g.top + y * g.height, cx, cy, r)))
  const xs = ps.map((p) => Math.max(0, Math.min(Q.w, p[0])))
  const ys = ps.map((p) => Math.max(0, Math.min(Q.h, p[1])))
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

type Conta = Omit<NaTela, 'campos'> & Pick<Cena, 'ranges' | 'fontes'> & { v: number; caixas: Caixa[] }
/** As contas já feitas, pelos textos do motion: a prévia pede a cada quadro. */
const contas = new WeakMap<Campos, Conta[]>()
/** As cabeças que aparecem enquanto o motion está na tela (px do quadro do vídeo). */
export function rostosDe({ campos, srcT, dur }: NaTela, cena: Cena): Caixa[] {
  const { ranges, fontes } = cena
  const { v } = useRostos.getState()
  let xs = contas.get(campos)
  if (!xs) contas.set(campos, (xs = []))
  const x = xs.find((y) => y.ranges === ranges && y.fontes === fontes && y.srcT === srcT && y.dur === dur && y.v === v)
  if (x) return x.caixas
  const ps = pedacosDe({ srcT, dur }, cena)
  const faltam = ps.filter(falta)
  if (faltam.length) pedir(campos, srcT, faltam)
  const Q = quadroFinal(ehVertical(fontes))
  const caixas = juntarCaixas(ps.flatMap((p) => rostosNo(p).map((c) => noQuadro(cabecaToda(c), p.f, Q))).filter((c) => c.x1 > c.x0 && c.y1 > c.y0))
  xs.unshift({ srcT, dur, ranges, fontes, v, caixas })
  xs.length = Math.min(xs.length, 4)
  return caixas
}

// ---------- a leitura dos quadros ----------

/** Quantos quadros por vez: entre uma leva e outra a prévia já usa os que chegaram. */
const LEVA = 12
let fila: Promise<void> = Promise.resolve()
function olhar(ps: Pedaco[], anda?: (u: number) => void, parar?: () => boolean): Promise<void> {
  return (fila = fila.then(async () => {
    const faltam = ps.filter((p, i) => falta(p) && ps.findIndex((q) => q.n === p.n && q.f.file === p.f.file) === i)
    for (let i = 0; i < faltam.length && !parar?.(); i += LEVA) {
      const leva = faltam.slice(i, i + LEVA)
      for (const file of new Set(leva.map((p) => p.f.file))) await lerPedacos(leva.filter((p) => p.f.file === file))
      useRostos.setState(({ v }) => ({ v: v + 1 }))
      anda?.(Math.min(1, (i + LEVA) / faltam.length))
    }
  }))
}
/** Lê e guarda estes pedaços, todos do mesmo arquivo. */
async function lerPedacos(ps: Pedaco[]) {
  const { f } = ps[0]
  const ns = ps.map((p) => p.n).sort((a, b) => a - b)
  let m = vistos.get(f.file)
  if (!m) vistos.set(f.file, (m = new Map()))
  try {
    let i = 0
    const fim = Math.max(0, (f.dur || Infinity) - 0.05)
    for await (const cs of rostosNosTempos({ file: f.file, url: f.url, toca: !!(f.ok || f.proxy) }, ns.map((n) => Math.min(fim, (n + 0.5) * PEDACO)))) m.set(ns[i++], cs)
  } catch (e) {
    console.warn('Não deu para ver os rostos de ' + f.name, e)
    fechados.set(f.file, comoEsta(f))
  }
}

/** O último pedido de cada motion: enquanto ele muda de lugar na linha do tempo, os de antes não valem mais. */
const pedidos = new Map<Campos, { srcT: number; ps: Pedaco[] }>()
let espera: ReturnType<typeof setTimeout> | undefined
function pedir(campos: Campos, srcT: number, ps: Pedaco[]) {
  if (typeof Worker === 'undefined') return
  pedidos.set(campos, { srcT, ps })
  clearTimeout(espera)
  espera = setTimeout(() => {
    const t = previaAtual.p?.currentTime ?? 0
    const xs = [...pedidos.values()].sort((a, b) => Math.abs(a.srcT - t) - Math.abs(b.srcT - t))
    pedidos.clear()
    void olhar(xs.flatMap((x) => x.ps))
  }, 250)
}

/** Olha todos os quadros destes motions. */
export const olharRostos = (ms: NaTela[], cena: Cena, anda?: (u: number) => void, parar?: () => boolean) => olhar(ms.flatMap((m) => pedacosDe(m, cena)), anda, parar)
/** Uma olhada rápida no vídeo todo: o primeiro motion já nasce longe do rosto. */
export function espiarRostos(cena: Cena) {
  if (cena.edDur && typeof Worker !== 'undefined') void olhar(pedacosEm(espalhados(0.5, cena.edDur - 0.5, 8), cena))
}
