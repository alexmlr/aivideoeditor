// As contas da janela em que a pessoa faz um motion do zero (editor/Estudio.tsx): achar a camada embaixo do cursor, mover, esticar, girar, encostar,
// alinhar, ordenar e copiar. Tudo em px do quadro, sem tela: quem mede as letras é o editor, que passa a medida pronta.
import {
  aumentada, caixaCheia, DUR_LIVRE, ehTexto, folgaDoFundo, juntas, lugarCheio, MAX_CAMADAS, MAX_IMAGENS, MAX_TEXTOS, PX_LIVRE, quadroDoDesenho, textosDo,
  type Caixa, type CamadaLivre, type CamadaTexto, type DesenhoLivre,
} from './motionLivre'

export interface Ponto {
  x: number
  y: number
}
type Lugar = Pick<CamadaLivre, 'x' | 'y' | 'w' | 'h' | 'giro'>
/** O ponto p depois de girar em volta de c. */
function girado(p: Ponto, c: Ponto, graus = 0): Ponto {
  if (!graus) return p
  const [co, se] = [Math.cos((graus * Math.PI) / 180), Math.sin((graus * Math.PI) / 180)]
  const [dx, dy] = [p.x - c.x, p.y - c.y]
  return { x: c.x + dx * co - dy * se, y: c.y + dx * se + dy * co }
}
const meioDe = ({ x, y, w, h }: Lugar): Ponto => ({ x: x + w / 2, y: y + h / 2 })
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const mapear = (d: DesenhoLivre, ids: readonly string[], f: (c: CamadaLivre) => CamadaLivre): DesenhoLivre => ({ ...d, camadas: d.camadas.map((c) => (ids.includes(c.id) ? f(c) : c)) })
export const escolhidas = (d: DesenhoLivre, ids: readonly string[]) => d.camadas.filter((c) => ids.includes(c.id))

// ---------- achar ----------
/** O ponto está nela? Uma forma só de contorno se pega pela borda: pelo meio dela, a pessoa pega o que há atrás. */
export function acertou(c: CamadaLivre, p: Ponto, folga: number): boolean {
  const l = lugarCheio(c)
  const q = girado(p, meioDe(l), -(l.giro ?? 0))
  const [dx, dy] = [Math.abs(q.x - l.x - l.w / 2), Math.abs(q.y - l.y - l.h / 2)]
  // (uma linha fina tem uma área maior para o cursor)
  const [mx, my] = [Math.max(l.w / 2, folga), Math.max(l.h / 2, folga)]
  if (dx > mx || dy > my) return false
  if (c.tipo !== 'forma') return true
  const redonda = c.qual === 'elipse' && Math.min(l.w, l.h) > folga * 3
  const fora = redonda ? Math.hypot(dx / (l.w / 2), dy / (l.h / 2)) : Math.max(dx / mx, dy / my)
  if (redonda && fora > 1) return false
  if (c.cor) return true
  const borda = Math.max(folga, c.traco ?? 0) + folga * 0.5
  return redonda ? fora > 1 - borda / (Math.min(l.w, l.h) / 2) : dx > l.w / 2 - borda || dy > l.h / 2 - borda
}
/** A camada de cima neste ponto. */
export const camadaEm = (d: DesenhoLivre, p: Ponto, folga: number): CamadaLivre | null => d.camadas.findLast((c) => (c.opaco ?? 1) > 0 && acertou(c, p, folga)) ?? null
/** As que a caixinha de seleção toca. (Um fundo que contém a caixinha inteira não conta: senão ele viria sempre junto.) */
export function camadasNa(d: DesenhoLivre, a: Ponto, b: Ponto): string[] {
  const m = { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) }
  return d.camadas
    .filter((c) => {
      const k = caixaCheia(c)
      return k.x0 < m.x1 && k.x1 > m.x0 && k.y0 < m.y1 && k.y1 > m.y0 && !(k.x0 <= m.x0 && k.y0 <= m.y0 && k.x1 >= m.x1 && k.y1 >= m.y1)
    })
    .map((c) => c.id)
}
export const caixaDas = (d: DesenhoLivre, ids: readonly string[]): Caixa | null => juntas(escolhidas(d, ids).map(caixaCheia))

