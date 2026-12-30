// O que os Letterings têm em comum: a palavra medida letra por letra e os jeitos de montar cada letra.
import { letrasDe } from '../core/escritas'
import { chega, cl, mola, pr, quica, riscar, vai, type C } from './motionBase'
import { compor, emTexto, moMed, type Ctx } from './motionEscrita'
import { escalaDe, guardado } from './motionEstilo'
import { peca, type Peca, type Som } from './motionPecas'

export interface Letra {
  s: string
  /** Onde ela começa e o tamanho dela. */
  x: number
  w: number
}
/** As medidas da palavra montada: a linha de base é y = 0 na pintura e y = cap nos enfeites. */
export interface Medida {
  w: number
  cap: number
  px: number
  ls: Letra[]
  font: string
  esp: number
}
type Enfeite = (c: C, t: number, k: number, m: Medida) => void
/** Uma palavra letra por letra, no maior tamanho que cabe na largura. */
export function soletra(X: Ctx, s: string, px: number, larg: number, o: { ital?: boolean; esp?: number; peso?: number } = {}) {
  const B = compor(X, s, { papel: 'titulo', px, larg, linhas: 1, min: 0.2, d: 0, ital: o.ital, esp: o.esp, peso: o.peso })
  const p = emTexto(B.ls[0]?.ps)
  const m = moMed()
  m.font = B.font
  m.letterSpacing = B.esp + 'px'
  const ls: Letra[] = []
  const cs = letrasDe(p)
  cs.forEach((z, i) => {
    const x = i ? m.measureText(cs.slice(0, i).join('')).width : 0
    ls.push({ s: z, x, w: m.measureText(z).width - B.esp })
  })
  return { B, ls, w: B.w }
}
export const comLetra = (c: C, font: string, esp = 0) => {
  c.font = font
  c.letterSpacing = esp + 'px'
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
}
export const larguraLet = (X: Ctx) => (X.v ? 900 : 740)
/** Quando cada letra entra (s) e o quanto a última demora. */
export const cadencia = (n: number, passo = 0.06, max = 0.55) => Math.min(passo, max / Math.max(1, n))

/** Como as letras de um volume chegam. */
export type VemLetra = 'pula' | 'cai' | 'sobe' | 'bate' | 'passa' | 'acende' | 'vira' | 'derrete' | 'junto'
/**
 * Uma palavra com volume (metal, neon, balão, giz…): as camadas são pintadas uma vez só, e as letras chegam em fatias dela.
 * `pinta` recebe `escreve`, que enche (ou risca) a palavra inteira no canvas em que estiver; a linha de base é (0, 0).
 */
