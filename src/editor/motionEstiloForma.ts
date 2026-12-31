// Os estilos de forma e de estilo gráfico: suíço, bauhaus, memphis, art déco, botânico, cinético, viral, fio, gótico, executivo, nuvem e
// retrospectiva.
import { alfa, brilho, mistura } from '../core/kits'
import { acaso, caixa, chega, degrade, disco, freia, linhaAte, mancha, pr, texturizar, vai, type C } from './motionBase'
import { fixa, semSombra, sombra, type Ctx } from './motionEscrita'
import { chanfro, estilo, faisca, gomos, letreiro, listradas, pontas, porDentro, redondo, soSombra, tela, type Corpo } from './motionEstilo'
import type { OpPlaca } from './motionPlacas'

const BR = '#ffffff'
const PT = '#000000'
const ePlaca = (q: Corpo) => q.tipo === 'placa' || q.tipo === 'balao'
const grande = (q: Corpo) => q.tipo === 'placa' && q.porte === 'grande'
const oGrande = (o: OpPlaca) => (o.porte ?? 'grande') === 'grande'
const tintaEm = (X: Ctx, q: Corpo) => (brilho(q.cor) > 0.35 === brilho(X.k.cores.tinta) > 0.35 ? X.k.cores.fundo : X.k.cores.tinta)
const clareia = (cor: string) => brilho(cor) > 0.35
/** As cores do template que não são a do material. */
const outras = (X: Ctx, q: Corpo) => {
  const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
  return [destaque, destaque2, extra, tinta, fundo].filter((c) => c !== q.cor)
}

// ---------- suíço ----------
function diagonais(g: C, x: number, y: number, L: number, q: number, cor: string) {
  // barras a 45 graus, saindo do canto
  g.fillStyle = cor
  g.beginPath()
  for (let i = 0; i < q; i++) {
    const [a, b] = [(L * (i + 0.12)) / q, (L * (i + 0.68)) / q]
    g.moveTo(x - a, y)
    g.lineTo(x - b, y)
    g.lineTo(x, y - b)
    g.lineTo(x, y - a)
  }
  g.fill()
}
export const suico = estilo({
  folga: [36, 48], vem: 'corre', fora: 40,
  bordas: (X, o) => (oGrande(o) ? [40 * X.e, 0, 0, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    g.fillStyle = q.cor
    if (!ePlaca(q)) return g.fill(redondo(w, h, q.r))
    g.fillRect(0, 0, w, h)
    const cor = tintaEm(X, q)
    const escuro = outras(X, q).find((c) => c !== cor) ?? cor
    if (!grande(q)) {
      g.fillStyle = escuro
      g.fillRect(0, 0, 9, h)
      return
    }
    diagonais(g, w, h, Math.min(82 * X.e, h * 0.44), 3, alfa(escuro, 0.94))
    const [f, y] = [48 * X.e, 42 * X.e]
    g.fillStyle = cor
    g.fillRect(f, y, w - f * 2, 2.6)
    letreiro(g, X, fixa(X, 'número da folha', String(Math.floor(10 + acaso(q.n) * 89))), f, 24 * X.e, 21 * X.e, cor, { peso: 700, esp: 0 })
    // a seta do canto
    const s = 13 * X.e
    const [a, b] = [w - f - s, 24 * X.e]
    g.strokeStyle = cor
    g.lineWidth = 3.2
    g.beginPath()
    g.moveTo(a - s * 0.5, b + s * 0.5)
    g.lineTo(a + s * 0.6, b - s * 0.6)
    g.moveTo(a - s * 0.25, b - s * 0.6)
    g.lineTo(a + s * 0.6, b - s * 0.6)
    g.lineTo(a + s * 0.6, b + s * 0.25)
    g.stroke()
  },
  fundo: tela('faixas', (g, X, W, H) => {
    const { fundo, tinta, destaque } = X.k.cores
    const m = Math.min(W, H)
    const v = H > W
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    g.fillStyle = alfa(tinta, 0.2)
    for (let i = 1; i < 6; i++) g.fillRect((W * i) / 6, 0, 1.6, H)
    disco(g, W * (v ? 0.94 : 0.95), H * (v ? 0.9 : 0.96), m * 0.4, destaque)
    g.save()
    g.beginPath()
    g.rect(0, 0, W, H)
    g.clip()
    g.translate(0, 0)
    g.rotate(Math.PI)
    diagonais(g, 0, 0, m * 0.62, 4, tinta)
    g.restore()
    const f = m * 0.06
    g.fillStyle = tinta
    g.fillRect(W * 0.5, f, W * 0.5 - f, 4)
    g.fillRect(f, H - f, W * 0.4, 4)
  }),
})

// ---------- bauhaus ----------
/** Um ladrilho com uma forma: quarto de círculo, círculo, meias-luas, triângulo, listras, folha e arco. */
export function azulejo(g: C, x: number, y: number, w: number, h: number, tipo: number, a: string, b: string, giro = 0) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.fillStyle = a
  g.fillRect(x, y, w, h)
  g.translate(x + w / 2, y + h / 2)
  g.rotate((giro % 4) * (Math.PI / 2))
  if (giro % 2) g.scale(h, w)
  else g.scale(w, h)
  g.translate(-0.5, -0.5)
  g.fillStyle = b
  g.beginPath()
  switch (tipo % 7) {
    case 0:
      g.moveTo(0, 0)
      g.arc(0, 0, 1, 0, Math.PI / 2)
      break
    case 1:
      g.arc(0.5, 0.5, 0.37, 0, 7)
      break
    case 2:
      g.arc(0.5, 0, 0.5, 0, Math.PI)
      g.moveTo(1, 0.5)
      g.arc(0.5, 0.5, 0.5, 0, Math.PI)
      break
    case 3:
      g.moveTo(0, 1)
      g.lineTo(1, 1)
      g.lineTo(1, 0)
      break
    case 4:
      for (let i = 0; i < 4; i++) g.rect(0, 0.08 + i * 0.25, 1, 0.12)
      break
    case 5:
      g.moveTo(0, 0)
      g.quadraticCurveTo(1, 0, 1, 1)
      g.quadraticCurveTo(0, 1, 0, 0)
      break
    case 6:
      g.arc(0, 0, 1, 0, Math.PI / 2)
      g.arc(0, 0, 0.52, Math.PI / 2, 0, true)
      break
  }
  g.fill()
  g.restore()
}
const PARES = (X: Ctx): [string, string][] => {
  const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
  return [[destaque, fundo], [extra, tinta], [destaque2, extra], [fundo, destaque2], [tinta, destaque], [extra, destaque], [destaque2, fundo], [fundo, tinta]]
}
export const bauhaus = estilo({
  folga: [38, 46], vem: 'abre',
  bordas: (X, o) => (oGrande(o) ? [0, 92 * X.e, 0, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, ePlaca(q) ? 0 : q.r)
    if (ePlaca(q)) soSombra(g, (z) => z.fill(p), 'rgba(20,16,10,.42)', 24, 0, 10)
    g.fillStyle = q.cor
    g.fill(p)
    if (!ePlaca(q)) return
    const { destaque, tinta } = X.k.cores
    if (!grande(q)) {
      g.fillStyle = q.cor === destaque ? tinta : destaque
      g.fillRect(0, 0, 12, h)
      return
    }
    texturizar(g, 'grao', 0, 0, w, h, 0.35)
    const L = 92 * X.e
    const k = Math.max(2, Math.round(h / L))
    const ps = PARES(X)
    for (let i = 0; i < k; i++) {
      const [a, b] = ps[Math.floor(acaso(q.n + i * 2.7) * ps.length)]
      azulejo(g, w - L, (h * i) / k, L, h / k + 0.6, Math.floor(acaso(q.n + i * 5.1) * 7), a, b, Math.floor(acaso(q.n + i * 3.3) * 4))
    }
    g.fillStyle = tintaEm(X, q)
    g.fillRect(0, 0, w - L, 12)
  },
  fundo: tela('blocos', (g, X, W, H) => {
    const { fundo } = X.k.cores
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    const v = H > W
    const nx = v ? 5 : 9
    const L = W / nx
    const ny = Math.ceil(H / L)
    const ps = PARES(X)
    for (let a = 0; a < nx; a++)
      for (let b = 0; b < ny; b++) {
        // o meio fica livre para o texto
        const canto = b === 0 || b === ny - 1
        if (v ? b * L > H * 0.24 && (b + 1) * L < H * 0.79 : canto ? a > 1 && a < nx - 2 : a > 0 && a < nx - 1) continue
        const n = a * 7.3 + b * 3.9
        const [c1, c2] = ps[Math.floor(acaso(n) * ps.length)]
        azulejo(g, a * L, b * L, L + 0.6, L + 0.6, Math.floor(acaso(n + 1.3) * 7), c1, c2, Math.floor(acaso(n + 2.7) * 4))
      }
  }),
})

