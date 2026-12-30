// As ferramentas dos estilos. Cada placa além das doze primeiras (motionPlacas.ts) é um Estilo: o material dela, como ela chega, o
// fundo da tela cheia do encerramento e como ficam os botões, os balões e as bolinhas. O arranjo dos textos vem da placa que ela
// segue (arranjoDe, em kits.ts); por isso todo estilo tem todos os tipos de motion.
import { alfa } from '../core/kits'
import { acaso, balanca, chega, cl, freia, mola, pr, quica, treme, vai, type C, type Cor } from './motionBase'
import { compor, emTexto, type Ctx, type Papel } from './motionEscrita'
import { aoCentro, type DesPlaca, type OpPlaca } from './motionPlacas'

/** O que está sendo feito com o material: a placa dos textos ou uma peça menor (um botão, um balão de conversa…). */
export interface Corpo {
  /** A cor do fundo dela e a do contorno aceso (nas vazadas, o fundo é sempre o escuro do kit). */
  cor: string
  luz: string
  tipo: 'placa' | 'botao' | 'balao' | 'disco' | 'linha' | 'marca'
  porte: 'grande' | 'medio' | 'fino'
  r: number
  n: number
  /** De que lado sai a ponta do balão. */
  lado?: 'esq' | 'dir'
}
export type Pinta = (g: C, X: Ctx, w: number, h: number, q: Corpo) => void
/** O que se mexe: t conta desde que a placa começou a entrar. */
export type Anda = (c: C, X: Ctx, w: number, h: number, q: Corpo, t: number) => void
export type Vinda = 'pula' | 'sobe' | 'bate' | 'cai' | 'abre' | 'corre' | 'gira' | 'acende' | 'dobra' | 'cresce' | 'pousa' | 'imprime' | 'blocos' | 'desenha' | 'passa' | 'espalha'
export interface Estilo {
  /** Folgas [vertical, horizontal] em volta do texto. */
  folga: [number, number]
  /** Quanto a placa leva para ficar pronta (s). */
  dura: number
  placa: (X: Ctx, w: number, h: number, o: OpPlaca, r: number, n: number) => DesPlaca
  /** A tela cheia do encerramento. */
  fundo: (X: Ctx, W: number, H: number) => (c: C, t: number) => void
  peca: Pinta
  /** O espaço a mais que o desenho ocupa [em cima, à direita, embaixo, à esquerda]: a claquete, o canhoto, o código de barras… */
  bordas?: (X: Ctx, o: OpPlaca) => [number, number, number, number]
  /** Quantas vezes por segundo ele ainda muda depois de entrar (a placa e a tela cheia). */
  vivo?: number
  vivoCheia?: number
  /** Na tela cheia, os textos vão dentro de uma placa. */
  naPlaca?: boolean
}
export interface Receita extends Omit<Estilo, 'placa' | 'peca' | 'dura'> {
  dura?: number
  vem: Vinda
  /** Quanto o desenho passa da caixa (sombras e brilhos), em px do quadro. */
  fora?: number
  /** O material parado: é pintado uma vez para cada tamanho. */
  corpo: Pinta
  /** As peças menores, quando não são o mesmo material. */
  peca?: Pinta
  /** O que se mexe por baixo e por cima dos textos. */
  anda?: Anda
  cobre?: Anda
  /** Um torto de leve, diferente em cada placa (0 = reta). */
  torto?: number
}
/** Quanto cada jeito de chegar leva (s). */
const VEM: Record<Vinda, number> = { pula: 0.5, sobe: 0.6, bate: 0.42, cai: 0.72, abre: 0.5, corre: 0.5, gira: 0.7, acende: 0.62, dobra: 0.7, cresce: 0.5, pousa: 0.4, imprime: 0.8, blocos: 0.5, desenha: 0.7, passa: 0.62, espalha: 0.8 }
/** Põe o canvas no ponto da entrada. */
export function chegando(c: C, v: Vinda, t: number, w: number, h: number, n: number, giro = 0) {
  if (t >= VEM[v]) {
    if (giro) aoCentro(c, w, h, 1, giro)
    return
  }
  const u = cl(t / VEM[v])
  const lado = acaso(n) > 0.5 ? 1 : -1
  switch (v) {
    case 'pula':
      c.globalAlpha *= cl(u * 6)
      aoCentro(c, w, h, 0.62 + 0.38 * mola(u, 2.4), giro + (1 - chega(u)) * 0.07 * lado)
      break
    case 'sobe':
      c.globalAlpha *= cl(u * 3)
      aoCentro(c, w, h, 0.95 + 0.05 * freia(u), giro, (1 - freia(u)) * 76)
      break
    case 'bate': {
      const k = cl(t / 0.18)
      c.globalAlpha *= cl(k * 2.4)
      aoCentro(c, w, h, 1 + 1.2 * (1 - k) ** 1.6, giro + (1 - k) * 0.16 * lado)
      if (t > 0.18) {
        const tr = (1 - cl((t - 0.18) / 0.24)) * 5
        c.translate(Math.sin(t * 95) * tr, Math.cos(t * 81) * tr)
      }
      break
    }
    case 'cai':
      c.globalAlpha *= cl(u * 12)
      aoCentro(c, w, h, 1, giro + (1 - chega(u)) * 0.09 * lado, -(1 - quica(u)) * (h + 300))
      break
    case 'abre': {
      const W = w * vai(u)
      if (giro) aoCentro(c, w, h, 1, giro)
      c.beginPath()
      c.rect((w - W) / 2 - 80 * u, -120, W + 160 * u, h + 240)
      c.clip()
      break
    }
    case 'corre':
      c.globalAlpha *= cl(u * 5)
      aoCentro(c, w, h, 1, giro)
      c.translate((1 - freia(u)) * -lado * (w * 0.5 + 220), 0)
      c.transform(1, 0, (1 - freia(u)) * 0.5 * lado, 1, 0, 0)
      break
    case 'gira':
      c.globalAlpha *= cl(u * 5)
      aoCentro(c, w, h, 0.08 + 0.92 * freia(u), giro - (1 - freia(u)) * Math.PI * 3)
      break
    case 'acende':
      c.globalAlpha *= u < 0.12 ? 0.7 : u < 0.22 ? 0.08 : u < 0.36 ? 0.9 : u < 0.48 ? 0.2 : u < 0.6 ? 0.75 : 1
      if (giro) aoCentro(c, w, h, 1, giro)
      break
    case 'dobra': {
      // abre para baixo, presa em cima, e balança
      const k = balanca(u, 2.4, 5)
      if (giro) aoCentro(c, w, h, 1, giro)
      c.globalAlpha *= cl(u * 8)
      c.scale(1, Math.max(0.02, k))
      break
    }
    case 'cresce': {
      const s = Math.max(0.01, mola(u, 1.7))
      c.globalAlpha *= cl(u * 6)
      c.translate(0, h)
      c.scale(s, s)
      c.translate(0, -h)
      break
    }
    case 'pousa': {
      const k = chega(u)
      c.globalAlpha *= cl(u * 4)
      aoCentro(c, w, h, 1 + 0.18 * (1 - k), giro + (1 - k) * treme(n + 1) * 0.2, -36 * (1 - k))
      break
    }
    case 'imprime':
      if (giro) aoCentro(c, w, h, 1, giro)
      // sai aos trancos, linha por linha
      c.beginPath()
      c.rect(-160, -160, w + 320, 160 + (h + 40) * (Math.floor(vai(u) * 14) / 14))
      c.clip()
      break
    case 'blocos': {
      const q = Math.max(24, Math.round(Math.max(w, h) / 14))
      const [nx, ny] = [Math.ceil((w + 40) / q), Math.ceil((h + 40) / q)]
      if (giro) aoCentro(c, w, h, 1, giro)
      c.beginPath()
      for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) if (acaso(n + a * 7.3 + b * 13.1) * 0.75 < u) c.rect(-20 + a * q, -20 + b * q, q + 0.5, q + 0.5)
      c.clip()
      break
    }
    case 'passa': {
      // uma mão de tinta por faixa, indo e voltando
      const q = Math.max(1, Math.round(h / 190))
      if (giro) aoCentro(c, w, h, 1, giro)
      c.beginPath()
      for (let i = 0; i < q; i++) {
        const L = (w + 280) * vai(cl(u * (1 + (q - 1) * 0.5) - i * 0.5))
        const [y0, y1] = [i ? (h * i) / q : -140, i < q - 1 ? (h * (i + 1)) / q : h + 140]
        c.rect(i % 2 ? w + 140 - L : -140, y0, L, y1 - y0 + 0.5)
      }
      c.clip()
      break
    }
    case 'espalha': {
      // a tinta se abre a partir de alguns pontos
      if (giro) aoCentro(c, w, h, 1, giro)
      c.globalAlpha *= cl(u * 4)
      c.beginPath()
      for (let i = 0; i < 5; i++) {
        const [x, y] = [w * (0.1 + 0.2 * i), h * (0.3 + 0.4 * acaso(n + i))]
        const r = Math.hypot(w * 0.2 + 100, h * 0.7 + 100) * chega(cl(u * 1.4 - acaso(n + i * 3.3) * 0.4))
        c.moveTo(x + r, y)
        c.arc(x, y, r, 0, 7)
      }
      c.clip()
      break
    }
    case 'desenha':
      c.globalAlpha *= cl(u * 2.2)
      if (giro) aoCentro(c, w, h, 1, giro)
      break
  }
}

