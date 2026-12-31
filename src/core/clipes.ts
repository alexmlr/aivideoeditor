// "Cortes para Reels e Shorts": os melhores momentos do vídeo, cada um como um vídeo curto em pé, sem rede nem tela. Quem escolhe os trechos é a IA
// (editor/clipes.ts); daqui saem os limites de cada um, o vídeo recortado e o caminho da janela em pé, que segue o rosto de quem fala.
import type { Campos, Xf } from './motion'
import { pontoDe, tempoDe, type FalaComTempo, type Parte, type Ponto } from './publicar'
import { durEd, fimEd, noT, src2ed } from './trechos'
import type { Intervalo } from './tipos'

/** Um trecho como a IA devolve: da fala `de` até a fala `ate`. */
export interface TrechoIA {
  de: number
  ate: number
  titulo: string
  gancho: string
  motivo: string
  nota: number
}
/** Onde a pessoa deixou a legenda ou a frase do alto: o centro (0 a 1 da tela em pé) e o tamanho (1 = o de sempre). */
export interface LugarNoClipe {
  x: number
  y: number
  s: number
}
/** O que ela mudou num motion só neste vídeo curto: o lugar e o tamanho (px de 1080 × 1920), os textos, ou ele fora daqui. */
export interface MotionNoClipe {
  xf?: Xf
  campos?: Campos
  fora?: boolean
}
export interface AjustesClipe {
  /** Pelo id do motion. */
  motions?: Record<string, MotionNoClipe>
  legenda?: LugarNoClipe
  gancho?: LugarNoClipe
}
export interface Clipe {
  id: string
  /** Onde começa e acaba, na gravação. */
  de: Ponto
  ate: Ponto
  titulo: string
  /** A frase que prende logo no começo. */
  gancho: string
  /** Por que a IA escolheu. */
  motivo: string
  /** 0 a 100. */
  nota: number
  /** Os gráficos que a pessoa mexeu na prévia dele. */
  ajustes?: AjustesClipe
}
export interface FaixaDur {
  min: number
  max: number
}

/** Da fala a até a fala b (posições na lista). */
interface Lados {
  a: number
  b: number
}
const dura = (falas: FalaComTempo[], { a, b }: Lados) => falas[b].fim - falas[a].ini

/** Acerta a duração: tira falas do fim enquanto passa muito, e põe as seguintes (ou as de antes) enquanto falta. */
function naFaixa(falas: FalaComTempo[], l: Lados, { min, max }: FaixaDur): Lados {
  let { a, b } = l
  while (b > a && dura(falas, { a, b }) > max * 1.1) b--
  while (dura(falas, { a, b }) < min && (b < falas.length - 1 || a > 0)) {
    // (a continuação faz mais sentido que o que veio antes)
    if (b < falas.length - 1 && dura(falas, { a, b: b + 1 }) <= max * 1.1) b++
    else if (a > 0 && dura(falas, { a: a - 1, b }) <= max * 1.1) a--
    else break
  }
  return { a, b }
}

/** As escolhas da IA, conferidas: só falas que existem, na duração pedida, sem repetir o mesmo momento nem os que a pessoa já tem (jaTem, em
 *  segundos do vídeo editado); as melhores primeiro. */
export function escolherClipes(resposta: TrechoIA[], falas: FalaComTempo[], fontes: Parte[], faixa: FaixaDur, quantos: number, id: () => string, jaTem: [number, number][] = []): Clipe[] {
  const cs = resposta.flatMap((r) => {
    const a = falas.findIndex((f) => f.n === Math.min(r.de, r.ate))
    const b = falas.findIndex((f) => f.n === Math.max(r.de, r.ate))
    if (a < 0 || b < 0) return []
    return [{ ...naFaixa(falas, { a, b }, faixa), r, nota: Math.max(0, Math.min(100, Math.round(Number(r.nota) || 0))) }]
  })
  cs.sort((x, y) => y.nota - x.nota)
  const usados = [...jaTem]
  const out: Clipe[] = []
  for (const c of cs) {
    if (out.length >= quantos) break
    const [i, f] = [falas[c.a].ini, falas[c.b].fim]
    const repete = usados.some(([a, b]) => Math.min(f, b) - Math.max(i, a) > 0.4 * Math.min(f - i, b - a))
    if (repete) continue
    usados.push([i, f])
    out.push({ id: id(), de: pontoDe(fontes, falas[c.a].T[0]), ate: pontoDe(fontes, falas[c.b].T[1]), titulo: c.r.titulo.trim(), gancho: c.r.gancho.trim(), motivo: c.r.motivo.trim(), nota: c.nota })
  }
  return out
}