// ---------- memphis ----------
/** Um enfeite solto: rabisco em onda, triângulo, cruz, bolinhas, meia-lua ou zigue-zague. */
export function enfeite(g: C, tipo: number, x: number, y: number, s: number, giro: number, cor: string) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.strokeStyle = g.fillStyle = cor
  g.lineWidth = s * 0.17
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  switch (tipo % 6) {
    case 0:
      for (let i = 0; i <= 28; i++) g.lineTo(((i / 28) * 2 - 1) * s, Math.sin((i / 28) * Math.PI * 5) * s * 0.24)
      g.stroke()
      break
    case 1:
      g.moveTo(-s * 0.55, s * 0.45)
      g.lineTo(s * 0.55, s * 0.45)
      g.lineTo(0, -s * 0.5)
      g.closePath()
      g.stroke()
      break
    case 2:
      g.moveTo(-s * 0.42, 0)
      g.lineTo(s * 0.42, 0)
      g.moveTo(0, -s * 0.42)
      g.lineTo(0, s * 0.42)
      g.stroke()
      break
    case 3:
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
        g.moveTo(a * s * 0.36 + s * 0.09, b * s * 0.36)
        g.arc(a * s * 0.36, b * s * 0.36, s * 0.09, 0, 7)
      }
      g.fill()
      break
    case 4:
      g.arc(0, 0, s * 0.52, 0, Math.PI)
      g.fill()
      break
    default:
      for (let i = 0; i <= 6; i++) g.lineTo((i / 3 - 1) * s, (i % 2 ? -1 : 1) * s * 0.22)
      g.lineJoin = 'miter'
      g.stroke()
  }
  g.restore()
}
export const memphis = estilo({
  folga: [40, 48], vem: 'pula', torto: 0.014,
  corpo(g, X, w, h, q) {
    const { tinta, destaque, destaque2, extra } = X.k.cores
    const r = ePlaca(q) ? (grande(q) ? 22 : 14) : q.r
    const p = redondo(w, h, r)
    if (!ePlaca(q)) {
      const d = Math.min(5, h * 0.09)
      g.fillStyle = tinta
      g.save()
      g.translate(d, d)
      g.fill(p)
      g.restore()
      g.fillStyle = q.cor
      g.fill(p)
      g.strokeStyle = tinta
      g.lineWidth = Math.min(3.5, h * 0.07)
      g.stroke(p)
      return
    }
    // o bloco estampado de trás
    const d = grande(q) ? 17 : 10
    const cor = q.cor === destaque ? destaque2 : destaque
    g.save()
    g.translate(d, d)
    g.fillStyle = cor
    g.fill(p)
    g.save()
    g.clip(p)
    if (grande(q)) listradas(g, 0, 0, w, h, 22, tinta, 0.42, 1)
    g.restore()
    g.strokeStyle = tinta
    g.lineWidth = 4
    g.stroke(p)
    g.restore()
    g.fillStyle = q.cor
    g.fill(p)
    if (grande(q)) {
      g.save()
      g.clip(p)
      // salpicos bem claros no fundo e os enfeites nas beiras
      const claro = mistura(q.cor, clareia(q.cor) ? PT : BR, 0.09)
      for (let i = 0; i < 26; i++) {
        const [a, b] = [acaso(q.n + i * 3.1) * w, acaso(q.n + i * 5.7) * h]
        enfeite(g, i % 2 ? 5 : 2, a, b, 13, acaso(i) * 6, claro)
      }
      disco(g, w - 8, h - 4, Math.min(74, h * 0.28), q.cor === destaque2 ? extra : destaque2)
      g.restore()
    }
    g.strokeStyle = tinta
    g.lineWidth = grande(q) ? 5 : 4
    g.stroke(p)
    if (!grande(q)) return
    enfeite(g, 0, w - 52, 3, 46, -0.16, extra === q.cor ? destaque : extra)
    enfeite(g, 1, 8, h - 16, 34, -0.35, destaque === q.cor ? extra : destaque)
  },
  fundo: tela('sobe', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    const v = H > W
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    // o piso de terrazzo
    for (let i = 0; i < 120; i++) enfeite(g, i % 2 ? 5 : 2, acaso(i * 3.1) * W, acaso(i * 5.7) * H, 15, acaso(i) * 6, mistura(fundo, PT, 0.08))
    disco(g, W * 0.04, H * 0.06, m * 0.26, destaque)
    g.save()
    g.beginPath()
    g.arc(W * 0.98, H * 0.95, m * 0.33, 0, 7)
    g.clip()
    g.fillStyle = destaque2
    g.fillRect(0, 0, W, H)
    listradas(g, W * 0.5, H * 0.5, W * 0.6, H * 0.6, 42, tinta, 0.42, 1)
    g.restore()
    g.save()
    g.translate(W * (v ? 0.8 : 0.86), H * (v ? 0.08 : 0.13))
    g.rotate(0.3)
    caixa(g, -m * 0.09, -m * 0.09, m * 0.2, m * 0.2, 0, extra)
    g.strokeStyle = tinta
    g.lineWidth = 7
    g.strokeRect(-m * 0.12, -m * 0.12, m * 0.2, m * 0.2)
    g.restore()
    for (const [t, x, y, s, a, cor] of v
      ? ([[0, 0.45, 0.07, 0.11, 0.1, tinta], [1, 0.12, 0.24, 0.1, 0.3, extra], [3, 0.87, 0.23, 0.14, 0, tinta], [4, 0.16, 0.86, 0.17, -0.5, extra], [5, 0.46, 0.93, 0.13, -0.1, tinta], [2, 0.1, 0.74, 0.08, 0.4, destaque], [1, 0.6, 0.8, 0.07, -0.4, destaque]] as const)
      : ([[0, 0.28, 0.1, 0.11, 0.1, tinta], [1, 0.07, 0.42, 0.1, 0.3, extra], [3, 0.94, 0.42, 0.14, 0, tinta], [4, 0.09, 0.86, 0.17, -0.5, extra], [5, 0.3, 0.91, 0.13, -0.1, tinta], [2, 0.68, 0.12, 0.08, 0.4, destaque], [1, 0.69, 0.9, 0.07, -0.4, destaque]] as const)) enfeite(g, t, W * x, H * y, m * s, a, cor)
  }),
})