// ---------- o que é pintado uma vez só ----------
interface Guardada {
  px: number
  solta: () => void
}
/** Da usada há mais tempo para a mais recente. */
const guardadas = new Set<Guardada>()
let emUso = 0
/** O teto da memória (px somados de todos os desenhos guardados). */
const CABE = 22e6
/** A escala em que um desenho aparece na tela. */
export function escalaDe(c: C) {
  const m = c.getTransform()
  return Math.hypot(m.a, m.b)
}
/**
 * Um desenho pesado (sombras, luz por dentro, texturas) que não muda: é pintado uma vez, no tamanho em que aparece, e depois só é
 * copiado. `fora` é quanto ele passa da caixa w × h. Na volta, `s` é a escala dele parado (sem a mola da entrada).
 */
export function guardado(w: number, h: number, fora: number, pinta: (g: C) => void): (c: C, s?: number) => void {
  const [W, H] = [w + fora * 2, h + fora * 2]
  let cv: HTMLCanvasElement | null = null
  let feita = 0
  const eu: Guardada = { px: 0, solta: () => void (cv = null) }
  return (c, s = escalaDe(c)) => {
    if (!(s > 0.002)) return
    const q = Math.min(2, 2 ** (Math.ceil(Math.log2(Math.max(0.06, s)) * 2 - 0.02) / 2))
    if (!cv || feita !== q) {
      if (cv) {
        guardadas.delete(eu)
        emUso -= eu.px
      }
      cv = document.createElement('canvas')
      cv.width = Math.max(1, Math.ceil(W * q))
      cv.height = Math.max(1, Math.ceil(H * q))
      feita = q
      const g = cv.getContext('2d')!
      g.scale(q, q)
      g.translate(fora, fora)
      pinta(g)
      eu.px = cv.width * cv.height
      emUso += eu.px
    } else guardadas.delete(eu)
    guardadas.add(eu)
    for (const z of guardadas) {
      if (emUso <= CABE || z === eu) break
      guardadas.delete(z)
      emUso -= z.px
      z.solta()
    }
    c.drawImage(cv, -fora, -fora, cv.width / q, cv.height / q)
  }
}

