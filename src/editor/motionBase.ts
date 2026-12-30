// O básico do desenho dos motions: o ritmo das entradas, o acaso que se repete, os papéis e traços feitos à mão, as texturas e os
// ícones. Nada aqui sabe o que é um kit.
import { letrasLigadas } from '../core/escritas'
import { alfa, rgbDe } from '../core/kits'

export type C = CanvasRenderingContext2D
export type Cor = string | CanvasGradient | CanvasPattern

// ---------- ritmo ----------
export const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
/** Quanto já passou (0 a 1) de algo que começa em d e dura L. */
export const pr = (t: number, d: number, L: number) => cl((t - d) / L)
/** Chega depressa e pousa devagar. */
export const chega = (x: number) => 1 - Math.pow(1 - cl(x), 3)
export const freia = (x: number) => 1 - Math.pow(1 - cl(x), 5)
/** Sai devagar, corre e pousa devagar. */
export const vai = (x: number) => {
  const p = cl(x)
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
}
/** Passa do ponto e volta (f = quanto passa). */
export const mola = (x: number, f = 1.7) => {
  const p = cl(x) - 1
  return 1 + (f + 1) * p * p * p + f * p * p
}
/** Uma mola de verdade: passa do ponto, volta e balança um pouco até parar. */
export const balanca = (x: number, f = 3, amor = 6) => (x >= 1 ? 1 : 1 - Math.exp(-amor * cl(x)) * Math.cos(f * Math.PI * cl(x)))

/** Cai e quica até parar. */
export const quica = (x: number) => {
  const p = cl(x)
  if (p < 0.5) return (p / 0.5) ** 2
  if (p < 0.78) return 1 - 0.2 * (1 - ((p - 0.64) / 0.14) ** 2)
  return 1 - 0.05 * Math.max(0, 1 - ((p - 0.89) / 0.11) ** 2)
}

// ---------- acaso ----------
/** Um número de 0 a 1 que parece sorteado, sempre o mesmo para o mesmo n. */
export const acaso = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
/** De -1 a 1. */
export const treme = (n: number) => acaso(n) * 2 - 1
export function semente(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return ((h >>> 0) % 9973) / 7
}

// ---------- formas ----------
export function rr(c: C, x: number, y: number, w: number, h: number, r: number | number[]) {
  const m = Math.max(0, Math.min(Math.abs(w), Math.abs(h)) / 2)
  c.beginPath()
  c.roundRect(x, y, w, h, Array.isArray(r) ? r.map((v) => Math.max(0, Math.min(v, m))) : Math.max(0, Math.min(r, m)))
}
export function caixa(c: C, x: number, y: number, w: number, h: number, r: number | number[], cor: Cor) {
  if (w <= 0 || h <= 0) return
  c.fillStyle = cor
  if (!r) return c.fillRect(x, y, w, h)
  rr(c, x, y, w, h, r)
  c.fill()
}
export function disco(c: C, x: number, y: number, r: number, cor: Cor) {
  if (r <= 0) return
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = cor
  c.fill()
}
/** Um paralelogramo: os lados inclinam `inc` px do pé ao topo. */
export function inclinada(c: C, x: number, y: number, w: number, h: number, inc: number) {
  c.beginPath()
  c.moveTo(x + inc, y)
  c.lineTo(x + w + inc, y)
  c.lineTo(x + w - inc, y + h)
  c.lineTo(x - inc, y + h)
  c.closePath()
}
type P2 = [number, number]
/** Uma linha por vários pontos, só até k (0 a 1) do caminho. */
export function linhaAte(c: C, pts: P2[], k: number) {
  if (k <= 0 || pts.length < 2) return
  let total = 0
  const ds = pts.slice(1).map((p, i) => {
    const d = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])
    total += d
    return d
  })
  let falta = total * Math.min(1, k)
  c.beginPath()
  c.moveTo(pts[0][0], pts[0][1])
  for (let i = 0; i < ds.length && falta > 0; i++) {
    const f = Math.min(1, falta / (ds[i] || 1))
    c.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f)
    falta -= ds[i]
  }
}
/** O ponto em k (0 a 1) do caminho. */
export function pontoEm(pts: P2[], k: number): P2 {
  const ds = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
  let falta = ds.reduce((a, b) => a + b, 0) * cl(k)
  for (let i = 0; i < ds.length; i++) {
    if (falta <= ds[i]) {
      const f = falta / (ds[i] || 1)
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]
    }
    falta -= ds[i]
  }
  return pts[pts.length - 1]
}
/** Os pontos de uma curva macia que passa por todos (Catmull-Rom), para os gráficos de linha. */
export function curvaPor(ps: P2[], por = 14): P2[] {
  if (ps.length < 3) return ps
  const out: P2[] = [ps[0]]
  for (let i = 0; i < ps.length - 1; i++) {
    const [a, b, d, e] = [ps[Math.max(0, i - 1)], ps[i], ps[i + 1], ps[Math.min(ps.length - 1, i + 2)]]
    for (let s = 1; s <= por; s++) {
      const t = s / por
      const q = (k: 0 | 1) => {
        const m1 = (d[k] - a[k]) * 0.36
        const m2 = (e[k] - b[k]) * 0.36
        return (2 * t ** 3 - 3 * t ** 2 + 1) * b[k] + (t ** 3 - 2 * t ** 2 + t) * m1 + (-2 * t ** 3 + 3 * t ** 2) * d[k] + (t ** 3 - t ** 2) * m2
      }
      out.push([q(0), q(1)])
    }
  }
  return out
}