// ---------- art déco ----------
/** Um leque de raios e arcos, aberto para cima. */
export function leque(g: C, x: number, y: number, R: number, cor: string, giro = 0, n = 9, aberto = Math.PI, lw = 2) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.strokeStyle = cor
  g.lineWidth = lw
  const [a0, a1] = [-Math.PI / 2 - aberto / 2, -Math.PI / 2 + aberto / 2]
  g.beginPath()
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    g.moveTo(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3)
    g.lineTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86)
  }
  g.stroke()
  for (const [f, l] of [[0.3, 1], [0.22, 0.6], [0.86, 1], [0.94, 0.6]]) {
    g.lineWidth = lw * l
    g.beginPath()
    g.arc(0, 0, R * f, a0, a1)
    g.stroke()
  }
  g.fillStyle = cor
  g.beginPath()
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / n
    const [px, py] = [Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74]
    g.moveTo(px + lw * 1.3, py)
    g.arc(px, py, lw * 1.3, 0, 7)
  }
  g.fill()
  g.restore()
}
/** Uma moldura com os cantos em degrau. */
export function degrauDeco(w: number, h: number, f: number, s: number) {
  const p = new Path2D()
  const [a, b, c, d] = [f, f, w - f, h - f]
  p.moveTo(a + s, b)
  p.lineTo(c - s, b)
  p.lineTo(c - s, b + s)
  p.lineTo(c, b + s)
  p.lineTo(c, d - s)
  p.lineTo(c - s, d - s)
  p.lineTo(c - s, d)
  p.lineTo(a + s, d)
  p.lineTo(a + s, d - s)
  p.lineTo(a, d - s)
  p.lineTo(a, b + s)
  p.lineTo(a + s, b + s)
  p.closePath()
  return p
}
const douro = (g: C, w: number, h: number, a: string, b: string) => degrade(g, 0, 0, w, h, [b, a, mistura(b, BR, 0.35), a, b])
export const deco = estilo({
  folga: [40, 56], vem: 'abre', dura: 0.7,
  bordas: (X, o) => (oGrande(o) ? [40 * X.e, 0, 40 * X.e, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const { destaque, destaque2 } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      const c = Math.min(9, h * 0.2)
      g.fill(q.r >= h / 2 - 1 && Math.abs(w - h) < 4 ? redondo(w, h, q.r) : chanfro(w, h, [c, c, c, c]))
      return
    }
    const ouro = q.cor === destaque ? mistura(destaque, PT, 0.62) : null
    const p = redondo(w, h, 2)
    soSombra(g, (z) => z.fill(p), 'rgba(0,10,8,.55)', 28, 0, 12)
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, BR, 0.07), q.cor, mistura(q.cor, PT, 0.14)])
    g.fill(p)
    const linha = ouro ?? douro(g, w, h, destaque, destaque2)
    g.strokeStyle = linha
    const m = grande(q)
    const s = m ? 20 : Math.min(9, h * 0.1)
    g.lineWidth = m ? 4 : 3
    g.stroke(degrauDeco(w, h, m ? 11 : 6, s))
    g.lineWidth = 1.5
    g.stroke(degrauDeco(w, h, m ? 19 : 11, s))
    if (!m) return
    g.save()
    g.clip(degrauDeco(w, h, 21, s))
    const R = Math.min(w * 0.2, 70 * X.e)
    leque(g, w / 2, 21 + R * 0.02, R, ouro ?? destaque, Math.PI, 9, Math.PI, 2)
    leque(g, w / 2, h - 21 - R * 0.02, R, ouro ?? destaque, 0, 9, Math.PI, 2)
    for (const [x, y, a] of [[21, 21, Math.PI * 0.75], [w - 21, 21, -Math.PI * 0.75], [w - 21, h - 21, -Math.PI / 4], [21, h - 21, Math.PI / 4]]) leque(g, x, y, R * 0.8, ouro ?? alfa(destaque, 0.85), a, 5, Math.PI / 2, 1.6)
    g.restore()
  },
  fundo: tela('lados', (g, X, W, H) => {
    const { fundo, destaque, destaque2 } = X.k.cores
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    // as escamas de leque
    const R = Math.min(W, H) * 0.15
    for (let j = -1; j * R * 0.55 < H + R; j++) for (let i = -1; i * R * 1.72 < W + R; i++) leque(g, i * R * 1.72 + (j % 2 ? R * 0.86 : 0), j * R * 0.55, R * 0.92, alfa(destaque, 0.2), 0, 6, Math.PI, 2)
    const v = H > W
    const [w, h] = [W * (v ? 0.94 : 0.8), H * (v ? 0.48 : 0.74)]
    g.save()
    g.translate((W - w) / 2, (H - h) / 2)
    soSombra(g, (z) => z.fillRect(0, 0, w, h), 'rgba(0,0,0,.6)', 60, 0, 20)
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(fundo, BR, 0.05), fundo, mistura(fundo, PT, 0.2)])
    g.fill(degrauDeco(w, h, 0, 46))
    g.strokeStyle = douro(g, w, h, destaque, destaque2)
    for (const [f, lw] of [[0, 8], [18, 2.6], [30, 2.6]]) {
      g.lineWidth = lw
      g.stroke(degrauDeco(w, h, f, 46))
    }
    g.save()
    g.clip(degrauDeco(w, h, 32, 46))
    leque(g, w / 2, 32, Math.min(w, h) * 0.27, destaque, Math.PI, 13, Math.PI, 3)
    leque(g, w / 2, h - 32, Math.min(w, h) * 0.27, destaque, 0, 13, Math.PI, 3)
    g.restore()
    g.restore()
  }),
})