// ---------- montar um estilo ----------
export function estilo(e: Receita): Estilo {
  const fora = e.fora ?? 70
  return {
    ...e,
    dura: e.dura ?? VEM[e.vem],
    peca: e.peca ?? e.corpo,
    placa(X, w, h, o, r, n) {
      const { cores } = X.k
      const q: Corpo = { cor: X.c.fundo, luz: X.tom && X.tom !== 'fundo' ? cores[X.tom] : cores.destaque, tipo: 'placa', porte: o.porte ?? 'grande', r, n }
      const p = guardado(w, h, fora, (g) => e.corpo(g, X, w, h, q))
      const giro = o.giro ?? (e.torto ? treme(n) * e.torto : 0)
      return (c, t, dentro) => {
        const s = escalaDe(c)
        chegando(c, e.vem, t, w, h, n, giro)
        p(c, s)
        if (e.anda) {
          c.save()
          e.anda(c, X, w, h, q, t)
          c.restore()
        }
        dentro()
        if (e.cobre) {
          c.save()
          e.cobre(c, X, w, h, q, t)
          c.restore()
        }
      }
    },
  }
}
export type VindaTela = 'sobe' | 'desce' | 'cortina' | 'circulo' | 'acende' | 'lados' | 'blocos' | 'faixas' | 'imprime'
/** O fundo da tela cheia: um desenho parado que chega de um jeito e, se for o caso, o que se mexe por cima. */
export const tela =
  (vem: VindaTela, pinta: (g: C, X: Ctx, W: number, H: number) => void, anda?: (c: C, X: Ctx, W: number, H: number, t: number) => void): Estilo['fundo'] =>
  (X, W, H) => {
    const p = guardado(W, H, 0, (g) => pinta(g, X, W, H))
    return (c, t) => {
      const s = escalaDe(c)
      const u = pr(t, 0, 0.6)
      c.save()
      c.beginPath()
      if (u < 1)
        switch (vem) {
          case 'sobe':
            c.translate(0, (1 - freia(u)) * H)
            break
          case 'desce':
            c.translate(0, -(1 - freia(u)) * H)
            break
          case 'cortina':
            c.rect(0, 0, W, H * vai(u))
            c.clip()
            break
          case 'lados':
            c.rect((W / 2) * (1 - vai(u)), 0, W * vai(u), H)
            c.clip()
            break
          case 'circulo':
            c.arc(W / 2, H / 2, Math.hypot(W, H) * 0.51 * vai(u), 0, 7)
            c.clip()
            break
          case 'acende':
            c.globalAlpha *= chega(u)
            break
          case 'imprime':
            c.rect(0, 0, W, (H * Math.floor(u * 18)) / 18)
            c.clip()
            break
          case 'faixas': {
            const q = 7
            for (let i = 0; i < q; i++) c.rect(0, (H * i) / q - 0.5, W * vai(cl(u * 1.6 - i * 0.09)), H / q + 1)
            c.clip()
            break
          }
          case 'blocos': {
            const q = 60
            for (let a = 0; a * q < W; a++) for (let b = 0; b * q < H; b++) if (acaso(a * 7.3 + b * 13.1) * 0.85 < u) c.rect(a * q, b * q, q + 0.5, q + 0.5)
            c.clip()
            break
          }
        }
      p(c, s)
      anda?.(c, X, W, H, t)
      c.restore()
    }
  }

