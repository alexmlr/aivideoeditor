// Onde está o rosto de quem fala enquanto cada motion está na tela: o lugar dele desvia (motionLugar.ts), e a legenda que sai do caminho
// dele também (legendas.ts). Cada quadro olhado fica guardado pelo arquivo do vídeo. A prévia não espera: enquanto os quadros certos não
// chegam, valem os já vistos mais perto deles. A exportação espera (olharRostos), e por isso cada motion sai no mesmo lugar em que a prévia
// o mostra.
import { create } from 'zustand'
import type { AmostraRosto } from '../core/clipes'
import type { Campos } from '../core/motion'
import { ed2src, quadroNoTempo, semGravacao, src2ed } from '../core/trechos'
import type { Trechos } from '../core/vinheta'
import { rostosNosTempos } from '../media/rosto'
import { geoMidia, girarPonto, quadroFinal } from './enquadramento'
import { rostoDoMeio } from './enqPronto'
import { cabecaToda, juntarCaixas, type Caixa } from './motionLugar'
import { previaAtual } from './previa'
import { ehVertical, useEditor, type FonteVideo } from './store'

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
/** Os arquivos que não deram para ler, como eles estavam e até quando não adianta insistir. */
const fechados = new WeakMap<File, { como: string; vezes: number; ate: number }>()
/** O navegador às vezes para de abrir vídeos por um tempo: o arquivo é tentado de novo depois disto (ms), e do dobro a cada vez. */
const DE_NOVO = 20000
const TENTATIVAS = 4
const comoEsta = (f: FonteVideo) => [f.url, f.ok, f.proxy].join()
/** Ainda não adianta tentar. (Quando a cópia leve fica pronta, vale na hora.) */
const fechado = (f: FonteVideo) => {
  const x = fechados.get(f.file)
  return !!x && x.como === comoEsta(f) && performance.now() < x.ate
}
const falta = ({ f, n }: Pedaco) => !vistos.get(f.file)?.has(n) && !fechado(f)

/** Os pedaços dos arquivos que aparecem nestes instantes do vídeo editado. */
const pedacosEm = (xs: number[], { fontes, ranges, edDur }: Cena): Pedaco[] =>
  xs.flatMap((x) => {
    const y = Math.max(0, Math.min(edDur, x))
    // (num espaço em branco e na abertura não aparece ninguém)
    if (semGravacao(ed2src(ranges, y))) return []
    const { k, t } = quadroNoTempo(fontes, ranges, y)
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
    fechados.delete(f.file)
  } catch (e) {
    console.warn('Não deu para ver os rostos de ' + f.name, e)
    const como = comoEsta(f)
    const antes = fechados.get(f.file)
    const vezes = antes?.como === como ? antes.vezes + 1 : 1
    const ms = vezes < TENTATIVAS ? DE_NOVO * 2 ** (vezes - 1) : Infinity
    fechados.set(f.file, { como, vezes, ate: performance.now() + ms })
    // (a prévia pergunta outra vez)
    if (ms < Infinity) setTimeout(() => useRostos.setState(({ v }) => ({ v: v + 1 })), ms + 50)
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
/** O rosto de quem fala nesta parte (0 a 1 do arquivo), por alguns quadros dela. null = ninguém de perto. */
export async function rostoDaParte(f: FonteVideo): Promise<Caixa | null> {
  if (typeof Worker === 'undefined' || !f.dur) return null
  const ns = [...new Set([0.12, 0.38, 0.64, 0.9].map((u) => Math.floor((f.dur! * u) / PEDACO)))]
  await olhar(ns.map((n) => ({ f, n })))
  const m = vistos.get(f.file)
  return rostoDoMeio(ns.map((n) => m?.get(n) ?? []))
}
/** O centro do rosto de quem fala nesta parte (0 a 1 do quadro): é dele que a câmera dos efeitos se aproxima. */
export async function centroDoRosto(f: FonteVideo): Promise<[number, number] | null> {
  const r = await rostoDaParte(f).catch(() => null)
  if (!r) return null
  const Q = quadroFinal(ehVertical(useEditor.getState().fontes))
  const c = noQuadro(r, f, Q)
  const dentro = (x: number) => Math.round(Math.max(0.12, Math.min(0.88, x)) * 1000) / 1000
  return [dentro((c.x0 + c.x1) / 2 / Q.w), dentro((c.y0 + c.y1) / 2 / Q.h)]
}
/** O rosto de quem fala do começo ao fim deste vídeo (o recorte de um clipe): é ele que a janela em pé segue. */
export async function rostoAoLongo(cena: Cena, parar?: () => boolean): Promise<AmostraRosto[]> {
  const Q = quadroFinal(ehVertical(cena.fontes))
  const olhadas = cena.ranges.flatMap((r) => {
    const dur = r.e - r.s
    const n = Math.max(1, Math.round(dur / PEDACO))
    return Array.from({ length: n }, (_, i) => ({ t: i ? r.acc + (dur * i) / n : r.acc, corte: !i, p: pedacosEm([r.acc + (dur * (i + 0.5)) / n], cena)[0] }))
  })
  if (typeof Worker !== 'undefined') await olhar(olhadas.flatMap((o) => (o.p ? [o.p] : [])), undefined, parar)
  return olhadas.map(({ t, corte, p }) => {
    // (com mais de uma pessoa no quadro, a que está mais perto da câmera)
    const c = p && rostosNo(p).reduce<Caixa | null>((m, x) => (!m || x.y1 - x.y0 > m.y1 - m.y0 ? x : m), null)
    const q = c && noQuadro(c, p.f, Q)
    return { t, corte, x: q && q.x1 > q.x0 ? (q.x0 + q.x1) / 2 / Q.w : null }
  })
}
/** As cabeças que aparecem em cada um destes instantes (px do quadro do vídeo). */
export async function cabecasNoTempo(cena: Cena, xs: number[]): Promise<Caixa[][]> {
  const Q = quadroFinal(ehVertical(cena.fontes))
  const ps = xs.map((x) => pedacosEm([x], cena)[0])
  if (typeof Worker !== 'undefined') await olhar(ps.filter(Boolean))
  return ps.map((p) => (p ? rostosNo(p).map((c) => noQuadro(cabecaToda(c), p.f, Q)) : []))
}
/** Uma olhada rápida no vídeo todo: o primeiro motion já nasce longe do rosto. */
export function espiarRostos(cena: Cena) {
  if (cena.edDur && typeof Worker !== 'undefined') void olhar(pedacosEm(espalhados(0.5, cena.edDur - 0.5, 8), cena))
}