// ---------- botânico ----------
/** Um galho de folhas chapadas: 0 = eucalipto, 1 = palma, 2 = folha larga. */
export function galho(g: C, tipo: number, x: number, y: number, s: number, giro: number, cor: string, lado = 1, u = 1) {
  if (u <= 0) return
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.scale(lado * s, s)
  g.fillStyle = g.strokeStyle = cor
  g.lineCap = 'round'
  g.lineWidth = 0.018
  const px = (f: number) => 0.13 * Math.sin(f * 2.2)
  g.beginPath()
  g.moveTo(0, 0)
  for (let i = 1; i <= 12; i++) g.lineTo(px((i / 12) * u), (-i / 12) * u)
  g.stroke()
  const q = tipo === 1 ? 13 : tipo ? 8 : 7
  for (let i = 0; i < q; i++) {
    const f = 0.12 + (i / q) * 0.88
    const k = chega(pr(u, f * 0.75, 0.25))
    if (k <= 0) continue
    for (const l of [-1, 1]) {
      g.save()
      g.translate(px(f), -f)
      if (tipo === 1) {
        g.rotate(l * (1.1 - f * 0.55))
        const L = (0.36 - f * 0.17) * k
        g.beginPath()
        g.moveTo(0, 0)
        g.quadraticCurveTo(0.035, -L * 0.55, 0, -L)
        g.quadraticCurveTo(-0.035, -L * 0.55, 0, 0)
        g.fill()
      } else if (tipo === 0) {
        g.rotate(l * (1.05 - f * 0.4))
        const r = (0.088 - f * 0.034) * k
        g.lineWidth = 0.009
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(0, -r)
        g.stroke()
        g.beginPath()
        g.ellipse(0, -r * 1.75, r * 0.8, r * 1.05, 0, 0, 7)
        g.fill()
      } else {
        g.rotate(l * (0.95 - f * 0.35))
        const L = (0.3 - f * 0.12) * k
        g.beginPath()
        g.moveTo(0, 0)
        g.bezierCurveTo(L * 0.5, -L * 0.25, L * 0.36, -L * 0.8, 0, -L)
        g.bezierCurveTo(-L * 0.36, -L * 0.8, -L * 0.5, -L * 0.25, 0, 0)
        g.fill()
        g.save()
        g.globalAlpha *= 0.35
        g.strokeStyle = BR
        g.lineWidth = 0.007
        g.beginPath()
        g.moveTo(0, -L * 0.08)
        g.lineTo(0, -L * 0.86)
        g.stroke()
        g.restore()
      }
      g.restore()
    }
  }
  g.restore()
}
export const botanico = estilo({
  folga: [46, 56], vem: 'cresce', fora: 90,
  corpo(g, X, w, h, q) {
    const { destaque, destaque2, extra } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      const r = Math.min(h / 2, 40)
      g.fill(Math.abs(w - h) < 4 || q.tipo === 'linha' ? redondo(w, h, q.r) : redondo(w, h, [r, r * 0.25, r, r * 0.25]))
      return
    }
    const m = grande(q)
    const R = m ? Math.min(96, h * 0.4) : Math.min(44, h * 0.42)
    const p = redondo(w, h, [R, 10, R, 10])
    if (m) {
      const s = Math.min(190, h * 0.85)
      sombra(g, 'rgba(20,30,15,.35)', 10, 0, 6)
      galho(g, 2, w - 26, 50, s * 0.72, 0.75, destaque === q.cor ? extra : destaque)
      galho(g, 0, w - 54, 22, s * 0.62, 0.05, extra === q.cor ? destaque : extra)
      galho(g, 1, 34, h - 40, s * 0.72, -2.35, destaque === q.cor ? extra : mistura(destaque, PT, 0.12))
      semSombra(g)
    }
    soSombra(g, (z) => z.fill(p), 'rgba(20,30,15,.42)', 24, 0, 11)
    g.fillStyle = q.cor
    g.fill(p)
    g.save()
    g.clip(p)
    texturizar(g, 'papel', -20, -20, w + 40, h + 40, 0.6)
    g.restore()
    const f = m ? 13 : 7
    g.strokeStyle = alfa(q.cor === destaque2 ? BR : destaque2, 0.8)
    g.lineWidth = 1.8
    g.stroke(redondo(w - f * 2, h - f * 2, [R - f, 6, R - f, 6], f, f))
    if (!m) return
    sombra(g, 'rgba(20,30,15,.3)', 7, 0, 4)
    galho(g, 0, -8, h + 6, Math.min(128, h * 0.52), 0.05, extra === q.cor ? destaque : extra)
    galho(g, 2, -10, h + 16, Math.min(104, h * 0.44), 1.34, destaque === q.cor ? extra : destaque)
  },
  fundo: tela('circulo', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    g.fillStyle = mistura(fundo, destaque, 0.09)
    g.fillRect(0, 0, W, H)
    const v = H > W
    const r = m * (v ? 0.46 : 0.42)
    // o arco claro no meio
    g.fillStyle = fundo
    g.beginPath()
    g.ellipse(W / 2, H / 2, r * (v ? 1 : 1.35), r * (v ? 1.25 : 1), 0, 0, 7)
    g.fill()
    g.strokeStyle = alfa(destaque2, 0.7)
    g.lineWidth = 3
    g.beginPath()
    g.ellipse(W / 2, H / 2, r * (v ? 1 : 1.35) - 18, r * (v ? 1.25 : 1) - 18, 0, 0, 7)
    g.stroke()
    texturizar(g, 'papel', 0, 0, W, H, 0.7)
    sombra(g, 'rgba(20,30,15,.32)', 20, 0, 12)
    const esc = mistura(destaque, PT, 0.18)
    for (const [t, x, y, s, a, cor] of [[1, -0.02, 0.2, 0.62, 1.15, esc], [2, -0.02, -0.02, 0.6, 2.2, destaque], [0, 0.16, -0.03, 0.5, 2.75, extra], [2, 1.02, 1.02, 0.62, -0.95, destaque], [1, 1.02, 0.8, 0.62, -1.9, esc], [0, 0.84, 1.03, 0.5, -0.35, extra], [0, 1.02, 0.02, 0.4, -2.3, alfa(extra, 0.8)], [0, -0.02, 0.98, 0.4, 0.85, alfa(extra, 0.8)]] as const) galho(g, t, W * x, H * y, m * s, a, cor)
    semSombra(g)
    for (const [x, y, k] of [[0.2, 0.17, 0.05], [0.8, 0.83, 0.055], [0.12, 0.29, 0.034]]) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2
        g.fillStyle = destaque2
        g.beginPath()
        g.ellipse(W * x + Math.cos(a) * m * k * 0.55, H * y + Math.sin(a) * m * k * 0.55, m * k * 0.5, m * k * 0.34, a, 0, 7)
        g.fill()
      }
      disco(g, W * x, H * y, m * k * 0.24, mistura(destaque2, '#fff0b0', 0.7))
    }
  }),
})