// ---------- luz e sombra ----------
/** Só a sombra de uma forma (a forma mesmo não aparece): serve de brilho, de sombra solta e de luz por dentro. */
export function soSombra(g: C, forma: (g: C) => void, cor: string, borrao: number, dx = 0, dy = 0) {
  const m = g.getTransform()
  const s = Math.hypot(m.a, m.b)
  const longe = 12000
  g.save()
  g.shadowColor = cor
  g.shadowBlur = borrao * s
  g.shadowOffsetX = dx * s + longe
  g.shadowOffsetY = dy * s
  g.setTransform(m.a, m.b, m.c, m.d, m.e - longe, m.f)
  g.fillStyle = g.strokeStyle = '#000'
  forma(g)
  g.restore()
}
/** A sombra só do lado de fora da forma: serve para o que é translúcido. */
export function porFora(g: C, p: Path2D, cor: string, borrao: number, dx = 0, dy = 0) {
  const f = new Path2D()
  f.rect(-3000, -3000, 9000, 9000)
  f.addPath(p)
  g.save()
  g.clip(f, 'evenodd')
  soSombra(g, (z) => z.fill(p), cor, borrao, dx, dy)
  g.restore()
}
/** Luz ou sombra por dentro de uma forma, encostada na borda oposta ao deslocamento. */
export function porDentro(g: C, p: Path2D, cor: string, borrao: number, dx = 0, dy = 0) {
  const f = new Path2D()
  f.rect(-3000, -3000, 9000, 9000)
  f.addPath(p)
  g.save()
  g.clip(p)
  soSombra(g, (z) => z.fill(f, 'evenodd'), cor, borrao, dx, dy)
  g.restore()
}
let rascunhos: HTMLCanvasElement[] = []
/** Uma folha limpa do tamanho e na posição de g. */
function rascunho(g: C, i: number): C {
  const cv = (rascunhos[i] ??= document.createElement('canvas'))
  if (cv.width < g.canvas.width || cv.height < g.canvas.height) {
    cv.width = Math.max(cv.width, g.canvas.width)
    cv.height = Math.max(cv.height, g.canvas.height)
  }
  const z = cv.getContext('2d')!
  z.setTransform(1, 0, 0, 1, 0, 0)
  z.globalCompositeOperation = 'source-over'
  z.globalAlpha = 1
  z.shadowColor = 'transparent'
  z.clearRect(0, 0, cv.width, cv.height)
  z.setTransform(g.getTransform())
  return z
}
const cola = (g: C, z: C) => {
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.drawImage(z.canvas, 0, 0, g.canvas.width, g.canvas.height, 0, 0, g.canvas.width, g.canvas.height)
  g.restore()
}
/** A mesma luz por dentro, para letras: `forma` enche o desenho com a cor que estiver no canvas. */
export function esculpe(g: C, forma: (g: C) => void, cor: string, borrao: number, dx = 0, dy = 0) {
  const z = rascunho(g, 0)
  z.save()
  z.fillStyle = z.strokeStyle = cor
  forma(z)
  z.globalCompositeOperation = 'destination-out'
  soSombra(z, forma, '#000', borrao, dx, dy)
  z.restore()
  cola(g, z)
}
/** Pinta só dentro de uma forma (um degradê, listras, uma textura nas letras). */
export function dentroDe(g: C, forma: (g: C) => void, pinta: (g: C) => void) {
  const z = rascunho(g, 1)
  z.save()
  pinta(z)
  z.restore()
  const m = rascunho(g, 2)
  m.save()
  m.fillStyle = m.strokeStyle = '#000'
  forma(m)
  m.restore()
  // (a pintura primeiro e o corte depois: o que ela não cobrir fica transparente)
  z.save()
  z.setTransform(1, 0, 0, 1, 0, 0)
  z.globalCompositeOperation = 'destination-in'
  z.drawImage(m.canvas, 0, 0)
  z.restore()
  cola(g, z)
}