/** Onde o clipe está no vídeo editado de agora (null = ele foi cortado). */
export function limitesDoClipe(c: Pick<Clipe, 'de' | 'ate'>, fontes: Parte[], ranges: Intervalo[], edDur: number): [number, number] | null {
  const a = tempoDe(fontes, c.de)
  const b = tempoDe(fontes, c.ate)
  if (a == null || b == null) return null
  const x0 = src2ed(ranges, edDur, a)
  const x1 = src2ed(ranges, edDur, b)
  return x1 - x0 >= 1 ? [x0, x1] : null
}

/** Uma fala a mais ou a menos no começo ou no fim (null = não dá). dir: -1 = para trás no vídeo; 1 = para a frente. */
export function andarPonta(falas: FalaComTempo[], [x0, x1]: [number, number], ponta: 'de' | 'ate', dir: -1 | 1): [number, number] | null {
  // (a ponta pode ter ficado no meio de uma fala, depois de um corte)
  const perto = (x: number, k: 'ini' | 'fim') => falas.reduce((m, f, i) => (Math.abs(f[k] - x) < Math.abs(falas[m][k] - x) ? i : m), 0)
  if (!falas.length) return null
  let a = perto(x0, 'ini')
  let b = perto(x1, 'fim')
  if (ponta === 'de') a += dir
  else b += dir
  return a < 0 || b >= falas.length || a > b ? null : [a, b]
}

/** Os trechos [x0, x1) do vídeo editado como um vídeo à parte, que começa em 0. */
export function recortar(ranges: Intervalo[], x0: number, x1: number): { ranges: Intervalo[]; edDur: number } {
  let acc = 0
  const out: Intervalo[] = []
  for (const r of ranges) {
    const a = Math.max(x0, r.acc)
    const b = Math.min(x1, fimEd(r))
    if (b - a < 1e-3) continue
    const y: Intervalo = { ...r, s: noT(r, a), e: noT(r, b), acc }
    if (r.fxEm) {
      const em = (x: number) => r.fxEm![0] + ((r.fxEm![1] - r.fxEm![0]) * (x - r.acc)) / durEd(r)
      y.fxEm = [em(a), em(b)]
    }
    out.push(y)
    acc += b - a
  }
  return { ranges: out, edDur: acc }
}
/** O mesmo com os cortes do plano de exportação. */
export const recortarCortes = <C extends { seqInicio: number; seqFim: number; origemInicio: number }>(cortes: C[], x0: number, x1: number): C[] =>
  cortes.flatMap((c) => {
    const a = Math.max(x0, c.seqInicio)
    const b = Math.min(x1, c.seqFim)
    return b - a < 1e-3 ? [] : [{ ...c, seqInicio: a - x0, seqFim: b - x0, origemInicio: c.origemInicio + (a - c.seqInicio) }]
  })

// ---------- a janela em pé em cima do vídeo deitado ----------

/** O rosto num instante do clipe. */
export interface AmostraRosto {
  t: number
  /** O centro dele na largura do quadro (0 a 1); null = ninguém. */
  x: number | null
  /** O primeiro depois de um corte: ali a janela pode pular, que ninguém percebe. */
  corte?: boolean
}
/** A partir de t, a janela vai para x (o centro dela, 0 a 1 da largura) em `leva` segundos (0 = de uma vez). */
export interface PassoJanela {
  t: number
  x: number
  leva: number
}
/** O rosto anda até isto (da largura da janela) sem ela se mexer: seguir cada balanço da cabeça cansa quem assiste. */
const SOLTO = 0.2
/** Num corte, uma diferença menor que esta não vale um pulo. */
const PULO = 0.12
const DESLIZA = 0.7
const doMeio = (v: number[]) => v.slice().sort((a, b) => a - b)[v.length >> 1]

/** O caminho da janela (larg = a largura dela, 0 a 1 do quadro): parada enquanto o rosto está perto do meio dela; quando ele sai, desliza até ele. */
export function caminhoDaJanela(amostras: AmostraRosto[], larg: number): PassoJanela[] {
  if (larg >= 1) return [{ t: 0, x: 0.5, leva: 0 }]
  const cabe = (x: number) => Math.max(larg / 2, Math.min(1 - larg / 2, x))
  // um rosto só do trecho: a mediana de três olhadas seguidas, para uma leitura errada não puxar a janela
  const alvo = (k: number) => {
    const v: number[] = []
    for (let j = k; j < amostras.length && v.length < 3; j++) {
      if (j > k && amostras[j].corte) break
      const { x } = amostras[j]
      if (x != null) v.push(x)
    }
    return v.length ? cabe(doMeio(v)) : null
  }
  const out: PassoJanela[] = []
  amostras.forEach((a, k) => {
    const x = a.x == null && !a.corte ? null : alvo(k)
    if (x == null) return
    const u = out[out.length - 1]
    if (!u) out.push({ t: 0, x, leva: 0 })
    else if (a.corte ? Math.abs(x - u.x) > PULO * larg : Math.abs(x - u.x) > SOLTO * larg) out.push({ t: a.corte ? a.t : Math.max(u.t + u.leva, a.t - DESLIZA / 2), x, leva: a.corte ? 0 : DESLIZA })
  })
  return out.length ? out : [{ t: 0, x: 0.5, leva: 0 }]
}
/** Onde está o centro da janela no instante t. */
export function janelaEm(ps: PassoJanela[], t: number): number {
  let k = 0
  while (k < ps.length - 1 && ps[k + 1].t <= t) k++
  const p = ps[k]
  const antes = ps[k - 1]
  if (!antes || !p.leva) return p.x
  const u = Math.max(0, Math.min(1, (t - p.t) / p.leva))
  return antes.x + (p.x - antes.x) * (u * u * (3 - 2 * u))
}