// ---------- cinético ----------
/** Setas em fila, correndo por uma faixa. */
export function correndo(c: C, x: number, y: number, w: number, h: number, t: number, cor: string, passo = 0) {
  const L = passo || h * 0.92
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.strokeStyle = cor
  c.lineWidth = h * 0.17
  c.lineJoin = 'miter'
  const d = ((t % L) + L) % L
  c.beginPath()
  for (let a = x - L * 2 + d; a < x + w + L; a += L) {
    const s = t < 0 ? -1 : 1
    c.moveTo(a - s * h * 0.12, y + h * 0.24)
    c.lineTo(a + s * h * 0.14, y + h * 0.5)
    c.lineTo(a - s * h * 0.12, y + h * 0.76)
  }
  c.stroke()
  c.restore()
}
export const cinetico = estilo({
  folga: [30, 44], vem: 'corre', vivo: 24, vivoCheia: 24, fora: 50,
  bordas: (X, o) => (oGrande(o) ? [40 * X.e, 0, 40 * X.e, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    g.fillStyle = q.cor
    if (!ePlaca(q)) return g.fill(redondo(w, h, q.r))
    g.fillRect(0, 0, w, h)
    const cor = tintaEm(X, q)
    g.fillStyle = cor
    if (grande(q)) {
      const b = 40 * X.e
      g.fillRect(0, 0, w, b)
      g.fillRect(0, h - b, w, b)
    } else g.fillRect(w - 10, 0, 10, h)
  },
  anda(c, X, w, h, q, t) {
    if (!grande(q)) return
    const b = 40 * X.e
    // chega depressa e continua devagar
    const d = t * 70 + (1 - freia(t / 1.2)) * -600
    correndo(c, 0, 0, w, b, d + 1e4 * b, q.cor)
    c.save()
    c.translate(w, 0)
    c.scale(-1, 1)
    correndo(c, 0, h - b, w, b, d + 1e4 * b, q.cor)
    c.restore()
  },
  fundo: tela('lados', (g, X, W, H) => {
    g.fillStyle = X.k.cores.fundo
    g.fillRect(0, 0, W, H)
  }, (c, X, W, H, t) => {
    const { fundo, tinta } = X.k.cores
    const v = H > W
    const q = v ? 5 : 3
    const b = (H * (v ? 0.27 : 0.25)) / q
    const d = t * 120 + (1 - freia(t / 1.4)) * -1600 + b * 1e4
    for (let i = 0; i < q * 2; i++) {
      const y = i < q ? i * b : H - (q * 2 - i) * b
      const claro = i % 2 === 0
      caixa(c, 0, y - 0.5, W, b + 1, 0, claro ? tinta : fundo)
      c.save()
      if (i % 2) {
        c.translate(W, 0)
        c.scale(-1, 1)
      }
      correndo(c, 0, y, W, b, d * (0.7 + (i % 3) * 0.25), claro ? fundo : tinta)
      c.restore()
    }
  }),
})

// ---------- viral ----------
/** Um sombreado macio atrás do texto solto, para ler em qualquer vídeo. */
function penumbraDe(g: C, w: number, h: number, a: number, borrao: number) {
  const f = Math.min(borrao * 0.4, h * 0.2)
  soSombra(g, (z) => z.fill(redondo(Math.max(4, w - f * 2), Math.max(4, h - f * 2), 24, f, f)), alfa(PT, a), borrao)
}
export const viral = estilo({
  folga: [20, 26], vem: 'pula', fora: 150,
  corpo(g, X, w, h, q) {
    const { fundo } = X.k.cores
    if (ePlaca(q)) {
      if (q.cor === fundo) return penumbraDe(g, w, h, 0.36, 86)
      const p = redondo(w, h, Math.min(20, h * 0.24))
      soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.5)', 18, 0, 7)
      g.fillStyle = q.cor
      g.fill(p)
      return
    }
    const p = redondo(w, h, q.r)
    g.fillStyle = PT
    g.lineWidth = Math.min(7, h * 0.13)
    g.strokeStyle = PT
    g.lineJoin = 'round'
    g.save()
    sombra(g, 'rgba(0,0,0,.4)', 10, 0, 5)
    g.stroke(p)
    g.restore()
    g.fillStyle = q.cor
    g.fill(p)
  },
  fundo: tela('circulo', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    mancha(g, W * 0.5, H * 0.5, m * 0.95, mistura(destaque, extra, 0.35), 0.26)
    // os riscos de velocidade nos lados
    for (let i = 0; i < 34; i++) {
      const y = (H * (i + 0.5)) / 34
      const L = W * (0.04 + acaso(i * 3.3) ** 2 * 0.26)
      g.fillStyle = degrade(g, i % 2 ? 0 : W, 0, i % 2 ? L : W - L, 0, [[destaque, destaque2, extra][i % 3], alfa([destaque, destaque2, extra][i % 3], 0)])
      const e = H / 34
      g.fillRect(i % 2 ? 0 : W - L, y - e * 0.17, L, e * 0.34)
    }
  }),
})

// ---------- fio ----------
export const fio = estilo({
  folga: [30, 40], vem: 'desenha', dura: 1, fora: 120,
  corpo(g, X, w, h, q) {
    const { fundo } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      g.fill(redondo(w, h, Math.min(q.r, h > 30 && w > h * 1.3 ? 2 : q.r)))
      return
    }
    if (q.cor !== fundo) {
      g.fillStyle = q.cor
      g.fillRect(0, 0, w, h)
      return
    }
    const p = redondo(Math.max(4, w - 30), Math.max(4, h - 30), 10, 15, 15)
    soSombra(g, (z) => z.fill(p), alfa(fundo, 0.92), 70)
    soSombra(g, (z) => z.fill(p), alfa(fundo, 0.55), 34)
  },
  // os cantos se traçam em volta do texto
  anda(c, X, w, h, q, t) {
    if (q.cor !== X.k.cores.fundo) return
    const u = vai(pr(t, 0.05, 0.85))
    const [a, b] = [grande(q) ? w * 0.36 : w * 0.24, grande(q) ? h * 0.4 : h * 0.36]
    c.strokeStyle = alfa(q.luz, 0.95)
    c.lineWidth = 1.8
    for (const [x, y, l, m] of [[0, 0, 1, 1], [w, h, -1, -1]]) {
      linhaAte(c, [[x, y + m * b], [x, y], [x + l * a, y]], u)
      c.stroke()
    }
  },
  fundo: tela('acende', (g, X, W, H) => {
    const { fundo, destaque, tinta } = X.k.cores
    const m = Math.min(W, H)
    g.fillStyle = degrade(g, 0, 0, W, H, [mistura(fundo, BR, 0.05), fundo, mistura(fundo, PT, 0.3)])
    g.fillRect(0, 0, W, H)
    mancha(g, W * 0.7, H * 0.2, m * 0.9, destaque, 0.12)
    g.lineWidth = 1.6
    // linhas de um fio só
    g.strokeStyle = alfa(tinta, 0.17)
    for (let i = 0; i < 15; i++) {
      g.beginPath()
      g.ellipse(W / 2, H / 2, m * (0.44 + i * 0.045), m * (0.3 + i * 0.05), (i * Math.PI) / 15, 0, 7)
      g.stroke()
    }
  }, (c, X, W, H, t) => {
    const u = vai(pr(t, 0.2, 1))
    const f = Math.min(W, H) * 0.07
    c.strokeStyle = X.k.cores.destaque
    c.lineWidth = 2.4
    for (const [x, y, l, m] of [[f, f, 1, 1], [W - f, H - f, -1, -1]]) {
      linhaAte(c, [[x, y + m * H * 0.24], [x, y], [x + l * W * 0.24, y]], u)
      c.stroke()
    }
  }),
})