// ---------- contornos ----------
type P2 = [number, number]
const deP2 = (ps: P2[]) => {
  const p = new Path2D()
  ps.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
  p.closePath()
  return p
}
export const redondo = (w: number, h: number, r: number | number[], x = 0, y = 0) => {
  const p = new Path2D()
  const m = Math.max(0, Math.min(w, h) / 2)
  p.roundRect(x, y, w, h, Array.isArray(r) ? r.map((v) => Math.max(0, Math.min(v, m))) : Math.max(0, Math.min(r, m)))
  return p
}
/** Cantos cortados: [em cima à esquerda, em cima à direita, embaixo à direita, embaixo à esquerda]. */
export const chanfro = (w: number, h: number, [a, b, d, e]: [number, number, number, number], x = 0, y = 0) =>
  deP2([[x + a, y], [x + w - b, y], [x + w, y + b], [x + w, y + h - d], [x + w - d, y + h], [x + e, y + h], [x, y + h - e], [x, y + a]])
/** Cantos em degraus de pixel. */
export function degraus(w: number, h: number, q: number, n = 2, x = 0, y = 0) {
  const c: P2[] = []
  for (let i = 0; i < n; i++) c.push([i * q, (n - i) * q], [i * q, (n - i - 1) * q])
  const ps: P2[] = [...c, [n * q, 0]]
  const canto = (f: (a: number, b: number) => P2, volta: boolean) => (volta ? [...ps].reverse() : ps).map(([a, b]) => f(a, b))
  return deP2([
    ...canto((a, b) => [x + a, y + b], false), ...canto((a, b) => [x + w - a, y + b], true),
    ...canto((a, b) => [x + w - a, y + h - b], false), ...canto((a, b) => [x + a, y + h - b], true),
  ])
}
/** Bordas serrilhadas, como a de um cupom: dentes em cima e embaixo, ou nos lados. */
export function dentes(w: number, h: number, d: number, o: { v?: boolean; h?: boolean } = { v: true }) {
  const ps: P2[] = []
  const nx = Math.max(2, Math.round(w / d))
  const ny = Math.max(2, Math.round(h / d))
  if (o.v) for (let i = 0; i <= nx * 2; i++) ps.push([(w * i) / (nx * 2), i % 2 ? 0 : d * 0.5])
  else ps.push([0, 0], [w, 0])
  if (o.h) for (let i = 1; i < ny * 2; i++) ps.push([i % 2 ? w : w - d * 0.5, (h * i) / (ny * 2)])
  if (o.v) for (let i = nx * 2; i >= 0; i--) ps.push([(w * i) / (nx * 2), i % 2 ? h : h - d * 0.5])
  else ps.push([w, h], [0, h])
  if (o.h) for (let i = ny * 2 - 1; i > 0; i--) ps.push([i % 2 ? 0 : d * 0.5, (h * i) / (ny * 2)])
  return deP2(ps)
}
/** Furos de selo em toda a volta. */
export function picote(w: number, h: number, passo: number, x = 0, y = 0) {
  const p = new Path2D()
  const [nx, ny] = [Math.max(3, Math.round(w / passo)), Math.max(3, Math.round(h / passo))]
  const [dx, dy] = [w / nx, h / ny]
  const r = passo * 0.3
  p.moveTo(x, y)
  for (let i = 0; i < nx; i++) {
    p.lineTo(x + dx * (i + 0.5) - r, y)
    p.arc(x + dx * (i + 0.5), y, r, Math.PI, 0, true)
  }
  p.lineTo(x + w, y)
  for (let i = 0; i < ny; i++) {
    p.lineTo(x + w, y + dy * (i + 0.5) - r)
    p.arc(x + w, y + dy * (i + 0.5), r, -Math.PI / 2, Math.PI / 2, true)
  }
  p.lineTo(x + w, y + h)
  for (let i = nx - 1; i >= 0; i--) {
    p.lineTo(x + dx * (i + 0.5) + r, y + h)
    p.arc(x + dx * (i + 0.5), y + h, r, 0, Math.PI, true)
  }
  p.lineTo(x, y + h)
  for (let i = ny - 1; i >= 0; i--) {
    p.lineTo(x, y + dy * (i + 0.5) + r)
    p.arc(x, y + dy * (i + 0.5), r, Math.PI / 2, -Math.PI / 2, true)
  }
  p.closePath()
  return p
}
/** Um bilhete: cantos mordidos e, se houver, as mordidas do picote do canhoto em x. */
export function bilhete(w: number, h: number, r: number, corte = 0) {
  const p = new Path2D()
  p.moveTo(r, 0)
  if (corte) {
    p.lineTo(corte - r * 0.7, 0)
    p.arc(corte, 0, r * 0.7, Math.PI, 0, true)
  }
  p.lineTo(w - r, 0)
  p.arc(w, 0, r, Math.PI, Math.PI / 2, true)
  p.lineTo(w, h - r)
  p.arc(w, h, r, -Math.PI / 2, Math.PI, true)
  if (corte) {
    p.lineTo(corte + r * 0.7, h)
    p.arc(corte, h, r * 0.7, 0, Math.PI, true)
  }
  p.lineTo(r, h)
  p.arc(0, h, r, 0, -Math.PI / 2, true)
  p.lineTo(0, r)
  p.arc(0, 0, r, Math.PI / 2, 0, true)
  p.closePath()
  return p
}
/** Uma forma cortada com tesoura: lados quase retos, com um ou dois cantos a mais em cada um. */
export function tesoura(w: number, h: number, n: number, amp = 10) {
  const ps: P2[] = []
  const lado = (x0: number, y0: number, x1: number, y1: number, m: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0)
    const q = Math.max(1, Math.min(4, Math.round(L / 210)))
    const [nx, ny] = [-(y1 - y0) / L, (x1 - x0) / L]
    for (let i = 0; i < q; i++) {
      const f = i ? (i + treme(n + m + i) * 0.22) / q : 0
      const d = treme(n + m * 3 + i * 1.7) * amp
      ps.push([x0 + (x1 - x0) * f + nx * d, y0 + (y1 - y0) * f + ny * d])
    }
  }
  lado(0, 0, w, 0, 1)
  lado(w, 0, w, h, 7)
  lado(w, h, 0, h, 13)
  lado(0, h, 0, 0, 19)
  return deP2(ps)
}
/** Uma borda macia que ondula (tinta que se espalhou, massinha). */
export function ondulada(w: number, h: number, n: number, amp = 8, passo = 70) {
  const ps: P2[] = []
  const lado = (x0: number, y0: number, x1: number, y1: number, m: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0)
    const q = Math.max(2, Math.round(L / passo))
    const [nx, ny] = [-(y1 - y0) / L, (x1 - x0) / L]
    for (let i = 0; i < q; i++) {
      const f = (i + 0.5) / q
      const d = treme(n + m + i * 1.7) * amp
      ps.push([x0 + (x1 - x0) * f + nx * d, y0 + (y1 - y0) * f + ny * d])
    }
  }
  lado(0, 0, w, 0, 1)
  lado(w, 0, w, h, 30)
  lado(w, h, 0, h, 60)
  lado(0, h, 0, 0, 90)
  const p = new Path2D()
  const m = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const ini = m(ps[ps.length - 1], ps[0])
  p.moveTo(...ini)
  ps.forEach((q, i) => p.quadraticCurveTo(q[0], q[1], ...m(q, ps[(i + 1) % ps.length])))
  p.closePath()
  return p
}
/** Uma nuvem: gomos em toda a volta. */
export function gomos(w: number, h: number, n: number, R = 46) {
  const p = new Path2D()
  const lado = (x0: number, y0: number, x1: number, y1: number, a: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0)
    const q = Math.max(1, Math.round(L / (R * 1.5)))
    const d = L / q
    for (let i = 0; i < q; i++) {
      const f = (i + 0.5) / q
      p.arc(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, (d / 2) * (1.06 + acaso(n + i + a * 9) * 0.12), a + Math.PI, a + Math.PI * 2)
    }
  }
  const m = R * 0.55
  lado(m, m, w - m, m, 0)
  lado(w - m, m, w - m, h - m, Math.PI / 2)
  lado(w - m, h - m, m, h - m, Math.PI)
  lado(m, h - m, m, m, -Math.PI / 2)
  p.closePath()
  return p
}
/** Uma explosão de quadrinho: pontas compridas e curtas em volta de uma caixa. */
export function explosao(w: number, h: number, n: number, q = 18, fundo = 0.8) {
  const ps: P2[] = []
  for (let i = 0; i < q * 2; i++) {
    const a = (i / (q * 2)) * Math.PI * 2
    const r = i % 2 ? fundo + acaso(n + i) * 0.05 : 1.02 + acaso(n + i) * 0.2
    // (segue a caixa, e não um círculo: assim o texto cabe dentro)
    const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.55
    ps.push([w / 2 + Math.cos(a) * (w / 2) * r * k, h / 2 + Math.sin(a) * (h / 2) * r * k])
  }
  return deP2(ps)
}
/** Um balão de fala: caixa redonda com a ponta embaixo. */
export function fala(w: number, h: number, r: number, lado: 'esq' | 'dir' = 'esq', ponta = 26) {
  const p = new Path2D()
  const R = Math.min(r, h / 2, w / 2)
  const d = lado === 'dir'
  const X = (x: number) => (d ? w - x : x)
  p.moveTo(X(R), 0)
  p.lineTo(X(w - R), 0)
  p.quadraticCurveTo(X(w), 0, X(w), R)
  p.lineTo(X(w), h - R)
  p.quadraticCurveTo(X(w), h, X(w - R), h)
  p.lineTo(X(ponta * 1.1), h)
  // a ponta curva para fora, como a dos aplicativos de mensagem
  p.quadraticCurveTo(X(ponta * 0.5), h + ponta * 0.08, X(-ponta * 0.42), h + ponta * 0.1)
  p.quadraticCurveTo(X(ponta * 0.04), h - ponta * 0.3, X(0), h - ponta * 0.95)
  p.lineTo(X(0), R)
  p.quadraticCurveTo(X(0), 0, X(R), 0)
  p.closePath()
  return p
}
/** Uma estrela de quatro pontas (o brilho). */
export function faisca(c: C, x: number, y: number, r: number, cor: Cor, giro = 0) {
  if (r <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(giro)
  c.beginPath()
  c.moveTo(0, -r)
  c.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0)
  c.quadraticCurveTo(r * 0.12, r * 0.12, 0, r)
  c.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0)
  c.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r)
  c.closePath()
  c.fillStyle = cor
  c.fill()
  c.restore()
}
/** Uma estrela (ou um selo de muitas pontas) no caminho do canvas. */
export function pontas(c: C, x: number, y: number, r: number, n = 5, fundo = 0.46, giro = 0) {
  c.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + giro + (i * Math.PI) / n
    const q = i % 2 ? r * fundo : r
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q)
  }
  c.closePath()
}