// ---------- mover e encostar ----------
export const mover = (d: DesenhoLivre, ids: readonly string[], dx: number, dy: number): DesenhoLivre => (dx || dy ? mapear(d, ids, (c) => ({ ...c, x: c.x + dx, y: c.y + dy })) : d)
/** Quanto falta para encostar e as linhas em que ela encostou (px do quadro). */
export interface Ima {
  dx: number
  dy: number
  gx: number[]
  gy: number[]
}
/** A margem segura do quadro: o que fica dentro dela aparece inteiro em qualquer tela. */
export const MARGEM = 0.05
/**
 * O ímã de uma caixa: os lados e o meio dela procuram os das outras camadas, os do quadro e a margem. `px` e `py` = que pontos dela procuram (0 = o começo, 1 = o fim).
 */
export function imas(b: Caixa, outras: readonly Caixa[], pe: boolean, tol: number, px: readonly number[] = [0, 0.5, 1], py: readonly number[] = px): Ima {
  const Q = quadroDoDesenho(pe)
  const linhas = (lado: number, a: 'x0' | 'y0', z: 'x1' | 'y1') => [0, lado * MARGEM, lado / 2, lado * (1 - MARGEM), lado, ...outras.flatMap((o) => [o[a], (o[a] + o[z]) / 2, o[z]])]
  const num = (ls: number[], a: number, z: number, pontos: readonly number[]) => {
    const ps = pontos.map((k) => a + (z - a) * k)
    let d = Infinity
    for (const p of ps) for (const l of ls) if (Math.abs(l - p) < Math.abs(d)) d = l - p
    if (Math.abs(d) > tol) return { d: 0, g: [] }
    return { d, g: [...new Set(ls.filter((l) => ps.some((p) => Math.abs(p + d - l) < 0.6)).map((l) => Math.round(l * 10) / 10))] }
  }
  const [x, y] = [num(linhas(Q.w, 'x0', 'x1'), b.x0, b.x1, px), num(linhas(Q.h, 'y0', 'y1'), b.y0, b.y1, py)]
  return { dx: x.d, dy: y.d, gx: x.g, gy: y.g }
}
/** As caixas em que as escolhidas podem encostar: as das outras camadas. */
export const vizinhas = (d: DesenhoLivre, ids: readonly string[]): Caixa[] => d.camadas.filter((c) => !ids.includes(c.id)).map(caixaCheia)

// ---------- tamanho ----------
/** As alças em volta da escolhida. */
export type Alca = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
export const LADO: Record<Alca, readonly [number, number]> = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] }
/** Onde fica uma caixa que mudou de tamanho com um ponto dela preso no quadro (-1, 0 ou 1 em cada eixo). */
function presa(l: Lugar, w: number, h: number, [px, py]: readonly [number, number]): { x: number; y: number; w: number; h: number } {
  const o = meioDe(l)
  const f = girado({ x: o.x + (px * l.w) / 2, y: o.y + (py * l.h) / 2 }, o, l.giro)
  const v = girado({ x: (-px * w) / 2, y: (-py * h) / 2 }, { x: 0, y: 0 }, l.giro)
  return { x: f.x + v.x - w / 2, y: f.y + v.y - h / 2, w, h }
}
const MIN_LADO = 6
/** Alguma linha dele quebrou por falta de espaço (e não onde a pessoa apertou Enter)? Ao crescer, ela quebra no mesmo lugar. */
const comLinhas = <T extends CamadaLivre>(c: T): T => (ehTexto(c) && c.h > c.px * c.lh * (c.s.trim().split('\n').length + 0.5) ? { ...c, fixa: true } : c)
/** Quantas vezes uma camada ainda pode crescer ou diminuir. */
function limitesDe(c: CamadaLivre): [number, number] {
  if (ehTexto(c)) return [Math.min(1, PX_LIVRE.min / c.px), Math.max(1, PX_LIVRE.max / c.px)]
  return [Math.min(1, MIN_LADO / Math.max(1, Math.min(c.w, c.h))), Math.max(1, 5400 / Math.max(c.w, c.h))]
}
/**
 * Uma camada esticada por uma alça até o ponto p. Pelo canto, ela cresce toda, com a letra, o traço e os cantos; pelo lado, muda só a largura ou a altura (num
 * texto, a largura das linhas). `meio` = cresce dos dois lados; `solto` = o canto também deforma.
 */
