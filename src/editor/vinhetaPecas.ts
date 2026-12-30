// As peças a mais dos estilos de abertura (um arquivo por família): o logo, o título e o texto em coluna, as letras soltas, as formas
// orgânicas, os raios, o grão e o metal.
import { COLA, ENTRE_PALAVRAS, letrasDe, semEspaco } from '../core/escritas'
import { texturizar } from './motionBase'
import { acaso, alfa, type C, cl, coluna, idioma, type Letra, mistura, NOITE, poeLogo, type Quadro, type Texto, texto, usar } from './vinhetaBase'

/** O tempo em degraus: a animação quadro a quadro, como a de papel. */
export const emPassos = (t: number, fps: number) => Math.floor(t * fps + 1e-6) / fps
/** De -1 a 1, sempre o mesmo para o mesmo n. */
export const treme = (n: number) => acaso(n) * 2 - 1

// ---------- o texto ----------
type Par = [deitado: number, emPe: number]
interface Medidas {
  /** O tamanho do título, a largura (fração do quadro) e quantas linhas ele pode ter. */
  px: Par
  larg?: Par
  linhas?: Par
  linha?: number
  /** O do texto menor. */
  menor?: Par
  largMenor?: Par
  linhasMenor?: number
  vao?: number
  logo?: number
  /** Altura a mais que o texto menor ocupa (a caixa dele). */
  folga?: number
  /** A altura que as três peças juntas podem ter (fração do quadro): o título encolhe para caberem. */
  cabe?: Par
}
export interface Bloco {
  T: Texto
  S: Texto | null
  /** O topo do logo, do título e do texto menor, e a altura do logo. */
  yl: number
  y1: number
  y2: number
  hl: number
}
/** O logo, o título e o texto menor, um embaixo do outro no meio do quadro. */
export function bloco(q: Quadro, f: Letra, g: Letra, o: Medidas): Bloco {
  const { c, L, A, m } = q
  const de = (p: Par) => p[q.v ? 1 : 0]
  const hl = q.logo ? (o.logo ?? 140) : 0
  const S = m.sub.trim() ? texto(c, m.sub, g, L * de(o.largMenor ?? [0.7, 0.8]), o.linhasMenor ?? 2, de(o.menor ?? [44, 44]), 1.32) : null
  const vao = o.vao ?? 38
  const resto = (hl ? hl + vao : 0) + (S ? S.alt + (o.folga ?? 0) + vao : 0)
  const T = texto(c, m.titulo, f, L * de(o.larg ?? [0.82, 0.84]), de(o.linhas ?? [2, 4]), de(o.px), o.linha ?? 1.06, Math.min(A * 0.66, A * de(o.cabe ?? [0.9, 0.9]) - resto))
  const [yl, y1, y2] = coluna(q, [hl, T.alt, S ? S.alt + (o.folga ?? 0) : 0], vao)
  return { T, S, yl, y1, y2: y2 + (o.folga ?? 0) / 2, hl }
}
/** O logo no lugar dele, crescendo. */
export function logoNo(q: Quadro, B: Bloco, k: number, x = q.cx) {
  if (!q.logo || k <= 0) return
  q.c.save()
  q.c.globalAlpha *= cl(k * 1.6)
  poeLogo(q.c, q.logo, x, B.yl + B.hl / 2, 440, B.hl, 0.7 + 0.3 * k, q.atras)
  q.c.restore()
}
/** Cada linha do título à parte: `f` recebe a linha, o número dela e o topo. */
export const porLinha = (T: Texto, y: number, f: (l: Texto, n: number, y: number) => void) => T.linhas.forEach((l, n) => f({ ...T, alt: T.lh, w: l.w, linhas: [l] }, n, y + n * T.lh))
/** A linha de base da linha n de um bloco com o topo em y. */
export const baseDa = (T: Texto, y: number, n = 0) => y + (n + 0.5) * T.lh + T.cap * 0.5 - T.ergue