// ---------- feito à mão ----------
/** Os pontos de um risco à mão de a até b: treme um pouco e não chega bem reto. */
export function risco(x0: number, y0: number, x1: number, y1: number, n: number, amp = 2.2, passo = 26): P2[] {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1
  const q = Math.max(3, Math.round(L / passo))
  const nx = -(y1 - y0) / L
  const ny = (x1 - x0) / L
  const arco = treme(n * 3.1) * Math.min(7, L * 0.012)
  return Array.from({ length: q + 1 }, (_, i): P2 => {
    const f = i / q
    const d = treme(n + i * 1.37) * amp + Math.sin(f * Math.PI) * arco
    return [x0 + (x1 - x0) * f + nx * d, y0 + (y1 - y0) * f + ny * d]
  })
}
/** Uma volta em torno de uma caixa, como a de uma caneta: passa um pouco do começo. */
export function volta(cx: number, cy: number, rx: number, ry: number, n: number, voltas = 1.12): P2[] {
  const q = 46
  const ini = -2.2 + treme(n) * 0.3
  return Array.from({ length: q + 1 }, (_, i): P2 => {
    const f = i / q
    const a = ini + f * voltas * Math.PI * 2
    const r = 1 + treme(n + 7) * 0.02 + Math.sin(a * 2 + n) * 0.022 + f * 0.05
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]
  })
}
const papeis = new Map<string, Path2D>()
function doMapa(k: string, faz: () => Path2D): Path2D {
  let p = papeis.get(k)
  if (!p) {
    if (papeis.size > 500) papeis.clear()
    papeis.set(k, (p = faz()))
  }
  return p
}
/** O contorno de um papel rasgado: em cima e embaixo ele rasga mais; dos lados, quase reto. */
export function rasgado(w: number, h: number, n: number, amp = 5, lados = 0.35): Path2D {
  const [W, H] = [Math.round(w), Math.round(h)]
  return doMapa('r' + W + 'x' + H + '|' + n.toFixed(2) + '|' + amp + '|' + lados, () => {
    const pts: P2[] = []
    const lado = (x0: number, y0: number, x1: number, y1: number, a: number, m: number) => {
      const L = Math.hypot(x1 - x0, y1 - y0)
      const q = Math.max(3, Math.round(L / 11))
      const [nx, ny] = [-(y1 - y0) / L, (x1 - x0) / L]
      for (let i = 0; i < q; i++) {
        const f = i / q
        const d = treme(n + m + i * 1.91) * a * 0.7 + Math.sin(f * 9 + n + m) * a * 0.6 + (acaso(n + m + i * 0.77) > 0.93 ? a * 0.9 : 0)
        pts.push([x0 + (x1 - x0) * f + nx * d, y0 + (y1 - y0) * f + ny * d])
      }
    }
    lado(0, 0, W, 0, amp, 1)
    lado(W, 0, W, H, amp * lados, 40)
    lado(W, H, 0, H, amp, 80)
    lado(0, H, 0, 0, amp * lados, 120)
    const p = new Path2D()
    pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
    p.closePath()
    return p
  })
}
/** O traço de uma caneta marca-texto: pontas tortas e borda irregular. */
export function pincelada(w: number, h: number, n: number): Path2D {
  const [W, H] = [Math.round(w), Math.round(h)]
  return doMapa('p' + W + 'x' + H + '|' + n.toFixed(2), () => {
    const p = new Path2D()
    const q = Math.max(4, Math.round(W / 34))
    p.moveTo(-H * 0.1, H * (0.2 + acaso(n) * 0.12))
    for (let i = 0; i <= q; i++) p.lineTo((W * i) / q, treme(n + i * 2.3) * H * 0.045)
    p.lineTo(W + H * 0.12, H * 0.3)
    p.lineTo(W + H * 0.02, H * 0.6)
    p.lineTo(W + H * 0.08, H * 0.92)
    for (let i = q; i >= 0; i--) p.lineTo((W * i) / q, H + treme(n + 60 + i * 1.7) * H * 0.045)
    p.lineTo(-H * 0.05, H * 0.7)
    p.closePath()
    return p
  })
}