// ---------- do vídeo deitado para o vídeo em pé ----------

export interface Tamanho {
  w: number
  h: number
}
/** O enquadramento de uma imagem no quadro: o zoom (1 = cobre), o deslocamento (fração do quadro), o recorte e o giro. */
export interface Enq {
  z: number
  ox: number
  oy: number
  c?: [number, number, number, number]
  r?: number
}
/** Uma parte da gravação vista pela janela em pé, que pega a altura toda do quadro e tem o centro em x (0 a 1 da largura). */
export function enqNaJanela(e: Enq, w: number, h: number, x: number, Q: Tamanho, V: Tamanho): Enq {
  const k = V.h / Q.h
  const s = Math.max(Q.w / w, Q.h / h) * e.z * k
  return { ...e, z: s / Math.max(V.w / w, V.h / h), ox: ((0.5 + e.ox - x) * Q.w * k) / V.w }
}
/** Um lugar do quadro deitado (px) dentro da janela em pé (px do vídeo em pé). */
export function caixaNaJanela<C extends { x0: number; y0: number; x1: number; y1: number }>(c: C, x: number, Q: Tamanho, V: Tamanho): C {
  const k = V.h / Q.h
  const de = x * Q.w - V.w / k / 2
  const cabe = (v: number) => Math.max(0, Math.min(V.w, (v - de) * k))
  return { ...c, x0: cabe(c.x0), x1: cabe(c.x1), y0: c.y0 * k, y1: c.y1 * k }
}
/** Uma mídia menor que a tela, no vídeo em pé: cresce um pouco, sem passar disto (da largura e da altura) nem encostar na borda. */
const MENOR = { cresce: 1.15, w: 0.92, h: 0.62, borda: 0.04 }
const prende = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v)))
/** O lugar de uma mídia do vídeo deitado no vídeo em pé: a que cobria a tela continua cobrindo, e a menor fica do mesmo lado. */
export function enqEmPe(e: Enq, w: number, h: number, Q: Tamanho, V: Tamanho): Enq {
  if ((V.w >= V.h) === (Q.w >= Q.h)) return e
  const s = Math.max(Q.w / w, Q.h / h) * e.z
  const [dw, dh] = [w * s, h * s]
  const c = e.c ?? [0, 0, 0, 0]
  const base = Math.max(V.w / w, V.h / h)
  const [vw, vh] = [dw * (1 - c[0] - c[2]), dh * (1 - c[1] - c[3])]
  if (vw >= Q.w * 0.97 && vh >= Q.h * 0.97) {
    // o mesmo ponto da mídia fica no meio, sem descobrir a tela
    const [lw, lh] = [(w * base * e.z) / V.w, (h * base * e.z) / V.h]
    return { ...e, ox: prende(((e.ox * Q.w) / dw) * lw, -(lw - 1) / 2, (lw - 1) / 2), oy: prende(((e.oy * Q.h) / dh) * lh, -(lh - 1) / 2, (lh - 1) / 2) }
  }
  const f = Math.min(MENOR.cresce, (MENOR.w * V.w) / vw, (MENOR.h * V.h) / vh)
  // o que aparece dela (sem o recorte) é que fica no lugar
  const [rx, ry] = [((c[0] - c[2]) / 2) * dw, ((c[1] - c[3]) / 2) * dh]
  const [mw, mh] = [(vw * f) / V.w / 2 + MENOR.borda, (vh * f) / V.h / 2 + MENOR.borda]
  const cx = prende(0.5 + e.ox + rx / Q.w, mw, 1 - mw)
  const cy = prende(0.5 + e.oy + ry / Q.h, mh, 1 - mh)
  return { ...e, z: (dw * f) / (w * base), ox: cx - 0.5 - (rx * f) / V.w, oy: cy - 0.5 - (ry * f) / V.h }
}