export interface Solta {
  s: string
  /** A borda esquerda, a linha de base e a largura. */
  x: number
  y: number
  w: number
  /** A ordem dela no título, a linha e a palavra. */
  i: number
  n: number
  p: number
}
const lugares = new WeakMap<Texto, Omit<Solta, 'y'>[]>()
/** As letras do bloco, cada uma no lugar dela (em árabe e hebraico, a peça é a palavra inteira). Já deixa a letra pronta no canvas. */
export function soltas(c: C, T: Texto, x: number, y: number, al: 'esq' | 'meio' | 'dir' = 'meio'): Solta[] {
  usar(c, T.f, T.px)
  let ls = lugares.get(T)
  if (!ls) {
    ls = []
    let p = 0
    T.linhas.forEach((l, n) => {
      for (const w of l.ps) {
        let antes = ''
        for (const s of letrasDe(w.s)) {
          ls!.push({ s, x: w.x + (antes ? c.measureText(antes).width : 0), w: c.measureText(s).width, i: ls!.length, n, p })
          antes += s
        }
        p++
      }
    })
    lugares.set(T, ls)
  }
  return ls.map((l) => {
    const w = T.linhas[l.n].w
    return { ...l, x: l.x + (al === 'meio' ? x - w / 2 : al === 'dir' ? x - w : x), y: baseDa(T, y, l.n) }
  })
}
/** O título repartido em até `max` linhas parecidas, para os estilos em que cada linha enche a tela. */
export function emLinhas(titulo: string, max: number, min = 4): string[] {
  const junta = idioma && semEspaco(idioma) ? COLA : ' '
  const gs = titulo.trim().split(ENTRE_PALAVRAS).filter(Boolean)
  const curto = () => gs.some((g) => g.length < min)
  while (gs.length > 1 && (gs.length > max || curto())) {
    let k = 0
    const soma = (i: number) => gs[i].length + gs[i + 1].length + (curto() && gs[i].length >= min && gs[i + 1].length >= min ? 99 : 0)
    for (let i = 1; i < gs.length - 1; i++) if (soma(i) < soma(k)) k = i
    gs.splice(k, 2, gs[k] + junta + gs[k + 1])
  }
  return gs.map((g) => g.replaceAll(COLA, ''))
}
/** Escreve esticado até encher a caixa inteira, com os acentos dentro dela. */
export function esticado(c: C, s: string, f: Letra, x: number, y: number, w: number, h: number) {
  if (w <= 0 || h <= 0 || !s) return
  usar(c, f, 200)
  const m = c.measureText(s)
  const [esq, dir, asc, desc] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]
  c.save()
  c.translate(x, y)
  c.scale(w / Math.max(1, esq + dir), h / Math.max(1, asc + desc))
  c.fillText(s, esq, asc)
  c.restore()
}

// ---------- luz e sombra ----------
const escalaDe = (c: C) => {
  const m = c.getTransform()
  return Math.hypot(m.a, m.b) || 1
}
/** A sombra na medida do quadro: a do canvas não acompanha a escala. */
export function sombra(c: C, cor: string, blur: number, dy = 0, dx = 0) {
  const z = escalaDe(c)
  c.shadowColor = cor
  c.shadowBlur = blur * z
  c.shadowOffsetX = dx * z
  c.shadowOffsetY = dy * z
}
export const semSombra = (c: C) => {
  c.shadowColor = 'transparent'
}
/** Raios que saem de um ponto. */
export function raios(c: C, x: number, y: number, R: number, n: number, giro: number, cor: string | CanvasGradient, cheio = 0.5) {
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const a = giro + (i / n) * Math.PI * 2
    const b = a + (Math.PI * 2 * cheio) / n
    c.moveTo(x, y)
    c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R)
    c.lineTo(x + Math.cos(b) * R, y + Math.sin(b) * R)
    c.closePath()
  }
  c.fillStyle = cor
  c.fill()
}
/** Um clarão que apaga. */
export function clarao(q: Quadro, cor: string, k: number) {
  if (k <= 0) return
  q.c.fillStyle = alfa(cor, k)
  q.c.fillRect(0, 0, q.L, q.A)
}
/** O grão do filme, que muda várias vezes por segundo. */
export function graoVivo({ c, L, A, t }: Quadro, forca = 1, fps = 14) {
  const n = Math.floor(t * fps)
  c.save()
  c.scale(1.5, 1.5)
  c.translate(-Math.floor(acaso(n) * 220), -Math.floor(acaso(n + 40) * 220))
  texturizar(c, 'grao', 0, 0, L / 1.5 + 220, A / 1.5 + 220, forca)
  c.restore()
}
/** Metal: o céu, o horizonte escuro e o chão refletidos, entre y0 e y1. `anda` desloca o reflexo. */
export function metal(c: C, y0: number, y1: number, cor: string, anda = 0) {
  const g = c.createLinearGradient(0, y0, 0, y1)
  const h = cl(0.5 + anda)
  const claro = (k: number) => mistura(cor, '#ffffff', k)
  const escuro = (k: number) => mistura(cor, NOITE, k)
  ;([[0, claro(0.85)], [h * 0.55, claro(0.35)], [h * 0.94, escuro(0.12)], [h, escuro(0.62)], [h + (1 - h) * 0.12, escuro(0.4)], [h + (1 - h) * 0.55, claro(0.15)], [1, claro(0.8)]] as const).forEach(([k, x]) => g.addColorStop(cl(k), x))
  return g
}
/** Uma faixa de luz inclinada na posição k (0 a 1) de uma largura: pinta o texto por cima dele mesmo. */
export function reflexo(c: C, x: number, w: number, k: number, cor = '#ffffff', a = 0.9) {
  const m = x - w * 0.25 + w * 1.5 * k
  const g = c.createLinearGradient(m - w * 0.12, 0, m + w * 0.12, w * 0.08)
  g.addColorStop(0, alfa(cor, 0))
  g.addColorStop(0.5, alfa(cor, a))
  g.addColorStop(1, alfa(cor, 0))
  return g
}

