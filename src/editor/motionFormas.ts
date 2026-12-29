// Os elementos gráficos que a IA tirou da referência (core/formasKit.ts), dentro dos motions: espiam por trás dos cartões, enfeitam os fundos
// de tela cheia e ficam soltos em volta da imagem nos momentos de impacto. Só os templates criados com IA têm.
import type { FormaKit } from '../core/formasKit'
import { alfa } from '../core/kits'
import { acaso, chega, cl, mola, pr, type C } from './motionBase'
import { sombra, type Ctx } from './motionEscrita'

const feitos = new Map<string, Path2D>()
function caminho(d: string): Path2D {
  let p = feitos.get(d)
  if (!p) {
    if (feitos.size > 300) feitos.clear()
    feitos.set(d, (p = new Path2D(d)))
  }
  return p
}
/** Um elemento com o meio em (0, 0) e `px` no lado maior. */
export function pintaForma(c: C, X: Ctx, f: FormaKit, px: number, cor: string = X.k.cores[f.cor]) {
  const p = caminho(f.d)
  const linha = f.tipo === 'linha'
  // (num template de contorno grosso, o elemento cheio também tem o dele)
  const lw = linha ? 8 : X.k.traco >= 4 ? Math.min(7, (X.k.traco * 100) / px) : 0
  c.save()
  // (nos templates de néon, ele também acende)
  if (X.k.grafico === 'neon') sombra(c, alfa(cor, 0.9), Math.min(40, px * 0.2))
  c.scale(px / 100, px / 100)
  c.translate(-50, -50)
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = lw
  if (!linha) {
    c.fillStyle = cor
    c.fill(p)
  }
  if (lw) {
    c.strokeStyle = linha ? cor : X.k.cores.tinta
    c.stroke(p)
  }
  c.restore()
}
/** O elemento da vez: cada motion começa por um. */
const daVez = (X: Ctx, i: number): FormaKit => X.k.formas![(Math.floor(X.n * 97.3) + i) % X.k.formas!.length]

/** Quando os elementos de um cartão acabam de entrar, contando da entrada dele (s). */
export const ESPIA = 0.75
/** Dois elementos que espiam por trás de um cartão, nos cantos. h = a altura dele agora (o cartão que cresce com a fala os leva junto). */
export function espiando(X: Ctx, w: number, inteiro: number, d: number): ((c: C, h: number, t: number) => void) | null {
  if (!X.k.formas?.length || w < 160 * X.e || inteiro < 90 * X.e) return null
  const px = Math.max(74 * X.e, Math.min(156 * X.e, Math.min(w, inteiro) * 0.5))
  const solto = X.p === 'nada'
  const de = X.n * 3.7
  return (c, h, t) => {
    for (const i of solto ? [0] : [0, 1]) {
      const u = mola(pr(t, d + 0.14 + i * 0.12, 0.46), 1.9)
      if (u <= 0) continue
      // (sem placa, um só, menor e mais para fora: ele não fica atrás das letras)
      const s = px * (solto ? 0.62 : i ? 0.78 : 1)
      c.save()
      c.translate(i ? s * 0.06 : w + s * (solto ? 0.2 : 0.02), i ? h - s * 0.02 : s * (solto ? -0.12 : 0.04))
      c.rotate((acaso(de + i) - 0.5) * 0.5 + (1 - cl(u)) * (i ? 1.6 : -1.6))
      pintaForma(c, X, daVez(X, i), s * u)
      c.restore()
    }
  }
}
/** Elementos grandes nos cantos de um fundo de tela cheia. forca = quanto eles aparecem. */
export function noFundo(X: Ctx, W: number, H: number, forca: number): ((c: C, t: number) => void) | null {
  if (!X.k.formas?.length) return null
  const M = Math.min(W, H)
  const v = H > W
  const ps: [number, number, number][] = v ? [[0.02, 0.96, 0.72], [0.98, 0.06, 0.62], [0.94, 0.86, 0.26]] : [[0.03, 0.95, 0.62], [0.97, 0.07, 0.54], [0.9, 0.93, 0.22]]
  return (c, t) =>
    ps.forEach(([x, y, r], i) => {
      const u = chega(pr(t, 0.1 + i * 0.12, 0.7))
      if (u <= 0) return
      c.save()
      c.globalAlpha *= forca * (i === 2 ? 1.6 : 1) * u
      c.translate(W * x, H * y)
      c.rotate((acaso(X.n + i * 5.1) - 0.5) * 0.7 + t * (i % 2 ? -0.05 : 0.05))
      pintaForma(c, X, daVez(X, i), M * r * (0.8 + 0.2 * u))
      c.restore()
    })
}