export function esticar(c: CamadaLivre, a: Alca, p: Ponto, { meio = false, solto = false } = {}): CamadaLivre {
  const [hx, hy] = LADO[a]
  const l = lugarCheio(c)
  const o = meioDe(l)
  const preso: readonly [number, number] = meio ? [0, 0] : [-hx, -hy]
  const f = girado({ x: o.x + (preso[0] * l.w) / 2, y: o.y + (preso[1] * l.h) / 2 }, o, l.giro)
  const v = girado({ x: p.x - f.x, y: p.y - f.y }, { x: 0, y: 0 }, -(l.giro ?? 0))
  const dobro = meio ? 2 : 1
  const [w, h] = [hx ? v.x * hx * dobro : l.w, hy ? v.y * hy * dobro : l.h]
  if (hx && hy && (!solto || ehTexto(c))) {
    const k = entre((w * l.w + h * l.h) / (l.w * l.w + l.h * l.h), ...limitesDe(c))
    const n = presa(l, l.w * k, l.h * k, preso)
    return comLinhas(aumentada(c, k, n.x + (c.x - l.x) * k, n.y + (c.y - l.y) * k))
  }
  if (ehTexto(c)) {
    if (!hx) return c
    const folga = folgaDoFundo(c.fundo).x * 2
    const n = presa(l, Math.max(c.px * 0.6 + folga, w), l.h, preso)
    return { ...c, x: n.x + folga / 2, y: n.y + (c.y - l.y), w: n.w - folga, fixa: true }
  }
  const n = presa(l, hx ? Math.max(MIN_LADO, w) : l.w, hy ? Math.max(c.tipo === 'forma' && c.qual === 'linha' ? 2 : MIN_LADO, h) : l.h, preso)
  return { ...c, ...n }
}
/** Várias de uma vez: o conjunto cresce pelo canto, preso no canto oposto. */
export function esticarJuntas(d: DesenhoLivre, ids: readonly string[], a: Alca, p: Ponto): DesenhoLivre {
  const b = caixaDas(d, ids)
  const [hx, hy] = LADO[a]
  if (!b || !hx || !hy) return d
  const [w, h] = [Math.max(1, b.x1 - b.x0), Math.max(1, b.y1 - b.y0)]
  const f = { x: hx > 0 ? b.x0 : b.x1, y: hy > 0 ? b.y0 : b.y1 }
  const ls = escolhidas(d, ids).map(limitesDe)
  const k = entre(((p.x - f.x) * hx * w + (p.y - f.y) * hy * h) / (w * w + h * h), Math.max(...ls.map((l) => l[0])), Math.min(...ls.map((l) => l[1])))
  return mapear(d, ids, (c) => {
    const m = meioDe(c)
    return comLinhas(aumentada(c, k, f.x + (m.x - f.x) * k - (c.w * k) / 2, f.y + (m.y - f.y) * k - (c.h * k) / 2))
  })
}
/** Até onde vai a linha de um texto que mudou, sem uma largura escolhida: até a margem do quadro, para o lado em que ele cresce. */
export function linhaLivre(c: CamadaTexto, pe: boolean): number {
  const Q = quadroDoDesenho(pe)
  const cheia = Q.w * (1 - MARGEM * 4)
  const f = folgaDoFundo(c.fundo).x
  const [a, b] = [Q.w * MARGEM + f, Q.w * (1 - MARGEM) - f]
  const meio = c.x + c.w / 2
  const vai = c.giro ? cheia : c.alinha === 'esq' ? b - c.x : c.alinha === 'dir' ? c.x + c.w - a : 2 * Math.min(meio - a, b - meio)
  return Math.max(c.w, Q.w * 0.3, Math.min(cheia, vai))
}
/** Um texto com outra medida: o alto dele e o lado em que ele se alinha ficam onde estavam, mesmo girado. */
export function comMedida(c: CamadaTexto, w: number, h: number, ponto?: readonly [number, number]): CamadaTexto {
  if (w === c.w && h === c.h) return c
  return { ...c, ...presa(c, w, h, ponto ?? [c.alinha === 'esq' ? -1 : c.alinha === 'dir' ? 1 : 0, -1]) }
}

// ---------- giro ----------
const emVolta = (g: number) => {
  const n = ((((g + 180) % 360) + 360) % 360) - 180
  return n === -180 ? 180 : n
}
/** Quanto ela gira com a alça de cima no ponto p. Perto de um ângulo redondo (de 45 em 45) ela para nele; `passo` = de quanto em quanto ela gira. */
export function giroAte(c: CamadaLivre, p: Ponto, passo = 0): number {
  const o = meioDe(c)
  const g = (Math.atan2(p.y - o.y, p.x - o.x) * 180) / Math.PI + 90
  if (passo) return emVolta(Math.round(g / passo) * passo)
  const redondo = Math.round(g / 45) * 45
  return emVolta(Math.abs(g - redondo) < 3 ? redondo : Math.round(g))
}
export const girar = (d: DesenhoLivre, ids: readonly string[], giro: number): DesenhoLivre =>
  mapear(d, ids, (c) => {
    const { giro: _, ...resto } = c
    return (emVolta(giro) ? { ...resto, giro: emVolta(giro) } : resto) as CamadaLivre
  })