/** Uma pincelada de tinta grossa, com as cerdas aparecendo nas pontas, até k (0 a 1) da largura. */
export function pincelSeco(c: C, w: number, h: number, n: number, cor: Cor, k = 1) {
  if (k <= 0) return
  const q = Math.max(9, Math.min(30, Math.round(h / 6)))
  c.save()
  c.strokeStyle = cor
  c.lineCap = 'round'
  // cada cerda começa e acaba num ponto; as de fora são mais curtas
  for (let i = 0; i < q; i++) {
    const f = (i + 0.5) / q
    const beira = Math.abs(f - 0.5) * 2
    const a = -h * 0.1 + (acaso(n + i * 3.1) * 0.34 + beira ** 3 * 0.3) * h
    const b = w + h * 0.16 - (acaso(n + i * 5.7) * 0.62 + beira ** 3 * 0.35) * h
    const y = f * h + treme(n + i) * 1.4
    const curva = treme(n * 1.7) * h * 0.05
    const X = a + (b - a) * k
    if (X <= a) continue
    c.lineWidth = (h / q) * (1.35 + acaso(n + i * 9.1) * 0.5)
    c.globalAlpha = 1
    c.beginPath()
    c.moveTo(a, y + treme(n + i * 2.3) * 2)
    c.quadraticCurveTo((a + X) / 2, y + curva, X, y + treme(n + i * 4.9) * 2)
    c.stroke()
  }
  c.restore()
}

// ---------- o contorno das letras ----------
interface Contorno {
  cv: HTMLCanvasElement
  /** Do canto da folha até o ponto em que o texto começa (px do desenho). */
  x: number
  y: number
  /** Pontos da folha em cada px do desenho. */
  k: number
}
const contornos = new Map<string, Contorno>()
/**
 * O contorno de um texto, no lugar de `strokeText`. No árabe e no hindi cada letra entra um pouco na vizinha, e o risco de uma aparecia por
 * dentro da outra: ali ele é feito à parte, só do lado de fora, e o miolo das letras é recortado. Só o traço fino pede isso: os grossos são
 * camadas que ficam por baixo da letra cheia.
 */