// ---------- gótico ----------
/** Um ramo de espinhos em metal fino: cresce para a direita e para cima. */
export function espinho(g: C, x: number, y: number, s: number, giro: number, cor: string, lado = 1) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.scale(s * lado, s)
  g.fillStyle = cor
  g.beginPath()
  // cada lâmina vai de uma ponta à outra, mais larga no meio
  const lamina = (x0: number, y0: number, a: number, b: number, x1: number, y1: number, e: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0)
    const [nx, ny] = [(-(y1 - y0) / L) * e, ((x1 - x0) / L) * e]
    g.moveTo(x0, y0)
    g.quadraticCurveTo(a + nx, b + ny, x1, y1)
    g.quadraticCurveTo(a - nx, b - ny, x0, y0)
  }
  lamina(-0.12, 0.02, 0.42, 0.3, 1.08, -0.2, 0.058)
  lamina(0.2, 0.1, 0.52, 0.0, 0.5, -0.5, 0.06)
  lamina(0.5, -0.5, 0.64, -0.5, 0.7, -0.34, 0.03)
  lamina(0.46, 0.13, 0.78, 0.12, 0.86, -0.32, 0.044)
  lamina(0.3, 0.13, 0.52, 0.4, 0.86, 0.3, 0.046)
  lamina(0.06, 0.08, 0.12, 0.26, 0.34, 0.38, 0.036)
  lamina(0.04, 0.06, 0.2, -0.06, 0.18, -0.3, 0.036)
  g.fill()
  g.restore()
}
const osso = (g: C, x0: number, y0: number, x1: number, y1: number, a: string, b: string) => degrade(g, x0, y0, x1, y1, [mistura(a, BR, 0.35), a, b, mistura(a, BR, 0.2), b])
/** Uma cruz de pontas finas. */
export function cruzGotica(g: C, x: number, y: number, r: number, cor: string) {
  faisca(g, x, y, r, cor)
  faisca(g, x, y, r * 0.46, cor, Math.PI / 4)
}
export const gotico = estilo({
  folga: [42, 58], vem: 'acende', fora: 90,
  bordas: (X, o) => (oGrande(o) ? [22 * X.e, 0, 6 * X.e, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const { fundo, tinta, destaque2, destaque } = X.k.cores
    if (!ePlaca(q)) {
      if (Math.abs(w - h) < 4 || q.tipo === 'linha') {
        g.fillStyle = q.cor
        return g.fill(redondo(w, h, q.r))
      }
      // as pontas dos lados
      const b = h * 0.24
      g.fillStyle = q.cor
      return g.fill(new Path2D(`M${b} 0L${w - b} 0Q${w - b} ${h * 0.38} ${w} ${h / 2}Q${w - b} ${h * 0.62} ${w - b} ${h}L${b} ${h}Q${b} ${h * 0.62} 0 ${h / 2}Q${b} ${h * 0.38} ${b} 0Z`))
    }
    const p = redondo(w, h, 2)
    const metal = q.cor === fundo ? osso(g, 0, 0, w, h, tinta, destaque2) : osso(g, 0, 0, w, h, fundo, mistura(fundo, BR, 0.2))
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.75)', 34, 0, 10)
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, BR, 0.05), q.cor, mistura(q.cor, PT, 0.3)])
    g.fill(p)
    g.save()
    g.clip(p)
    if (q.cor === fundo) mancha(g, w / 2, h * 1.05, w * 0.55, destaque, 0.24)
    texturizar(g, 'grao', 0, 0, w, h, 0.4)
    g.restore()
    const m = grande(q)
    g.strokeStyle = metal
    const f = m ? 13 : 7
    // a moldura fecha em ogiva no alto
    const o = m ? Math.min(58, w * 0.12) : 0
    const mold = (d: number) => {
      const z = new Path2D()
      z.moveTo(f + d, h - f - d)
      z.lineTo(f + d, f + d)
      if (o) {
        z.lineTo(w / 2 - o + d * 0.5, f + d)
        z.quadraticCurveTo(w / 2 - o * 0.2, f + d, w / 2, f - o * 0.52 + d * 1.5)
        z.quadraticCurveTo(w / 2 + o * 0.2, f + d, w / 2 + o - d * 0.5, f + d)
      }
      z.lineTo(w - f - d, f + d)
      z.lineTo(w - f - d, h - f - d)
      z.closePath()
      return z
    }
    g.lineWidth = 2.6
    g.stroke(mold(0))
    g.lineWidth = 1.2
    g.stroke(mold(m ? 8 : 5))
    if (!m) return
    const s = Math.min(120, h * 0.42)
    sombra(g, 'rgba(0,0,0,.6)', 6, 0, 3)
    for (const [x, y, a, l] of [[f - 7, f + s * 0.62, -Math.PI / 2 + 0.24, 1], [w - f + 7, f + s * 0.62, Math.PI / 2 - 0.24, -1], [f + s * 0.62, h - f + 6, Math.PI + 0.1, 1], [w - f - s * 0.62, h - f + 6, -Math.PI - 0.1, -1]] as const) espinho(g, x, y, s * 0.8, a, metal as unknown as string, l)
    semSombra(g)
    cruzGotica(g, w / 2, f + 17 * X.e, 15 * X.e, destaque)
  },
  fundo: tela('acende', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2 } = X.k.cores
    const m = Math.min(W, H)
    const v = H > W
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    mancha(g, W / 2, H * 0.98, m * 0.95, destaque, 0.42)
    texturizar(g, 'grao', 0, 0, W, H, 0.6)
    // a janela em ogiva, com a rosácea
    const metal = osso(g, W * 0.2, 0, W * 0.8, H, tinta, destaque2)
    g.strokeStyle = alfa(tinta, 0.22)
    const [cx, base, r] = [W / 2, H * 1.02, m * (v ? 0.47 : 0.62)]
    const topo = H * (v ? 0.42 : 0.5)
    for (let i = 0; i < 4; i++) {
      const R = r - i * m * 0.022
      g.lineWidth = i ? 1.6 : 4
      g.beginPath()
      g.moveTo(cx - R, base)
      g.lineTo(cx - R, topo)
      g.quadraticCurveTo(cx - R * 0.96, topo - R * 0.72, cx, topo - R * 1.06)
      g.quadraticCurveTo(cx + R * 0.96, topo - R * 0.72, cx + R, topo)
      g.lineTo(cx + R, base)
      g.stroke()
    }
    g.lineWidth = 1.6
    const [ry, rr] = [topo - r * 0.36, r * 0.27]
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      g.beginPath()
      g.arc(cx + Math.cos(a) * rr * 0.62, ry + Math.sin(a) * rr * 0.62, rr * 0.3, 0, 7)
      g.stroke()
    }
    for (const k of [1, 0.94, 0.32]) {
      g.beginPath()
      g.arc(cx, ry, rr * k, 0, 7)
      g.stroke()
    }
    g.save()
    sombra(g, 'rgba(0,0,0,.7)', 12, 0, 6)
    const s = m * (v ? 0.36 : 0.34)
    for (const [x, y, a, l] of [[W * 0.03, H * 0.03 + s * 0.8, -Math.PI / 2 + 0.3, 1], [W * 0.97, H * 0.03 + s * 0.8, Math.PI / 2 - 0.3, -1], [W * 0.03 + s * 0.9, H * 0.965, Math.PI + 0.12, 1], [W * 0.97 - s * 0.9, H * 0.965, -Math.PI - 0.12, -1], [W * 0.03, H * 0.97 - s * 0.7, Math.PI / 2 - 0.2, -1], [W * 0.97, H * 0.97 - s * 0.7, -Math.PI / 2 + 0.2, 1]] as const) espinho(g, x, y, s, a, metal as unknown as string, l)
    g.restore()
    mancha(g, W / 2, H / 2, m * 0.5, fundo, 0.75)
  }),
})

