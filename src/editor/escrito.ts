// O que um desenho escreve na tela, e onde: ele é refeito numa folha pequena, à parte, e cada texto que o canvas recebe é anotado no caminho. Assim
// nenhum dos desenhos de motion e de abertura precisa contar onde pôs as palavras. As folhas que um desenho pinta e depois copia por cima levam as
// anotações delas. Com uma imagem em `procura` (a logo), anota também onde ela foi posta.
import { juntos, type Escrito, type Lugar } from '../core/escrito'

type C = CanvasRenderingContext2D
/** O quanto se vê de uma cor (as com transparência voltam do canvas como rgba). */
const opaca = (cor: string | CanvasGradient | CanvasPattern) => (typeof cor === 'string' ? +(/^rgba\(.*,\s*([\d.]+)\)$/.exec(cor)?.[1] ?? 1) : 1)
export interface Anotado {
  textos: Escrito[]
  /** Onde cada imagem procurada apareceu. */
  imagens: Lugar[]
}
/** Mais transparente do que isto, não se vê. */
const SOME = 0.06

const cantos = (T: DOMMatrix, x0: number, y0: number, x1: number, y1: number): Lugar =>
  [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    .map(([x, y]) => {
      const [a, b] = [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f]
      return { x0: a, y0: b, x1: a, y1: b }
    })
    .reduce(juntos)

/** Pinta um quadro de w × h (px do desenho) e devolve o que foi escrito nele. Tudo acontece de uma vez: nenhum outro desenho passa por aqui. */
export function anotar(w: number, h: number, pinta: (c: C) => void, procura?: ReadonlySet<unknown>): Anotado {
  const k = Math.min(1, 480 / Math.max(w, h))
  const raiz = Object.assign(document.createElement('canvas'), { width: Math.ceil(w * k), height: Math.ceil(h * k) })
  const c = raiz.getContext('2d')!
  const folhas = new Map<HTMLCanvasElement, Anotado>()
  const da = (cv: HTMLCanvasElement) => {
    let a = folhas.get(cv)
    if (!a) folhas.set(cv, (a = { textos: [], imagens: [] }))
    return a
  }
  const P = CanvasRenderingContext2D.prototype
  const { fillText, strokeText, drawImage, clearRect } = P
  const escreve = (z: C, s: string, x: number, y: number, cor: C['fillStyle']) => {
    const f = z.globalAlpha * opaca(cor)
    if (f < SOME || !String(s).trim()) return
    const m = z.measureText(s)
    da(z.canvas).textos.push({ s: String(s), f, ...cantos(z.getTransform(), x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent) })
  }
  const copia = (z: C, im: CanvasImageSource, a: number[]) => {
    if (z.globalAlpha < SOME) return
    const folha = im instanceof HTMLCanvasElement ? folhas.get(im) : undefined
    if ((!folha && !procura?.has(im)) || im === z.canvas) return
    const [W, H] = im instanceof HTMLImageElement ? [im.naturalWidth, im.naturalHeight] : [(im as HTMLCanvasElement).width, (im as HTMLCanvasElement).height]
    const [sx, sy, sw, sh, dx, dy, dw, dh] = a.length > 4 ? a : [0, 0, W, H, a[0], a[1], a[2] ?? W, a[3] ?? H]
    const T = z.getTransform()
    const para = (l: Lugar): Lugar | null => {
      const [mx, my] = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2]
      // (copiada em tiras, cada palavra vai com a tira em que está o meio dela)
      if (mx < sx || mx >= sx + sw || my < sy || my >= sy + sh) return null
      const [kx, ky] = [dw / sw, dh / sh]
      return cantos(T, dx + (l.x0 - sx) * kx, dy + (l.y0 - sy) * ky, dx + (l.x1 - sx) * kx, dy + (l.y1 - sy) * ky)
    }
    const aqui = da(z.canvas)
    if (!folha) return void aqui.imagens.push(cantos(T, dx, dy, dx + dw, dy + dh))
    for (const t of folha.textos.slice()) {
      const l = para(t)
      if (l) aqui.textos.push({ s: t.s, f: (t.f ?? 1) * z.globalAlpha, ...l })
    }
    for (const t of folha.imagens.slice()) {
      const l = para(t)
      if (l) aqui.imagens.push(l)
    }
  }
  P.fillText = function (s, x, y, ...r) {
    escreve(this, s, x, y, this.fillStyle)
    return fillText.call(this, s, x, y, ...r)
  }
  P.strokeText = function (s, x, y, ...r) {
    escreve(this, s, x, y, this.strokeStyle)
    return strokeText.call(this, s, x, y, ...r)
  }
  P.drawImage = function (this: C, im: CanvasImageSource, ...a: number[]) {
    copia(this, im, a)
    return (drawImage as (...z: unknown[]) => void).call(this, im, ...a)
  } as typeof drawImage
  P.clearRect = function (x, y, a, b) {
    // (uma folha limpa para ser usada de novo)
    const l = cantos(this.getTransform(), x, y, x + a, y + b)
    if (l.x0 <= 1 && l.y0 <= 1 && l.x1 >= this.canvas.width - 1 && l.y1 >= this.canvas.height - 1) folhas.delete(this.canvas)
    return clearRect.call(this, x, y, a, b)
  }
  try {
    c.scale(k, k)
    pinta(c)
  } finally {
    Object.assign(P, { fillText, strokeText, drawImage, clearRect })
  }
  const { textos, imagens } = da(raiz)
  const volta = <T extends Lugar>(l: T): T => ({ ...l, x0: l.x0 / k, y0: l.y0 / k, x1: l.x1 / k, y1: l.y1 / k })
  return { textos: textos.map(volta), imagens: imagens.map(volta) }
}