export function riscar(c: C, s: string, x: number, y: number) {
  const px = parseFloat(/([\d.]+)px/.exec(c.font)?.[1] ?? '0')
  if (!letrasLigadas(s) || c.lineWidth > Math.max(4.1, px * 0.036)) return c.strokeText(s, x, y)
  const T = c.getTransform()
  // (a nitidez acompanha o tamanho em que a palavra aparece, em degraus: num zoom, a folha não é refeita a cada quadro)
  const k = 2 ** (Math.ceil(Math.log2(Math.min(4, Math.max(0.1, Math.hypot(T.a, T.b)))) * 4) / 4)
  const cor = c.strokeStyle
  const tracos = c.getLineDash()
  // (um degradê é desenhado de novo: ele muda com o lugar do texto)
  const chave = typeof cor === 'string' ? [s, c.font, c.letterSpacing, c.textAlign, c.textBaseline, c.lineWidth, c.lineJoin, cor, k, ...tracos, tracos.length && c.lineDashOffset].join('|') : ''
  let d = chave ? contornos.get(chave) : undefined
  if (!d) {
    const m = c.measureText(s)
    const f = c.lineWidth * 1.5 + 2
    const [esq, alto] = [m.actualBoundingBoxLeft + f, m.actualBoundingBoxAscent + f]
    const cv = document.createElement('canvas')
    cv.width = Math.max(1, Math.ceil((esq + m.actualBoundingBoxRight + f) * k))
    cv.height = Math.max(1, Math.ceil((alto + m.actualBoundingBoxDescent + f) * k))
    const z = cv.getContext('2d')!
    z.setTransform(k, 0, 0, k, (esq - x) * k, (alto - y) * k)
    z.font = c.font
    z.letterSpacing = c.letterSpacing
    z.textAlign = c.textAlign
    z.textBaseline = c.textBaseline
    z.lineJoin = c.lineJoin
    z.lineCap = c.lineCap
    z.miterLimit = c.miterLimit
    z.setLineDash(tracos)
    z.lineDashOffset = c.lineDashOffset
    z.lineWidth = c.lineWidth * 2
    z.strokeStyle = cor
    z.strokeText(s, x, y)
    z.globalCompositeOperation = 'destination-out'
    z.fillText(s, x, y)
    d = { cv, x: esq, y: alto, k }
    if (chave) {
      if (contornos.size > 11) contornos.delete(contornos.keys().next().value!)
      contornos.set(chave, d)
    }
  }
  c.drawImage(d.cv, x - d.x, y - d.y, d.cv.width / k, d.cv.height / k)
}