// ---------- alinhar ----------
export type Alinhar = 'esq' | 'centro' | 'dir' | 'topo' | 'meio' | 'base'
/** Uma sozinha se alinha com o quadro (na margem segura); várias, umas com as outras. */
export function alinhar(d: DesenhoLivre, ids: readonly string[], como: Alinhar): DesenhoLivre {
  const Q = quadroDoDesenho(d.pe)
  const juntasDelas = caixaDas(d, ids)
  if (!juntasDelas) return d
  const alvo = ids.length > 1 ? juntasDelas : { x0: Q.w * MARGEM, y0: Q.h * MARGEM, x1: Q.w * (1 - MARGEM), y1: Q.h * (1 - MARGEM) }
  return mapear(d, ids, (c) => {
    const b = caixaCheia(c)
    const dx = como === 'esq' ? alvo.x0 - b.x0 : como === 'dir' ? alvo.x1 - b.x1 : como === 'centro' ? (alvo.x0 + alvo.x1 - b.x0 - b.x1) / 2 : 0
    const dy = como === 'topo' ? alvo.y0 - b.y0 : como === 'base' ? alvo.y1 - b.y1 : como === 'meio' ? (alvo.y0 + alvo.y1 - b.y0 - b.y1) / 2 : 0
    return dx || dy ? { ...c, x: c.x + dx, y: c.y + dy } : c
  })
}
/** Três ou mais com o mesmo espaço entre elas: a primeira e a última ficam onde estão. */
export function distribuir(d: DesenhoLivre, ids: readonly string[], eixo: 'h' | 'v'): DesenhoLivre {
  const [a, z] = eixo === 'h' ? (['x0', 'x1'] as const) : (['y0', 'y1'] as const)
  const cs = escolhidas(d, ids)
    .map((c) => ({ id: c.id, b: caixaCheia(c) }))
    .sort((p, q) => p.b[a] + p.b[z] - q.b[a] - q.b[z])
  if (cs.length < 3) return d
  const [ini, fim] = [cs[0].b[a], Math.max(...cs.map((c) => c.b[z]))]
  const vao = (fim - ini - cs.reduce((s, c) => s + c.b[z] - c.b[a], 0)) / (cs.length - 1)
  let x = ini
  const anda = new Map(cs.map((c) => {
    const passo = x - c.b[a]
    x += c.b[z] - c.b[a] + vao
    return [c.id, passo]
  }))
  return mapear(d, ids, (c) => (eixo === 'h' ? { ...c, x: c.x + anda.get(c.id)! } : { ...c, y: c.y + anda.get(c.id)! }))
}

// ---------- a ordem ----------
export type Ordem = 'frente' | 'tras' | 'sobe' | 'desce'
export function ordenar(d: DesenhoLivre, ids: readonly string[], para: Ordem): DesenhoLivre {
  const [minhas, resto] = [escolhidas(d, ids), d.camadas.filter((c) => !ids.includes(c.id))]
  if (!minhas.length || !resto.length) return d
  // (quantas das outras ficam embaixo delas)
  const agora = para === 'sobe' ? d.camadas.findLastIndex((c) => ids.includes(c.id)) - minhas.length + 1 : d.camadas.findIndex((c) => ids.includes(c.id))
  const em = para === 'frente' ? resto.length : para === 'tras' ? 0 : entre(agora + (para === 'sobe' ? 1 : -1), 0, resto.length)
  const camadas = resto.toSpliced(em, 0, ...minhas)
  return camadas.every((c, i) => c === d.camadas[i]) ? d : { ...d, camadas }
}
/** Uma camada solta noutra altura da lista (0 = embaixo de todas). */
export function porNaOrdem(d: DesenhoLivre, id: string, em: number): DesenhoLivre {
  const i = d.camadas.findIndex((c) => c.id === id)
  if (i < 0 || i === em) return d
  return { ...d, camadas: d.camadas.toSpliced(i, 1).toSpliced(em, 0, d.camadas[i]) }
}