export function emVolume(
  X: Ctx, s: string,
  o: {
    px?: number
    larg?: number
    esp?: number
    peso?: number
    ital?: boolean
    /** Quanto as camadas passam das letras (px) e a altura da caixa (em alturas de maiúscula). */
    fora?: number
    alto?: number
    vem?: VemLetra
    passo?: number
    L?: number
    d?: number
    som?: Som[]
    /** Enfeites que se mexem, por baixo e por cima; k = quanto a palavra já chegou (0 a 1). */
    baixo?: Enfeite
    cima?: Enfeite
  },
  pinta: (g: C, escreve: (g: C, risco?: boolean) => void, m: Medida) => void,
): Peca {
  const { B, ls, w } = soletra(X, s, (o.px ?? 200) * X.e, o.larg ?? larguraLet(X), { esp: o.esp, peso: o.peso, ital: o.ital })
  const pal = ls.map((l) => l.s).join('')
  const fora = o.fora ?? 60
  const h = B.cap * (o.alto ?? 1.5)
  const m = { w, cap: B.cap, px: B.px, ls, font: B.font, esp: B.esp }
  // (acima e abaixo sobra uma altura de letra, para os acentos e as pernas)
  const F = fora + B.px * 0.5
  const p = guardado(w, B.cap, F, (g) => {
    g.translate(0, B.cap)
    comLetra(g, B.font, B.esp)
    g.lineJoin = 'round'
    pinta(g, (z, risco) => {
      comLetra(z, B.font, B.esp)
      if (risco) riscar(z, pal, 0, 0)
      else z.fillText(pal, 0, 0)
    }, m)
  })
  const d = o.d ?? 0.04
  const vem = o.vem ?? 'pula'
  const passo = vem === 'junto' || vem === 'passa' ? 0 : cadencia(ls.length, o.passo)
  const L = o.L ?? { pula: 0.5, cai: 0.62, sobe: 0.55, bate: 0.24, passa: 0.75, acende: 0.6, vira: 0.45, derrete: 0.6, junto: 0.5 }[vem]
  const fim = d + passo * (ls.length - 1) + L
  return peca(w, h, fim, (c, x, y, t) => {
    if (t < d) return
    const s = escalaDe(c)
    c.save()
    c.translate(x, y + (h - B.cap) / 2 - B.sobe)
    const k = cl((t - d) / (fim - d))
    if (o.baixo) {
      c.save()
      o.baixo(c, t, k, m)
      c.restore()
    }
    if (t >= fim) p(c, s)
    else if (vem === 'passa') {
      c.save()
      c.beginPath()
      c.rect(-F, -F, F + (w + F) * vai(k), B.cap + F * 2)
      c.clip()
      p(c, s)
      c.restore()
    } else if (vem === 'junto') {
      c.save()
      const u = cl(k)
      c.globalAlpha *= cl(u * 5)
      c.translate(w / 2, B.cap / 2)
      const e = 0.55 + 0.45 * mola(u, 2.2)
      c.scale(e, e)
      c.translate(-w / 2, -B.cap / 2)
      p(c, s)
      c.restore()
    } else
      ls.forEach((l, i) => {
        const u = pr(t, d + i * passo, L)
        if (u <= 0) return
        // a fatia vai até o meio do vão entre uma letra e outra
        const a = i ? (l.x + ls[i - 1].x + ls[i - 1].w) / 2 : -F
        const b = i < ls.length - 1 ? (l.x + l.w + ls[i + 1].x) / 2 : w + F
        const [cx, cy] = [l.x + l.w / 2, B.cap / 2]
        c.save()
        c.translate(cx, cy)
        if (vem === 'pula') {
          c.globalAlpha *= cl(u * 6)
          const e = Math.max(0.01, mola(u, 2.6))
          c.scale(e, e)
        } else if (vem === 'cai') {
          c.globalAlpha *= cl(u * 8)
          c.translate(0, -(1 - quica(u)) * B.px * 1.7)
          c.rotate((1 - chega(u)) * (i % 2 ? 0.5 : -0.5))
        } else if (vem === 'sobe') {
          c.globalAlpha *= cl(u * 3)
          c.translate(0, (1 - chega(u)) * B.px * 0.6)
        } else if (vem === 'bate') {
          c.globalAlpha *= cl(u * 4)
          const e = 1 + 1.5 * (1 - u) ** 2
          c.scale(e, e)
        } else if (vem === 'vira') c.scale(1, Math.max(0.02, Math.abs(Math.cos((1 - chega(u)) * Math.PI * 1.5))))
        else if (vem === 'derrete') {
          c.globalAlpha *= cl(u * 3)
          const e = mola(u, 1.6)
          c.scale(2 - e, Math.max(0.02, e))
        } else c.globalAlpha *= u < 0.15 ? 0.7 : u < 0.28 ? 0.06 : u < 0.42 ? 0.9 : u < 0.55 ? 0.2 : u < 0.66 ? 0.75 : 1
        c.translate(-cx, -cy)
        c.beginPath()
        c.rect(a, -F, b - a, B.cap + F * 2)
        c.clip()
        p(c, s)
        c.restore()
      })
    if (o.cima) {
      c.save()
      o.cima(c, t, k, m)
      c.restore()
    }
    c.restore()
  }, o.som ?? (vem === 'passa' || vem === 'junto' ? [[d, 'entra']] : ls.map((_, i): Som => [d + i * passo, 'item', 0.86 + i * 0.05])))
}
/** Cada letra numa peça própria (um cartão, uma plaquinha, um recorte…), todas com a mesma altura. */
export function emPecas(
  X: Ctx, s: string,
  o: { px?: number; larg?: number; esp?: number; peso?: number; passo?: number; L?: number; d?: number; vao?: number; /** Folga em volta da letra (em frações do tamanho). */ pad?: number; min?: number; alto?: number; som?: Som[]; igual?: boolean },
  des: (c: C, l: Letra, m: { lw: number; h: number; cap: number; px: number; i: number; u: number; t: number; s: number }) => void,
): Peca {
  const pad0 = o.pad ?? 0.16
  const alvo = o.larg ?? larguraLet(X)
  const monta = (px: number) => {
    const { B, ls } = soletra(X, s, px, 1e5, { esp: 0, peso: o.peso })
    const pad = B.px * pad0
    const maior = Math.max(...ls.map((l) => l.w))
    let x = 0
    const ps = ls.map((l) => {
      const lw = Math.max(o.igual ? maior : l.w, B.px * (o.min ?? 0.3)) + pad * 2
      const p = { ...l, x, lw }
      x += lw + B.px * (o.vao ?? 0.04)
      return p
    })
    return { B, ps, w: x - B.px * (o.vao ?? 0.04) }
  }
  let q = monta((o.px ?? 150) * X.e)
  if (q.w > alvo) q = monta(((o.px ?? 150) * X.e * alvo) / q.w)
  const { B, ps, w } = q
  const h = B.cap * (o.alto ?? 1.7)
  const passo = cadencia(ps.length, o.passo)
  const L = o.L ?? 0.5
  const d = o.d ?? 0.04
  return peca(w, h, d + passo * (ps.length - 1) + L, (c, x, y, t) => {
    const s = escalaDe(c)
    ps.forEach((l, i) => {
      const u = pr(t, d + i * passo, L)
      if (u <= 0) return
      c.save()
      c.translate(x + l.x + l.lw / 2, y + h / 2)
      comLetra(c, B.font)
      des(c, l, { lw: l.lw, h, cap: B.cap - B.sobe * 2, px: B.px, i, u, t, s })
      c.restore()
    })
  }, o.som ?? ps.map((_, i): Som => [d + i * passo, 'item', 0.86 + i * 0.05]))
}