// ---------- texturas (um ladrilho de cada, feito uma vez) ----------
const ladrilhos = new Map<string, HTMLCanvasElement>()
function ladrilho(k: string, lado: number, faz: (c: C, L: number) => void) {
  let cv = ladrilhos.get(k)
  if (!cv) {
    cv = document.createElement('canvas')
    cv.width = cv.height = lado
    faz(cv.getContext('2d')!, lado)
    ladrilhos.set(k, cv)
  }
  return cv
}
function granulado(c: C, L: number, forca: number) {
  const d = c.createImageData(L, L)
  for (let i = 0; i < L * L; i++) {
    const r = acaso(i * 0.7313 + 5)
    d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = r > 0.5 ? 255 : 0
    d.data[i * 4 + 3] = Math.abs(r - 0.5) * 2 * forca
  }
  c.putImageData(d, 0, 0)
}
const padroes = new WeakMap<C, Map<string, CanvasPattern>>()
/** Enche o que está recortado com a textura (`fundo` escuro usa o claro dela). */
export function texturizar(c: C, qual: 'papel' | 'grao', x: number, y: number, w: number, h: number, forca = 1) {
  let ps = padroes.get(c)
  if (!ps) padroes.set(c, (ps = new Map()))
  let p = ps.get(qual)
  if (!p) {
    const cv =
      qual === 'grao'
        ? ladrilho('grao', 220, (g, L) => granulado(g, L, 34))
        : ladrilho('papel', 320, (g, L) => {
            granulado(g, L, 20)
            // (o que passa de uma borda do ladrilho volta pela outra: as emendas não aparecem)
            const emTodas = (f: (dx: number, dy: number) => void) => [-L, 0, L].forEach((dx) => [-L, 0, L].forEach((dy) => f(dx, dy)))
            // as fibras
            for (let i = 0; i < 90; i++)
              emTodas((dx, dy) => {
                const [a, b] = [acaso(i * 3.3) * L + dx, acaso(i * 5.7) * L + dy]
                g.strokeStyle = acaso(i) > 0.45 ? 'rgba(90,70,40,.10)' : 'rgba(255,255,255,.30)'
                g.lineWidth = 0.6 + acaso(i * 7) * 0.9
                g.beginPath()
                g.moveTo(a, b)
                g.quadraticCurveTo(a + treme(i * 9) * 18, b + treme(i * 11) * 18, a + treme(i * 13) * 26, b + treme(i * 17) * 26)
                g.stroke()
              })
            // as manchas
            for (let i = 0; i < 5; i++)
              emTodas((dx, dy) => {
                const [a, b, r] = [acaso(i * 21.1) * L + dx, acaso(i * 33.7) * L + dy, 40 + acaso(i * 8.1) * 60]
                const m = g.createRadialGradient(a, b, 0, a, b, r)
                m.addColorStop(0, 'rgba(120,90,40,.035)')
                m.addColorStop(1, 'rgba(120,90,40,0)')
                g.fillStyle = m
                g.fillRect(0, 0, L, L)
              })
          })
    p = c.createPattern(cv, 'repeat')!
    ps.set(qual, p)
  }
  c.save()
  c.globalAlpha *= forca
  c.fillStyle = p
  c.fillRect(x, y, w, h)
  c.restore()
}
/** As tramas de um material: a retícula de impressão, as linhas de uma TV, um tecido e a sujeira de uma fotocópia. */
export function trama(c: C, qual: 'reticula' | 'varredura' | 'tecido' | 'toner', x: number, y: number, w: number, h: number, cor: string, forca = 1) {
  let ps = padroes.get(c)
  if (!ps) padroes.set(c, (ps = new Map()))
  const k = qual + cor
  let p = ps.get(k)
  if (!p) {
    const cv = ladrilho(k, { reticula: 20, varredura: 6, tecido: 12, toner: 300 }[qual], (g, L) => {
      g.fillStyle = g.strokeStyle = cor
      if (qual === 'reticula') for (const [a, b] of [[L * 0.25, L * 0.25], [L * 0.75, L * 0.75]]) disco(g, a, b, L * 0.17, cor)
      else if (qual === 'varredura') g.fillRect(0, 0, L, L * 0.4)
      else if (qual === 'tecido') {
        g.lineWidth = 1.5
        g.beginPath()
        for (const i of [-L, 0, L]) {
          g.moveTo(i, L)
          g.lineTo(i + L, 0)
          g.moveTo(i + L / 2, L)
          g.lineTo(i + L * 1.5, 0)
        }
        g.stroke()
        g.globalAlpha = 0.45
        g.fillRect(0, 0, L, 1)
        g.fillRect(0, L / 2, L, 1)
      } else
        for (let i = 0; i < 420; i++) {
          g.globalAlpha = 0.25 + acaso(i * 1.9) * 0.75
          const s = 0.8 + acaso(i * 7.7) ** 4 * 3.4
          g.fillRect(acaso(i * 3.1) * L, acaso(i * 5.3) * L, s, s * (0.6 + acaso(i) * 0.8))
        }
    })
    p = c.createPattern(cv, 'repeat')!
    ps.set(k, p)
  }
  c.save()
  c.globalAlpha *= forca
  c.fillStyle = p
  c.fillRect(x, y, w, h)
  c.restore()
}
/** Uma malha de linhas finas ou de pontos. */
export function malha(c: C, tipo: 'grade' | 'pontos' | 'pautado', x: number, y: number, w: number, h: number, passo: number, cor: string) {
  c.save()
  c.strokeStyle = c.fillStyle = cor
  c.lineWidth = tipo === 'pautado' ? 1.8 : 1.2
  c.beginPath()
  if (tipo === 'pontos')
    for (let a = passo / 2; a < w; a += passo)
      for (let b = passo / 2; b < h; b += passo) {
        c.moveTo(x + a + 1.8, y + b)
        c.arc(x + a, y + b, 1.8, 0, Math.PI * 2)
      }
  else {
    if (tipo === 'grade')
      for (let a = passo; a < w; a += passo) {
        c.moveTo(x + a, y)
        c.lineTo(x + a, y + h)
      }
    for (let b = passo; b < h; b += passo) {
      c.moveTo(x, y + b)
      c.lineTo(x + w, y + b)
    }
  }
  if (tipo === 'pontos') c.fill()
  else c.stroke()
  c.restore()
}