// ---------- executivo ----------
export const executivo = estilo({
  folga: [34, 46], vem: 'corre',
  bordas: (X, o) => (oGrande(o) ? [0, 0, 0, 20 * X.e] : [0, 0, 0, 12 * X.e]),
  corpo(g, X, w, h, q) {
    const { tinta, destaque, destaque2 } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      return g.fill(redondo(w, h, Math.abs(w - h) < 4 || q.tipo === 'linha' ? q.r : Math.min(q.r, 6)))
    }
    const m = grande(q)
    const p = redondo(w, h, 5)
    soSombra(g, (z) => z.fill(p), 'rgba(10,25,50,.42)', 32, 0, 13)
    g.fillStyle = q.cor
    g.fill(p)
    g.save()
    g.clip(p)
    // o vinco diagonal bem de leve
    const claro = clareia(q.cor)
    g.fillStyle = alfa(claro ? tinta : BR, claro ? 0.035 : 0.06)
    g.beginPath()
    g.moveTo(w * 0.62, 0)
    g.lineTo(w, 0)
    g.lineTo(w, h)
    g.lineTo(w * 0.62 + h * 0.42, h)
    g.fill()
    const L = (m ? 20 : 12) * X.e
    const lado = q.cor === tinta ? destaque : tinta
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(lado, BR, 0.12), lado])
    g.fillRect(0, 0, L, h)
    g.fillStyle = q.cor === destaque ? BR : destaque
    g.fillRect(L, 0, m ? 5 : 3.4, h)
    if (m) {
      g.fillStyle = degrade(g, L, 0, w, 0, [destaque, destaque2, alfa(destaque2, 0)])
      g.fillRect(L + 5, h - 7, w, 7)
    }
    g.restore()
  },
  fundo: tela('lados', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2 } = X.k.cores
    const v = H > W
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    // os planos inclinados dos dois lados
    const plano = (ps: [number, number][], cor: string | CanvasGradient) => {
      g.beginPath()
      ps.forEach(([x, y]) => g.lineTo(W * x, H * y))
      g.fillStyle = cor
      g.fill()
    }
    const escuro = degrade(g, 0, 0, W * 0.3, H, [mistura(tinta, destaque, 0.35), tinta, mistura(tinta, PT, 0.3)])
    if (v) {
      plano([[0, 0], [1, 0], [1, 0.16], [0, 0.27]], escuro)
      plano([[1, 0.1], [1, 0.19], [0, 0.3], [0, 0.265]], destaque)
      plano([[1, 0.19], [1, 0.2], [0.3, 0.277], [0.3, 0.267]], destaque2)
      plano([[0, 1], [1, 1], [1, 0.76], [0, 0.87]], escuro)
      plano([[0, 0.9], [0, 0.83], [1, 0.725], [1, 0.765]], destaque)
    } else {
      plano([[0, 0], [0.24, 0], [0.12, 1], [0, 1]], escuro)
      plano([[0.24, 0], [0.265, 0], [0.145, 1], [0.12, 1]], destaque)
      plano([[0.265, 0], [0.272, 0], [0.212, 0.5], [0.205, 0.5]], destaque2)
      plano([[1, 0], [1, 1], [0.8, 1], [0.92, 0]], escuro)
      plano([[0.8, 1], [0.785, 1], [0.905, 0], [0.92, 0]], destaque)
    }
    g.fillStyle = alfa(tinta, 0.05)
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) disco(g, W * (v ? 0.76 : 0.66) + i * 26, H * (v ? 0.68 : 0.76) + j * 26, 4, alfa(tinta, 0.12))
  }),
})