// ---------- o que vem impresso no material ----------
/** Um letreiro parado, com o meio das maiúsculas em y. Devolve a largura. */
export function letreiro(g: C, X: Ctx, s: string, x: number, y: number, px: number, cor: Cor, o: { papel?: Papel; esp?: number; peso?: number; al?: 'esq' | 'centro' | 'dir'; caixa?: boolean; a?: number } = {}): number {
  const B = compor(X, s, { papel: o.papel ?? 'detalhe', px, larg: 1e5, linhas: 1, d: 0, esp: o.esp, peso: o.peso, caixa: o.caixa })
  if (!B.ls.length) return 0
  g.save()
  if (o.a != null) g.globalAlpha *= o.a
  g.font = B.font
  g.letterSpacing = B.esp + 'px'
  g.textBaseline = 'alphabetic'
  g.textAlign = 'left'
  g.fillStyle = cor
  g.fillText(emTexto(B.ls[0].ps), x - (o.al === 'centro' ? B.w / 2 : o.al === 'dir' ? B.w : 0), y + B.cap / 2 - B.sobe)
  g.restore()
  return B.w
}
/** Um código de barras. */
export function codigoBarras(g: C, x: number, y: number, w: number, h: number, n: number, cor: Cor) {
  g.fillStyle = cor
  let a = 0
  for (let i = 0; a < w; i++) {
    const l = [2, 3, 5, 8][Math.floor(acaso(n + i) * 4)]
    if (a + l > w) break
    g.fillRect(x + a, y, l, h)
    a += l + [2, 3, 4, 6][Math.floor(acaso(n + i * 3.3 + 1) * 4)]
  }
}
/** Pontos de retícula que crescem de um lado para o outro (0 a 1 em cada ponta). */
export function reticula(g: C, x: number, y: number, w: number, h: number, passo: number, cor: Cor, de: (fx: number, fy: number) => number, giro = 0.5) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.fillStyle = cor
  g.beginPath()
  const [cs, sn] = [Math.cos(giro), Math.sin(giro)]
  const R = Math.hypot(w, h) / 2 + passo
  const [cx, cy] = [x + w / 2, y + h / 2]
  for (let a = -R; a < R; a += passo)
    for (let b = -R; b < R; b += passo) {
      const [px, py] = [cx + a * cs - b * sn, cy + a * sn + b * cs]
      if (px < x - passo || px > x + w + passo || py < y - passo || py > y + h + passo) continue
      const r = passo * 0.72 * Math.sqrt(cl(de((px - x) / w, (py - y) / h)) / 1.05)
      if (r < 0.35) continue
      g.moveTo(px + r, py)
      g.arc(px, py, r, 0, 7)
    }
  g.fill()
  g.restore()
}
/** Listras inclinadas numa caixa. */
export function listradas(g: C, x: number, y: number, w: number, h: number, passo: number, cor: Cor, cheio = 0.5, inc = 1) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.fillStyle = cor
  g.beginPath()
  const d = h * inc
  for (let a = -Math.abs(d) - passo; a < w + Math.abs(d) + passo; a += passo) {
    g.moveTo(x + a, y + h)
    g.lineTo(x + a + passo * cheio, y + h)
    g.lineTo(x + a + passo * cheio + d, y)
    g.lineTo(x + a + d, y)
  }
  g.fill()
  g.restore()
}
/** Uma costura: tracinhos seguindo o contorno. */
export function costura(g: C, p: Path2D, cor: string, lw = 4, passo = 15) {
  g.save()
  g.lineCap = 'round'
  g.setLineDash([passo * 0.62, passo * 0.62])
  g.strokeStyle = alfa('#000000', 0.28)
  g.lineWidth = lw
  g.translate(0, lw * 0.55)
  g.stroke(p)
  g.translate(0, -lw * 0.55)
  g.strokeStyle = cor
  g.stroke(p)
  g.restore()
}