// ---------- ícones (24 × 24, só traços) ----------
export const ICONES = {
  check: 'M5 12.6l4.6 4.6L19 7.4',
  xis: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  mais: 'M12 5v14M5 12h14',
  igual: 'M6 9.2h12M6 14.8h12',
  seta: 'M4 12h15M13 6l6 6-6 6',
  sobe: 'M6 17L17.5 6.5M9 6h9v9',
  alerta: 'M12 4.2l8.8 15.3H3.2zM12 10v4.4M12 17v.2',
  lampada: 'M9.4 17.6h5.2M10.2 20.4h3.6M12 3.6a6 6 0 0 0-3.7 10.7c.8.7 1.1 1.5 1.1 3.3h5.2c0-1.8.3-2.6 1.1-3.3A6 6 0 0 0 12 3.6z',
  lupa: 'M10.8 4.4a6.4 6.4 0 1 0 0 12.8 6.4 6.4 0 0 0 0-12.8zM15.6 15.6l4.4 4.4',
  sino: 'M12 3.8c-3.3 0-5.4 2.4-5.4 5.6 0 4.8-2 6.2-2 6.2h14.8s-2-1.4-2-6.2c0-3.2-2.1-5.6-5.4-5.6zM10.2 18.8a1.9 1.9 0 0 0 3.6 0',
  coracao: 'M12 19.6S4.4 15.2 4.4 9.6A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.6 2.2c0 5.6-7.6 10-7.6 10z',
  pino: 'M12 20.6s6.6-5.9 6.6-11A6.6 6.6 0 0 0 5.4 9.6c0 5.1 6.6 11 6.6 11zM12 7.3a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8z',
  play: 'M8 5.4v13.2L18.8 12z',
  camera: 'M7.6 4.4h8.8a3.2 3.2 0 0 1 3.2 3.2v8.8a3.2 3.2 0 0 1-3.2 3.2H7.6a3.2 3.2 0 0 1-3.2-3.2V7.6a3.2 3.2 0 0 1 3.2-3.2zM12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2zM16.6 7.4v.1',
  nota: 'M9.4 17.4a2.6 2.6 0 1 1-2.6-2.6 2.6 2.6 0 0 1 2.6 2.6zM9.4 17.4V5.2l8.8-1.4v11.4M18.2 15.2a2.6 2.6 0 1 1-2.6-2.6 2.6 2.6 0 0 1 2.6 2.6z',
  globo: 'M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4zM3.8 12h16.4M12 3.8c2.3 2.3 3.4 5 3.4 8.2s-1.1 5.9-3.4 8.2c-2.3-2.3-3.4-5-3.4-8.2S9.7 6.1 12 3.8z',
  maleta: 'M4.4 8h15.2v11H4.4zM9 8V5.4h6V8M4.4 12.6h15.2',
  baloes: 'M4.4 5.4h15.2v10.4H11l-4.2 3.8v-3.8H4.4z',
  calendario: 'M4.6 6.2h14.8v13.4H4.6zM4.6 10.4h14.8M8.4 4v4M15.6 4v4',
  documento: 'M6.4 3.8h7.4l3.8 3.8v12.6H6.4zM13.4 3.8v4.2h4.2M9.2 12h5.6M9.2 15.6h5.6',
  etiqueta: 'M4.2 4.8h7.4l8.4 8.4-6.8 6.8-9-8.6zM8.2 8.4v.1',
} as const
export type NomeIcone = keyof typeof ICONES
const caminhos = new Map<string, Path2D>()
/** O ícone de lado px centrado em (x, y), riscado até k (0 a 1). */
export function icone(c: C, nome: NomeIcone, x: number, y: number, px: number, cor: Cor, lw = 2, k = 1, ponta: CanvasLineCap = 'round') {
  if (k <= 0) return
  let p = caminhos.get(nome)
  if (!p) caminhos.set(nome, (p = new Path2D(ICONES[nome])))
  c.save()
  c.translate(x - px / 2, y - px / 2)
  c.scale(px / 24, px / 24)
  c.strokeStyle = cor
  c.lineWidth = lw
  c.lineCap = ponta
  c.lineJoin = ponta === 'round' ? 'round' : 'miter'
  // (os caminhos têm no máximo uns 70 de comprimento)
  if (k < 1) c.setLineDash([70 * k, 200])
  c.stroke(p)
  c.restore()
}
/** A seta do mouse, com a ponta em (x, y). */
export function cursor(c: C, x: number, y: number, px: number, cor = '#ffffff', borda = '#111111') {
  const u = px / 20
  c.save()
  c.translate(x, y)
  c.beginPath()
  ;[[0, 0], [0, 16.6], [4.3, 12.8], [7, 19], [10, 17.7], [7.4, 11.8], [13, 11.4]].forEach(([a, b], i) => (i ? c.lineTo(a * u, b * u) : c.moveTo(a * u, b * u)))
  c.closePath()
  c.shadowColor = 'rgba(0,0,0,.35)'
  c.shadowBlur = 8 * u
  c.shadowOffsetY = 3 * u
  c.fillStyle = cor
  c.fill()
  c.shadowColor = 'transparent'
  c.strokeStyle = borda
  c.lineWidth = 1.5 * u
  c.lineJoin = 'round'
  c.stroke()
  c.restore()
}
/** Um degradê de lado a lado. */
export function degrade(c: C, x0: number, y0: number, x1: number, y1: number, cores: string[]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1)
  cores.forEach((k, i) => g.addColorStop(cores.length < 2 ? 0 : i / (cores.length - 1), k))
  return g
}
const erf = (x: number) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(x))
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return x < 0 ? -y : y
}
/**
 * Um escurecido macio atrás de uma caixa w × h (como a sombra de um retângulo muito desfocado). É feito uma vez, em tamanho pequeno. A
 * sombra passa `folga` px da caixa antes de começar a sumir, e some em mais ou menos `s` px.
 */