// ---------- pôr e tirar ----------
/** Um nome que nenhuma camada deste desenho teve: é por ele que os textos de um motion acham a camada deles depois que o template muda. */
export const idCamada = () => 'c' + Math.random().toString(36).slice(2, 9)
/** O primeiro número de texto que está livre (null = o desenho já tem todos). */
export function campoLivre(d: DesenhoLivre): string | null {
  const usados = new Set(textosDo(d).map((c) => c.campo))
  for (let i = 1; i <= MAX_TEXTOS; i++) if (!usados.has('t' + i)) return 't' + i
  return null
}
export type Cheio = 'textos' | 'imagens' | 'camadas'
/** O que impede mais uma camada deste tipo (null = cabe). */
export function cheio(d: DesenhoLivre, tipo: CamadaLivre['tipo']): Cheio | null {
  if (d.camadas.length >= MAX_CAMADAS) return 'camadas'
  if (tipo === 'texto' && !campoLivre(d)) return 'textos'
  return tipo === 'imagem' && d.camadas.filter((c) => c.tipo === 'imagem').length >= MAX_IMAGENS ? 'imagens' : null
}
/** Põe cópias destas camadas em cima de todas (ou logo acima da camada `sobre`), um pouco para o lado. `nao` = o que não coube. */
export function incluir(d: DesenhoLivre, camadas: readonly CamadaLivre[], { desvio = 0, sobre }: { desvio?: number; sobre?: string } = {}): { d: DesenhoLivre; ids: string[]; nao: Cheio | null } {
  let [novo, nao]: [DesenhoLivre, Cheio | null] = [d, null]
  const ids: string[] = []
  const i = sobre ? d.camadas.findIndex((c) => c.id === sobre) : -1
  let em = i < 0 ? d.camadas.length : i + 1
  for (const c0 of camadas) {
    const falta = cheio(novo, c0.tipo)
    if (falta) {
      nao = falta
      continue
    }
    const id = idCamada()
    const c = { ...c0, id, x: c0.x + desvio, y: c0.y + desvio, ...(ehTexto(c0) && { campo: campoLivre(novo)! }) } as CamadaLivre
    novo = { ...novo, camadas: novo.camadas.toSpliced(em++, 0, c) }
    ids.push(id)
  }
  return { d: novo, ids, nao }
}
export function duplicar(d: DesenhoLivre, ids: readonly string[]) {
  const cs = escolhidas(d, ids)
  return incluir(d, cs, { desvio: 32, sobre: cs[cs.length - 1]?.id })
}
export const apagar = (d: DesenhoLivre, ids: readonly string[]): DesenhoLivre => ({ ...d, camadas: d.camadas.filter((c) => !ids.includes(c.id)) })

// ---------- o tempo ----------
/** Uma camada entra pelo menos este tempo antes do fim (s). */
export const ANTES_DO_FIM = 0.5
const centesimo = (v: number) => Math.round(v * 100) / 100
export function comDuracao(d: DesenhoLivre, dur: number): DesenhoLivre {
  const n = centesimo(entre(dur, DUR_LIVRE.min, Math.max(DUR_LIVRE.max, d.dur)))
  if (n === d.dur) return d
  const ate = n - ANTES_DO_FIM
  return { ...d, dur: n, camadas: d.camadas.map((c) => (c.quando > ate ? { ...c, quando: ate } : c)) }
}
/** Muda a hora em que as escolhidas entram, todas o mesmo tanto. */
export function adiar(d: DesenhoLivre, ids: readonly string[], ds: number): DesenhoLivre {
  const cs = escolhidas(d, ids)
  if (!cs.length) return d
  const anda = entre(ds, -Math.min(...cs.map((c) => c.quando)), d.dur - ANTES_DO_FIM - Math.max(...cs.map((c) => c.quando)))
  return Math.abs(anda) < 0.001 ? d : mapear(d, ids, (c) => ({ ...c, quando: centesimo(c.quando + anda) }))
}
/** A hora mais perto de t que vale um encaixe: a de outra camada ou, sem nenhuma por perto, um décimo redondo. */
export function horaPerto(d: DesenhoLivre, ids: readonly string[], t: number, tol: number): number {
  const outras = d.camadas.filter((c) => !ids.includes(c.id)).map((c) => c.quando)
  const perto = outras.reduce<number | null>((a, q) => (Math.abs(q - t) <= tol && (a == null || Math.abs(q - t) < Math.abs(a - t)) ? q : a), null)
  return perto ?? Math.round(t * 10) / 10
}