// ---------- formas ----------
/** Uma forma sem quinas, que muda devagar. Com `junta`, entra no caminho aberto (o furo de um papel). */
export function organico(c: C, x: number, y: number, rx: number, ry: number, t: number, s: number, amp = 0.14, n = 7, junta = false) {
  const p = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + s
    const k = 1 + amp * (Math.sin(t * (0.7 + 0.7 * acaso(s + i)) + 6.3 * acaso(s * 3 + i)) + treme(s * 7 + i) * 0.6)
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]
  })
  const meio = (i: number): [number, number] => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2]
  if (!junta) c.beginPath()
  c.moveTo(...meio(n - 1))
  for (let i = 0; i < n; i++) c.quadraticCurveTo(p[i][0], p[i][1], ...meio(i))
  c.closePath()
}
/** Uma estrela de quatro pontas, como um brilho. */
export function cintila(c: C, x: number, y: number, r: number, cor: string, fino = 0.12) {
  if (r <= 0) return
  c.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 - Math.PI / 2
    const b = a + Math.PI / 4
    if (!i) c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    c.quadraticCurveTo(x + Math.cos(b) * r * fino, y + Math.sin(b) * r * fino, x + Math.cos(a + Math.PI / 2) * r, y + Math.sin(a + Math.PI / 2) * r)
  }
  c.fillStyle = cor
  c.fill()
}
/** Um polígono de pontas (estrela, estouro): `dentro` é o raio dos vales e `torto` o quanto cada ponta varia. */
export function pontas(c: C, x: number, y: number, rx: number, ry: number, n: number, dentro: number, giro = -Math.PI / 2, torto = 0, s = 0) {
  c.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const a = giro + (i / (n * 2)) * Math.PI * 2
    const k = (i % 2 ? dentro : 1) * (1 + torto * treme(s + i * 1.3))
    c.lineTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k)
  }
  c.closePath()
}
/** Um caminho reto por estes pontos. */
export function reta(c: C, ps: [number, number][], fecha = false) {
  c.beginPath()
  ps.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  if (fecha) c.closePath()
}
/** O sol de pontos da retícula, maiores no meio. */
export function meioTom(c: C, x: number, y: number, R: number, passo: number, giro: number, cor: string, cheio = 1) {
  if (R <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(giro)
  c.fillStyle = cor
  c.beginPath()
  const n = Math.ceil(R / passo)
  for (let a = -n; a <= n; a++)
    for (let b = -n; b <= n; b++) {
      const [px, py] = [(a + (b % 2 ? 0.5 : 0)) * passo, b * passo * 0.87]
      const d = Math.hypot(px, py) / R
      if (d > 1) continue
      const r = passo * 0.66 * Math.pow(1 - d, 0.55) * cheio
      if (r < 0.8) continue
      c.moveTo(px + r, py)
      c.arc(px, py, r, 0, Math.PI * 2)
    }
  c.fill()
  c.restore()
}