export function penumbra(w: number, h: number, cor: string, a: number, folga = 74, s = 150): (c: C) => void {
  const z = 10
  const P = Math.round(folga + s * 2.1)
  let cv: HTMLCanvasElement | null = null
  const [r, g, b] = rgbDe(cor)
  const perfil = (n: number, l: number) => Array.from({ length: n }, (_, i) => {
    const x = i * z + z / 2 - P
    return (erf((x + folga) / s) - erf((x - l - folga) / s)) / 2
  })
  return (c) => {
    if (!cv) {
      cv = document.createElement('canvas')
      const [W, H] = [Math.ceil((w + P * 2) / z), Math.ceil((h + P * 2) / z)]
      cv.width = W
      cv.height = H
      const k = cv.getContext('2d')!
      const im = k.createImageData(W, H)
      const [px, py] = [perfil(W, w), perfil(H, h)]
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
        im.data[i] = r
        im.data[i + 1] = g
        im.data[i + 2] = b
        im.data[i + 3] = Math.round(255 * a * px[x] * py[y])
      }
      k.putImageData(im, 0, 0)
    }
    c.drawImage(cv, -P, -P, cv.width * z, cv.height * z)
  }
}
/** Uma mancha de luz que some para fora. */
export function mancha(c: C, x: number, y: number, r: number, cor: string, a = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, alfa(cor, a))
  g.addColorStop(0.5, alfa(cor, a * 0.45))
  g.addColorStop(1, alfa(cor, 0))
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}