// ---------- nuvem ----------
/** Um arco-íris saindo de (x, y). */
export function arcoIris(g: C, x: number, y: number, R: number, cores: string[], a0 = Math.PI, a1 = Math.PI * 2) {
  g.save()
  g.lineWidth = (R * 0.44) / cores.length + 0.8
  cores.forEach((c, i) => {
    g.strokeStyle = c
    g.beginPath()
    g.arc(x, y, R - ((i + 0.5) * R * 0.44) / cores.length, a0, a1)
    g.stroke()
  })
  g.restore()
}
export const nuvem = estilo({
  folga: [50, 60], vem: 'pula', fora: 100,
  corpo(g, X, w, h, q) {
    const { destaque, destaque2, extra, tinta } = X.k.cores
    if (!ePlaca(q)) {
      const p = redondo(w, h, q.r)
      soSombra(g, (z) => z.fill(p), alfa(tinta, 0.32), 8, 0, 4)
      g.fillStyle = q.cor
      g.fill(p)
      porDentro(g, p, alfa(BR, 0.75), Math.min(6, h * 0.1), 0, Math.min(5, h * 0.09))
      return
    }
    const m = grande(q)
    const R = m ? 60 : Math.min(34, h * 0.36)
    if (m) {
      arcoIris(g, w - 58, 34, 88, [destaque, destaque2, extra, mistura(extra, destaque, 0.5)])
      g.save()
      g.translate(-9, 16)
      g.fillStyle = mistura(extra, BR, 0.35)
      g.fill(gomos(w + 18, h, q.n + 4, R * 1.1))
      g.restore()
    }
    const p = gomos(w, h, q.n, R)
    soSombra(g, (z) => z.fill(p), alfa(mistura(tinta, extra, 0.3), 0.5), 26, 0, 13)
    g.fillStyle = q.cor
    g.fill(p)
    porDentro(g, p, alfa(mistura(q.cor, extra, 0.55), 0.75), m ? 26 : 13, 0, m ? -12 : -6)
    if (!m) return
    // as estrelas
    g.save()
    sombra(g, alfa(tinta, 0.3), 8, 0, 4)
    g.lineJoin = 'round'
    for (const [x, y, r, a, cor] of [[4, 14, 30, -0.2, destaque2], [w - 8, h - 16, 24, 0.25, destaque], [44, -12, 13, 0.3, destaque]] as const) {
      pontas(g, x, y, r, 5, 0.52, a)
      g.fillStyle = g.strokeStyle = cor
      g.lineWidth = r * 0.3
      g.stroke()
      g.fill()
    }
    g.restore()
  },
  fundo: tela('sobe', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    const v = H > W
    g.fillStyle = degrade(g, 0, 0, 0, H, [extra, mistura(extra, BR, 0.62)])
    g.fillRect(0, 0, W, H)
    // o sol e o arco-íris
    const [sx, sy, sr] = [W * (v ? 0.82 : 0.88), H * (v ? 0.09 : 0.16), m * 0.12]
    g.fillStyle = mistura(destaque2, BR, 0.3)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      g.save()
      g.translate(sx, sy)
      g.rotate(a)
      g.fill(redondo(sr * 0.5, sr * 0.2, sr * 0.1, sr * 1.2, -sr * 0.1))
      g.restore()
    }
    disco(g, sx, sy, sr, destaque2)
    arcoIris(g, W * (v ? 0.14 : 0.13), H * (v ? 0.29 : 0.42), m * 0.36, [destaque, mistura(destaque, destaque2, 0.6), destaque2, '#8fe08a', mistura(extra, '#2b6fd6', 0.5)])
    const nuv = (x: number, y: number, w: number, h: number, n: number, a = 1) => {
      g.save()
      g.translate(W * x, H * y)
      const p = gomos(m * w, m * h, n, m * h * 0.42)
      soSombra(g, (z) => z.fill(p), 'rgba(40,90,150,.28)', 26, 0, 14)
      g.fillStyle = alfa(fundo, a)
      g.fill(p)
      porDentro(g, p, alfa(mistura(extra, BR, 0.25), 0.7), 34, 0, -16)
      g.restore()
    }
    nuv(-0.06, v ? 0.26 : 0.36, 0.56, 0.2, 1)
    nuv(v ? 0.6 : 0.76, v ? 0.17 : 0.3, 0.5, 0.17, 2)
    nuv(-0.12, 0.88, 0.9, 0.34, 3)
    nuv(v ? 0.45 : 0.36, 0.9, 0.8, 0.3, 4)
    nuv(v ? 0.5 : 0.74, v ? 0.85 : 0.82, 0.8, 0.34, 5)
    const [w, h] = [W * (v ? 0.9 : 0.62), H * (v ? 0.34 : 0.54)]
    g.save()
    g.translate((W - w) / 2, (H - h) / 2)
    const p = gomos(w, h, 7, m * 0.13)
    soSombra(g, (z) => z.fill(p), 'rgba(40,90,150,.34)', 50, 0, 24)
    g.fillStyle = fundo
    g.fill(p)
    porDentro(g, p, alfa(mistura(extra, BR, 0.25), 0.7), 50, 0, -24)
    g.restore()
  }),
})

// ---------- retrospectiva ----------
/** Formas onduladas, uma dentro da outra, em cores chapadas. */
export function ondas(g: C, x: number, y: number, R: number, cores: string[], q: number, giro: number, gomo = 8, amp = 0.09) {
  for (let i = 0; i < q; i++) {
    const r = R * (1 - i / q)
    g.beginPath()
    for (let j = 0; j <= 72; j++) {
      const a = (j / 72) * Math.PI * 2
      const d = r * (1 + Math.sin(a * gomo + giro * (i % 2 ? -1 : 1) + i * 0.7) * amp)
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
    }
    g.fillStyle = cores[i % cores.length]
    g.fill()
  }
}
export const retrospecto = estilo({
  folga: [44, 50], vem: 'sobe', vivo: 15, vivoCheia: 20,
  bordas: (X, o) => (oGrande(o) ? [0, 74 * X.e, 0, 0] : [0, 0, 0, 0]),
  corpo(g, _X, w, h, q) {
    const p = redondo(w, h, ePlaca(q) ? (grande(q) ? 34 : 22) : q.r)
    if (ePlaca(q)) soSombra(g, (z) => z.fill(p), 'rgba(20,5,60,.45)', 26, 0, 11)
    g.fillStyle = q.cor
    g.fill(p)
  },
  anda(c, X, w, h, q, t) {
    if (!grande(q)) return
    const cs = outras(X, q).slice(0, 4)
    c.beginPath()
    c.roundRect(0, 0, w, h, 34)
    c.clip()
    const R = Math.min(h * 0.56, 118 * X.e) * freia(pr(t, 0.1, 0.9))
    ondas(c, w, 0, R, cs, 5, t * 0.9)
    ondas(c, 0, h * 1.04, R * 0.5, [cs[1], cs[0], cs[3] ?? cs[0]], 3, -t * 0.9, 6)
  },
  fundo: tela('sobe', (g, X, W, H) => {
    g.fillStyle = X.k.cores.fundo
    g.fillRect(0, 0, W, H)
  }, (c, X, W, H, t) => {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    const u = freia(pr(t, 0.15, 1.1))
    const v = H > W
    ondas(c, W, H * 0.02, m * (v ? 0.54 : 0.5) * u, [destaque, destaque2, extra, fundo, tinta], 7, t * 0.8)
    ondas(c, 0, H * 0.99, m * (v ? 0.54 : 0.5) * u, [destaque2, extra, destaque, fundo, tinta], 7, -t * 0.8)
    ondas(c, W * 0.06, H * 0.1, m * 0.13 * u, [extra, destaque], 2, t, 6)
    ondas(c, W * 0.94, H * 0.9, m * 0.13 * u, [destaque, extra], 2, -t, 6)
  }),
})
