// Os estilos de papel e de mão: risografia, jornal, recados, álbum, recortes, lousa, pincel, aquarela, spray, quadrinhos, mangá, cupom,
// ingresso e bordado.
import { alfa, brilho, mistura } from '../core/kits'
import { fixaNo } from '../core/palavrasFixas'
import { acaso, caixa, degrade, disco, icone, malha, mancha, pincelSeco, rasgado, texturizar, trama, treme, type C } from './motionBase'
import { fixa, semSombra, sombra, type Ctx } from './motionEscrita'
import { bilhete, codigoBarras, costura, dentes, estilo, explosao, letreiro, listradas, ondulada, pontas, porDentro, redondo, reticula, soSombra, tela, tesoura, type Corpo } from './motionEstilo'
import type { OpPlaca } from './motionPlacas'

const BR = '#ffffff'
const PT = '#000000'
const ePlaca = (q: Corpo) => q.tipo === 'placa' || q.tipo === 'balao'
const grande = (q: Corpo) => q.tipo === 'placa' && q.porte === 'grande'
const oGrande = (o: OpPlaca) => (o.porte ?? 'grande') === 'grande'
/** A tinta que se lê por cima do material. */
const tintaEm = (X: Ctx, q: Corpo) => (brilho(q.cor) > 0.35 === brilho(X.k.cores.tinta) > 0.35 ? X.k.cores.fundo : X.k.cores.tinta)
/** Uma folha: a sombra, a cor e as fibras. */
function folha(g: C, w: number, h: number, p: Path2D, cor: string, fibra = 1, escuro = 'rgba(20,12,4,.42)', borrao = 22, dy = 10) {
  soSombra(g, (z) => z.fill(p), escuro, borrao, 0, dy)
  g.fillStyle = cor
  g.fill(p)
  g.save()
  g.clip(p)
  texturizar(g, 'papel', -30, -30, w + 60, h + 60, fibra)
  g.restore()
}

// ---------- risografia ----------
export const riso = estilo({
  folga: [40, 50], vem: 'pousa', torto: 0.012,
  corpo(g, X, w, h, q) {
    const { fundo, destaque, destaque2 } = X.k.cores
    if (!ePlaca(q)) {
      const p = redondo(w, h, q.r)
      const d = Math.min(6, h * 0.1)
      // a outra tinta, fora de registro
      g.save()
      g.translate(d, d * 0.8)
      g.fillStyle = q.cor === destaque ? destaque2 : destaque
      g.fill(p)
      g.restore()
      g.fillStyle = q.cor
      g.fill(p)
      g.save()
      g.clip(p)
      trama(g, 'toner', 0, 0, w, h, fundo, 0.45)
      g.restore()
      return
    }
    const p = redondo(w, h, 3)
    folha(g, w, h, p, q.cor, 0.8)
    const cor = tintaEm(X, q)
    const claro = brilho(q.cor) > 0.35
    g.save()
    g.clip(p)
    if (claro) g.globalCompositeOperation = 'multiply'
    if (grande(q)) {
      const R = Math.min(h * 0.44, w * 0.25)
      g.save()
      g.beginPath()
      g.arc(w - R * 0.3, R * 0.22, R, 0, 7)
      g.clip()
      reticula(g, w - R * 1.35, -R, R * 1.6, R * 2.3, 11, destaque2, (fx, fy) => 0.2 + fx * 1.05 - fy * 0.12, 0.42)
      g.restore()
      g.fillStyle = destaque
      g.fillRect(0, h - 24, w * 0.64, 24)
      g.fillStyle = destaque2
      g.fillRect(w * 0.42, h - 12, w * 0.6, 12)
      // a marca de registro e as amostras das tintas
      g.strokeStyle = cor
      g.lineWidth = 1.8
      g.beginPath()
      g.arc(24, 24, 7, 0, 7)
      g.moveTo(12, 24)
      g.lineTo(36, 24)
      g.moveTo(24, 12)
      g.lineTo(24, 36)
      g.stroke()
    } else {
      g.fillStyle = destaque
      g.fillRect(0, 0, 13, h)
      g.fillStyle = destaque2
      g.fillRect(0, h - 11, w * 0.7, 11)
    }
    g.globalCompositeOperation = 'source-over'
    trama(g, 'toner', 0, 0, w, h, q.cor, 0.5)
    g.restore()
  },
  fundo: tela('faixas', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2 } = X.k.cores
    const m = Math.min(W, H)
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    texturizar(g, 'papel', 0, 0, W, H, 0.8)
    g.globalCompositeOperation = 'multiply'
    g.save()
    const [cx, cy, R] = [W * 0.88, H * 0.1, m * 0.32]
    g.beginPath()
    g.arc(cx, cy, R, 0, 7)
    g.clip()
    reticula(g, cx - R, cy - R, R * 2, R * 2, 19, destaque, (_, fy) => 1.1 - fy * 0.95, 0.42)
    g.restore()
    disco(g, W * 0.08, H * 0.93, m * 0.32, destaque2)
    // as ondas de baixo
    g.strokeStyle = tinta
    g.lineWidth = m * 0.017
    for (let i = 0; i < 5; i++) {
      g.beginPath()
      for (let x = -20; x <= W + 20; x += 12) g.lineTo(x, H * 0.86 + i * m * 0.036 + Math.sin(x * 0.0085 + i * 0.35) * m * 0.03)
      g.stroke()
    }
    g.fillStyle = destaque
    g.save()
    g.translate(W * 0.1, H * 0.16)
    g.rotate(-0.2)
    for (let i = 0; i < 5; i++) g.fillRect(-m * 0.1, i * m * 0.034, m * 0.24, m * 0.015)
    g.restore()
    g.globalCompositeOperation = 'source-over'
    trama(g, 'toner', 0, 0, W, H, fundo, 0.8)
  }),
})

// ---------- jornal ----------
/** Texto corrido em colunas: só o desenho das linhas. */
export function colunas(g: C, x: number, y: number, w: number, h: number, cols: number, cor: string, passo: number, n: number) {
  const vao = passo * 2.4
  const lw = (w - vao * (cols - 1)) / cols
  g.fillStyle = cor
  for (let i = 0; i < cols; i++)
    for (let j = 0; (j + 0.5) * passo < h; j++) {
      const fim = lw * (acaso(n + i * 7 + j * 3.1) > 0.84 ? 0.35 + acaso(n + j) * 0.4 : 1)
      for (let a = 0, k = 0; a < fim - passo * 0.6; k++) {
        const l = Math.min(fim - a, passo * (1 + acaso(n + i * 31 + j * 17 + k * 5.3) * 3.4))
        g.fillRect(x + i * (lw + vao) + a, y + j * passo, l, passo * 0.36)
        a += l + passo * 0.42
      }
    }
}
const velho = (g: C, p: Path2D, a = 0.34) => porDentro(g, p, alfa('#6b4a1c', a), 46)
export const jornal = estilo({
  folga: [30, 46], vem: 'pousa', torto: 0.014,
  bordas: (X, o) => (oGrande(o) ? [44 * X.e, 0, 58 * X.e, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const cor = tintaEm(X, q)
    const e = X.e
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      g.fill(redondo(w, h, q.r))
      if (h > 34 && w > 34) {
        g.strokeStyle = alfa(brilho(q.cor) > 0.35 ? PT : BR, 0.55)
        g.lineWidth = 1.5
        g.stroke(redondo(w - 8, h - 8, Math.max(0, q.r - 4), 4, 4))
      }
      return
    }
    const p = rasgado(w, h, q.n, grande(q) ? 3.6 : 2.4, 0.8)
    folha(g, w, h, p, q.cor, 1.3)
    velho(g, p)
    if (!grande(q)) return
    const f = 30
    g.save()
    g.clip(p)
    letreiro(g, X, fixa(X, 'Nº', 'Nº ' + Math.floor(1000 + acaso(q.n) * 8000)), f, 22 * e, 17 * e, cor, { papel: 'texto', caixa: false })
    letreiro(g, X, fixa(X, 'Edição extra', fixaNo('Edição extra', X.idioma)), w - f, 22 * e, 17 * e, cor, { papel: 'texto', al: 'dir', caixa: false })
    g.fillStyle = cor
    pontas(g, w / 2, 22 * e, 9 * e)
    g.fill()
    g.fillRect(f, 38 * e, w - f * 2, 3.4)
    g.fillRect(f, 38 * e + 6, w - f * 2, 1.2)
    const y = h - 52 * e
    g.fillRect(f, y - 9 * e, w - f * 2, 1.4)
    colunas(g, f, y, w - f * 2, 38 * e, w > 560 ? 3 : 2, alfa(cor, 0.42), 8.4 * e, q.n)
    g.restore()
  },
  fundo: tela('cortina', (g, X, W, H) => {
    const { fundo, tinta, extra } = X.k.cores
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    texturizar(g, 'papel', 0, 0, W, H, 1.4)
    const [f, v] = [W * 0.045, H > W]
    g.fillStyle = tinta
    g.fillRect(f, f, W - f * 2, 8)
    g.fillRect(f, f + 14, W - f * 2, 2)
    colunas(g, f, f + 40, W - f * 2, H - f * 2 - 40, v ? 4 : 6, alfa(tinta, 0.26), v ? 17 : 16, 3)
    // as fotos em retícula
    for (const [x, y, w, h, n] of v ? [[f, f + 40, 0.44, 0.17, 1], [W - f - (W - f * 2) * 0.47, H * 0.77, 0.47, 0.17, 2]] : [[f, f + 40, 0.3, 0.27, 1], [W - f - (W - f * 2) * 0.315, H * 0.68, 0.315, 0.25, 2]]) {
      const [a, b] = [(W - f * 2) * w, H * h]
      caixa(g, x - 12, y - 12, a + 24, b + 24, 0, fundo)
      caixa(g, x, y, a, b, 0, mistura(fundo, extra, 0.35))
      reticula(g, x, y, a, b, 9, tinta, (fx, fy) => 0.12 + 0.8 * Math.abs(Math.sin(fx * 3.1 * n + fy * 2.2)) * (0.35 + fy * 0.6), 0.7)
    }
    // a manchete no meio
    const [mw, mh] = [W * (v ? 0.9 : 0.72), H * (v ? 0.36 : 0.52)]
    const [x, y] = [(W - mw) / 2, (H - mh) / 2]
    caixa(g, x - 20, y - 20, mw + 40, mh + 40, 0, fundo)
    texturizar(g, 'papel', x - 20, y - 20, mw + 40, mh + 40, 1.4)
    g.fillStyle = tinta
    for (const yy of [y, y + mh - 9]) {
      g.fillRect(x, yy, mw, 9)
      g.fillRect(x, yy + (yy === y ? 15 : -8), mw, 2)
    }
    const p = new Path2D()
    p.rect(0, 0, W, H)
    porDentro(g, p, alfa('#6b4a1c', 0.4), 160)
  }),
})

// ---------- recados ----------
/** Um papelzinho com cola em cima e o canto levantado. */
export function recadinho(g: C, w: number, h: number, cor: string, k: number) {
  const s = new Path2D()
  s.moveTo(w * 0.04, h * 0.4)
  s.lineTo(w * 0.97, h * 0.4)
  s.lineTo(w + k * 0.05, h + k * 0.2)
  s.quadraticCurveTo(w * 0.72, h - k * 0.25, w * 0.3, h + 2)
  s.lineTo(w * 0.02, h + 1)
  s.closePath()
  soSombra(g, (z) => z.fill(s), 'rgba(30,20,0,.55)', Math.max(6, k * 0.5), 2, k * 0.22)
  soSombra(g, (z) => z.fillRect(3, 3, w - 6, h * 0.6), 'rgba(30,20,0,.3)', 9, 0, 3)
  const p = new Path2D()
  p.moveTo(0, 0)
  p.lineTo(w, 0)
  p.lineTo(w, h - k * 1.25)
  p.quadraticCurveTo(w - k * 0.02, h - k * 0.42, w - k * 0.3, h - k * 0.22)
  p.quadraticCurveTo(w - k * 0.9, h - k * 0.02, w - k * 1.9, h)
  p.lineTo(0, h)
  p.closePath()
  const d = g.createLinearGradient(0, 0, 0, h)
  const cola = Math.min(0.3, (k * 1.3) / h)
  for (const [f, c] of [[0, mistura(cor, PT, 0.1)], [cola, mistura(cor, PT, 0.055)], [cola + 0.02, cor], [1, mistura(cor, BR, 0.14)]] as const) d.addColorStop(f, c)
  g.fillStyle = d
  g.fill(p)
  g.save()
  g.clip(p)
  g.fillStyle = degrade(g, w - k * 2.4, h - k * 2.4, w, h, [alfa(PT, 0), alfa(PT, 0.1), alfa(BR, 0.55), alfa(BR, 0.1)])
  g.fillRect(w - k * 4, h - k * 4, k * 4, k * 4)
  g.restore()
}
export const recado = estilo({
  folga: [44, 46], vem: 'pousa', torto: 0.028, naPlaca: true,
  corpo(g, _X, w, h, q) {
    if (ePlaca(q)) return recadinho(g, w, h, q.cor, grande(q) ? 42 : Math.min(26, h * 0.28))
    const p = redondo(w, h, q.r)
    soSombra(g, (z) => z.fill(p), 'rgba(30,20,0,.3)', 6, 0, 3)
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, PT, 0.06), mistura(q.cor, BR, 0.1)])
    g.fill(p)
  },
  fundo: tela('desce', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    // o quadro branco
    g.fillStyle = degrade(g, 0, 0, W, H, ['#fbfbf8', '#e9eae6'])
    g.fillRect(0, 0, W, H)
    malha(g, 'grade', 0, 0, W, H, 54, alfa(tinta, 0.05))
    const v = H > W
    const L = Math.min(W, H) * (v ? 0.27 : 0.24)
    const onde: [number, number, string][] = v
      ? [[0.02, 0.03, destaque], [0.37, 0.05, destaque2], [0.72, 0.025, extra], [0.05, 0.19, extra], [0.7, 0.18, fundo], [0.01, 0.7, destaque2], [0.38, 0.75, fundo], [0.72, 0.72, destaque], [0.08, 0.86, destaque], [0.42, 0.89, extra], [0.71, 0.87, destaque2]]
      : [[0.015, 0.05, destaque], [0.17, 0.02, extra], [0.02, 0.38, destaque2], [0.015, 0.69, extra], [0.165, 0.72, fundo], [0.7, 0.03, destaque2], [0.855, 0.05, fundo], [0.86, 0.38, destaque], [0.7, 0.72, destaque], [0.855, 0.7, extra]]
    onde.forEach(([a, b, cor], i) => {
      g.save()
      g.translate(W * a + L / 2, H * b + L / 2)
      g.rotate(treme(i * 3.7 + 1) * 0.12)
      g.translate(-L / 2, -L / 2)
      recadinho(g, L, L, cor, L * 0.17)
      // rabiscos de caneta
      const pen = alfa(tinta, 0.62)
      if (i % 3 === 0) icone(g, (['estrela', 'lampada', 'check', 'coracao'] as const)[(i / 3) % 4 | 0] as 'check', L * 0.3, L * 0.3, L * 0.42, pen, 1.8)
      else {
        g.strokeStyle = pen
        g.lineWidth = 4
        g.lineCap = 'round'
        for (let j = 0; j < 4; j++) {
          g.beginPath()
          for (let x = 0; x <= L * (j === 3 ? 0.36 : 0.62); x += 9) g.lineTo(L * 0.18 + x, L * (0.3 + j * 0.14) + Math.sin(x * 0.55 + j) * 2.6)
          g.stroke()
        }
      }
      g.restore()
    })
  }),
})

// ---------- álbum ----------
/** Um pedaço de fita decorada, com o meio em (x, y). */
export function washi(g: C, x: number, y: number, w: number, h: number, giro: number, cor: string, tipo: number) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.translate(-w / 2, -h / 2)
  const p = new Path2D()
  const q = 6
  p.moveTo(0, 0)
  p.lineTo(w, 0)
  for (let i = 1; i < q; i++) p.lineTo(w - (i % 2 ? 6 : 0), (h * i) / q)
  p.lineTo(w, h)
  p.lineTo(0, h)
  for (let i = q - 1; i > 0; i--) p.lineTo(i % 2 ? 6 : 0, (h * i) / q)
  p.closePath()
  soSombra(g, (z) => z.fill(p), 'rgba(40,20,20,.3)', 7, 0, 3)
  g.fillStyle = alfa(cor, 0.9)
  g.fill(p)
  g.clip(p)
  const b = alfa(BR, 0.5)
  if (tipo % 3 === 0) listradas(g, 0, 0, w, h, h * 0.62, b, 0.45, 0.8)
  else if (tipo % 3 === 1) for (let a = 0; a * h * 0.42 < w + h; a++) for (let j = 0; j < 3; j++) disco(g, a * h * 0.42 + (j % 2) * h * 0.21, h * (0.2 + j * 0.3), h * 0.075, b)
  else {
    g.fillStyle = b
    g.fillRect(0, h * 0.16, w, h * 0.1)
    g.fillRect(0, h * 0.74, w, h * 0.1)
  }
  g.fillStyle = degrade(g, 0, 0, 0, h, [alfa(BR, 0.28), alfa(BR, 0), alfa(PT, 0.05)])
  g.fillRect(0, 0, w, h)
  g.restore()
}
/** Uma florzinha de papel. */
export function flor(g: C, x: number, y: number, r: number, cor: string, miolo: string, giro = 0) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    g.moveTo(0, 0)
    g.ellipse(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.46, r * 0.3, a, 0, 7)
  }
  g.fillStyle = cor
  sombra(g, 'rgba(40,20,20,.28)', 6, 0, 3)
  g.fill()
  semSombra(g)
  g.strokeStyle = alfa(BR, 0.4)
  g.lineWidth = r * 0.035
  g.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    g.moveTo(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24)
    g.lineTo(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76)
  }
  g.stroke()
  disco(g, 0, 0, r * 0.2, miolo)
  g.restore()
}
export const album = estilo({
  folga: [46, 50], vem: 'pousa', torto: 0.018,
  corpo(g, X, w, h, q) {
    const { destaque, destaque2, extra } = X.k.cores
    if (!ePlaca(q)) {
      const p = redondo(w, h, q.r)
      soSombra(g, (z) => z.fill(p), 'rgba(60,30,30,.28)', 7, 0, 3)
      g.fillStyle = q.cor
      g.fill(p)
      if (h > 40) costura(g, redondo(w - 12, h - 12, Math.max(0, q.r - 6), 6, 6), alfa(BR, 0.8), 2, 10)
      return
    }
    const m = grande(q)
    // o papel estampado que fica por baixo
    const d = m ? 13 : 8
    g.save()
    g.translate(w / 2, h / 2)
    g.rotate(m ? -0.022 : -0.014)
    const b = redondo(w + d * 2, h + d * 2, 5, -w / 2 - d, -h / 2 - d)
    soSombra(g, (z) => z.fill(b), 'rgba(60,30,30,.4)', 22, 0, 10)
    g.fillStyle = mistura(q.cor === destaque ? destaque2 : destaque, BR, 0.32)
    g.fill(b)
    g.clip(b)
    for (let a = -w; a < w; a += 24) for (let j = -h; j < h; j += 24) disco(g, a + ((j / 24) % 2 ? 12 : 0), j, 3.2, alfa(BR, 0.55))
    g.restore()
    const p = rasgado(w, h, q.n, 1.6, 1)
    folha(g, w, h, p, q.cor, 0.9, 'rgba(60,30,30,.3)', 9, 3)
    if (m) {
      costura(g, redondo(w - 26, h - 26, 12, 13, 13), alfa(destaque2, 0.75), 2.4, 13)
      washi(g, 12, 16, 128, 36, -0.62, destaque2, 0)
      washi(g, w - 14, h - 14, 118, 34, -0.6, extra, 1)
      flor(g, w - 16, 14, 32, destaque, extra, 0.3)
    } else washi(g, w * 0.5, 0, Math.min(92, w * 0.4), 24, treme(q.n) * 0.08, destaque2, 0)
  },
  fundo: tela('sobe', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    g.fillStyle = mistura(destaque, BR, 0.72)
    g.fillRect(0, 0, W, H)
    // o xadrez
    const q = 58
    g.fillStyle = alfa(destaque, 0.16)
    for (let x = 0; x < W; x += q * 2) g.fillRect(x, 0, q, H)
    for (let y = 0; y < H; y += q * 2) g.fillRect(0, y, W, q)
    texturizar(g, 'papel', 0, 0, W, H, 0.7)
    const v = H > W
    const [w, h] = [W * (v ? 0.88 : 0.72), H * (v ? 0.5 : 0.7)]
    g.save()
    g.translate(W / 2, H / 2)
    g.rotate(0.025)
    const b = redondo(w + 40, h + 40, 6, -w / 2 - 20, -h / 2 - 20)
    folha(g, 0, 0, b, mistura(destaque2, BR, 0.25), 1, 'rgba(60,30,30,.4)', 40, 16)
    g.restore()
    g.save()
    g.translate((W - w) / 2, (H - h) / 2)
    const p = rasgado(w, h, 5, 2.4, 1)
    folha(g, w, h, p, fundo, 1, 'rgba(60,30,30,.35)', 18, 6)
    costura(g, redondo(w - 60, h - 60, 26, 30, 30), alfa(destaque2, 0.8), 3.4, 18)
    washi(g, 40, 34, 280, 74, -0.62, destaque2, 0)
    washi(g, w - 44, h - 38, 280, 74, -0.6, extra, 1)
    for (const [x, y, r, a, c] of [[w - 40, 40, 92, 0.2, destaque], [w - 138, 6, 54, 0.6, extra], [w + 10, 142, 48, 0, destaque2], [36, h - 40, 84, 0.4, destaque], [130, h - 4, 50, 0.1, destaque2], [-8, h - 140, 46, 0.7, extra]] as const) flor(g, x, y, r, c, c === extra ? destaque : extra, a)
    g.restore()
  }),
})

// ---------- recortes ----------
/** Uma folha recortada à tesoura, de braços redondos. */
export function alga(g: C, x: number, y: number, s: number, giro: number, cor: string, n: number) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.scale(s, s)
  g.strokeStyle = cor
  g.lineCap = g.lineJoin = 'round'
  g.lineWidth = 0.19
  g.beginPath()
  g.moveTo(0, 0.5)
  g.quadraticCurveTo(treme(n) * 0.07, 0, treme(n + 1) * 0.05, -0.46)
  g.stroke()
  g.lineWidth = 0.165
  for (let i = 0; i < 4; i++)
    for (const l of [-1, 1]) {
      const [a, L] = [0.34 - i * 0.21 + l * 0.04, 0.39 - i * 0.045 + treme(n + i * 3 + l) * 0.05]
      g.beginPath()
      g.moveTo(0, a)
      g.quadraticCurveTo(l * L * 0.6, a + 0.02, l * L, a - 0.17 - acaso(n + i * 5 + l) * 0.05)
      g.stroke()
    }
  g.restore()
}
export const recortes = estilo({
  folga: [40, 52], vem: 'cresce', torto: 0.012,
  corpo(g, X, w, h, q) {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const p = q.tipo === 'disco' || q.r >= h / 2 - 1 ? ondulada(w, h, q.n, Math.min(4, h * 0.05), Math.max(30, h * 0.8)) : tesoura(w, h, q.n, ePlaca(q) ? (grande(q) ? 13 : 7) : Math.min(4, h * 0.07))
    const pousa = (f: () => void) => {
      g.save()
      sombra(g, 'rgba(30,20,10,.34)', ePlaca(q) ? 9 : 4, 0, ePlaca(q) ? 5 : 2)
      f()
      g.restore()
    }
    if (ePlaca(q)) {
      const outras = [destaque, destaque2, extra, fundo].filter((c) => c !== q.cor)
      if (grande(q)) {
        const a = Math.min(150, h * 0.62)
        pousa(() => alga(g, w - a * 0.1, a * 0.02, a, 0.5, outras[1], q.n))
        g.save()
        g.translate(-13, 13)
        pousa(() => {
          g.fillStyle = outras[0]
          g.fill(tesoura(w * 0.86, h + 2, q.n + 5, 15))
        })
        g.restore()
        pousa(() => alga(g, a * 0.05, h + a * 0.02, a * 0.72, -2.4, outras[2] === fundo ? outras[1] : outras[2], q.n + 4))
      } else {
        g.save()
        g.translate(-7, 7)
        g.fillStyle = outras[0]
        pousa(() => g.fill(tesoura(w * 0.7, h, q.n + 5, 8)))
        g.restore()
      }
    }
    pousa(() => {
      g.fillStyle = q.cor
      g.fill(p)
    })
    g.save()
    g.clip(p)
    texturizar(g, 'papel', -20, -20, w + 40, h + 40, 0.7)
    g.restore()
  },
  fundo: tela('blocos', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    const v = H > W
    const bloco = (x: number, y: number, w: number, h: number, cor: string, folhaCor: string, n: number) => {
      g.save()
      g.translate(x * W, y * H)
      const [a, b] = [w * W, h * H]
      sombra(g, 'rgba(30,20,10,.25)', 12, 0, 6)
      g.fillStyle = cor
      g.fill(tesoura(a, b, n, 20))
      const s = Math.min(a, b) * 0.84
      const q = Math.max(1, Math.round(Math.max(a, b) / (s * 1.15)))
      for (let i = 0; i < q; i++) alga(g, a > b ? (a * (i + 0.5)) / q : a / 2, a > b ? b / 2 : (b * (i + 0.5)) / q, s, treme(n + i * 3) * 0.35, folhaCor, n + i)
      g.restore()
    }
    if (v) {
      bloco(-0.02, -0.01, 0.42, 0.2, destaque, fundo, 1)
      bloco(0.4, -0.02, 0.32, 0.15, extra, tinta, 2)
      bloco(0.72, -0.01, 0.32, 0.27, destaque2, fundo, 3)
      bloco(-0.03, 0.74, 0.33, 0.28, tinta, extra, 4)
      bloco(0.3, 0.85, 0.36, 0.17, destaque2, extra, 5)
      bloco(0.65, 0.79, 0.38, 0.23, destaque, fundo, 6)
    } else {
      bloco(-0.01, -0.02, 0.15, 0.46, destaque, fundo, 1)
      bloco(-0.01, 0.44, 0.13, 0.3, extra, tinta, 2)
      bloco(-0.01, 0.74, 0.2, 0.29, destaque2, fundo, 3)
      bloco(0.8, -0.02, 0.21, 0.32, tinta, extra, 4)
      bloco(0.87, 0.3, 0.14, 0.38, destaque2, extra, 5)
      bloco(0.83, 0.68, 0.18, 0.35, destaque, fundo, 6)
    }
    texturizar(g, 'papel', 0, 0, W, H, 0.7)
  }),
})

// ---------- lousa ----------
function madeira(g: C, w: number, h: number, m: number, n: number) {
  const p = redondo(w + m * 2, h + m * 2, 7, -m, -m)
  soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.5)', 26, 0, 12)
  g.fillStyle = '#a8703c'
  g.fill(p)
  g.save()
  g.clip(p)
  // os veios
  for (let i = 0; i < 46; i++) {
    const deitado = i % 2
    g.strokeStyle = acaso(n + i) > 0.5 ? 'rgba(70,38,12,.28)' : 'rgba(255,214,160,.2)'
    g.lineWidth = 0.8 + acaso(i) * 1.4
    const d = acaso(n + i * 3.3) * m
    g.beginPath()
    if (deitado) {
      const y = i % 4 === 1 ? -m + d : h + d
      g.moveTo(-m, y)
      g.bezierCurveTo(w * 0.3, y + treme(i) * 3, w * 0.7, y - treme(i) * 3, w + m, y)
    } else {
      const x = i % 4 ? -m + d : w + d
      g.moveTo(x, -m)
      g.bezierCurveTo(x + treme(i) * 3, h * 0.3, x - treme(i) * 3, h * 0.7, x, h + m)
    }
    g.stroke()
  }
  g.restore()
  porDentro(g, p, 'rgba(255,230,190,.55)', 3, 0, 2)
  porDentro(g, p, 'rgba(50,24,4,.5)', 5, 0, -3)
}
function quadro(g: C, w: number, h: number, cor: string, n: number) {
  g.fillStyle = degrade(g, 0, 0, w * 0.4, h, [mistura(cor, BR, 0.07), cor, mistura(cor, PT, 0.12)])
  g.fillRect(0, 0, w, h)
  g.save()
  g.beginPath()
  g.rect(0, 0, w, h)
  g.clip()
  // o apagador que passou
  g.lineCap = 'round'
  const d = Math.min(120, h * 0.34)
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = alfa(BR, 0.028)
    g.lineWidth = d * (0.6 + acaso(n + i) * 0.7)
    g.beginPath()
    g.moveTo(w * acaso(n + i * 3) - d, h * acaso(n + i * 5))
    g.quadraticCurveTo(w * acaso(n + i * 7), h * acaso(n + i * 9), w * acaso(n + i * 11) + d, h * acaso(n + i * 13))
    g.stroke()
  }
  trama(g, 'toner', 0, 0, w, h, BR, 0.07)
  g.restore()
  const p = new Path2D()
  p.rect(0, 0, w, h)
  porDentro(g, p, 'rgba(0,0,0,.45)', 16, 0, 4)
}
export const lousa = estilo({
  folga: [38, 48], vem: 'cai',
  corpo(g, X, w, h, q) {
    const { fundo, destaque, destaque2 } = X.k.cores
    if (!ePlaca(q)) {
      const p = redondo(w, h, q.r)
      g.fillStyle = q.cor
      g.fill(p)
      g.save()
      g.clip(p)
      trama(g, 'toner', 0, 0, w, h, fundo, 0.75)
      listradas(g, 0, 0, w, h, 9, alfa(fundo, 0.16), 0.3, 1)
      g.restore()
      return
    }
    const m = grande(q) ? 17 : Math.min(11, h * 0.12)
    madeira(g, w, h, m, q.n)
    quadro(g, w, h, q.cor, q.n)
    if (!grande(q)) return
    // os gizes na beirada
    for (const [x, L, a, cor] of [[w * 0.72, 58, 0.05, BR], [w * 0.72 + 66, 40, -0.09, destaque], [w * 0.72 - 40, 30, 0.12, destaque2]] as const) {
      g.save()
      g.translate(x, h + m * 0.1)
      g.rotate(a)
      sombra(g, 'rgba(0,0,0,.45)', 5, 0, 3)
      caixa(g, 0, -11, L, 11, 4, cor)
      semSombra(g)
      caixa(g, 0, -5, L, 5, 3, alfa(PT, 0.12))
      g.restore()
    }
  },
  fundo: tela('cortina', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const m = 34
    madeira(g, W - m * 2, H - m * 2, m, 3)
    g.save()
    g.translate(m, m)
    const [w, h] = [W - m * 2, H - m * 2]
    madeira(g, w, h, m, 3)
    quadro(g, w, h, fundo, 4)
    const v = H > W
    const D = Math.min(W, H) * 0.15
    const onde = v ? [[0.08, 0.05], [0.72, 0.07], [0.1, 0.84], [0.74, 0.83]] : [[0.05, 0.08], [0.83, 0.09], [0.055, 0.72], [0.84, 0.7]]
    ;(['lampada', 'coracao', 'seta', 'globo'] as const).forEach((nome, i) => {
      const [x, y] = [onde[i][0] * w, onde[i][1] * h]
      icone(g, nome, x, y, D, [destaque, destaque2, tinta, extra][i], 1.5)
      g.save()
      g.translate(5, 4)
      g.globalAlpha = 0.4
      icone(g, nome, x, y, D, [destaque, destaque2, tinta, extra][i], 1)
      g.restore()
    })
    // as contas pela metade
    ;['2 + 2 = 4', 'A B C', 'x² + y²', '3,14159'].forEach((s, i) => letreiro(g, X, fixa(X, s), w * (v ? [0.42, 0.4, 0.42, 0.4] : [0.2, 0.68, 0.2, 0.68])[i], h * [0.09, 0.14, 0.9, 0.86][i], D * 0.3, alfa(tinta, 0.4), { papel: 'texto' }))
    trama(g, 'toner', 0, 0, w, h, fundo, 0.8)
    g.restore()
  }),
})

// ---------- pincel ----------
/** Pinceladas largas, uma por cima da outra, secas no fim. */
export function pinceladas(g: C, w: number, h: number, n: number, cor: string, faixa: number) {
  const q = Math.max(1, Math.round(h / faixa))
  const b = h / q
  for (let i = 0; i < q; i++) {
    g.save()
    g.translate(treme(n + i * 3) * b * 0.16, b * i - b * 0.05)
    g.rotate(treme(n + i) * 0.006)
    const volta = i % 2
    if (volta) {
      g.translate(w, 0)
      g.scale(-1, 1)
    }
    pincelSeco(g, w, b * 1.1, n + i * 7, cor)
    g.restore()
  }
  g.save()
  g.globalCompositeOperation = 'destination-out'
  g.lineCap = 'round'
  for (let i = 0; i < q; i++)
    for (let j = 0; j < 15; j++) {
      // os fios sem tinta: mais compridos no fim do traço
      const y = b * (i + acaso(n + i * 5 + j * 3.1))
      const L = w * (0.05 + acaso(n + j * 7.3 + i) ** 2 * 0.4)
      const [a, z] = i % 2 ? [-b * 0.4, L * 0.7] : [w - L * 0.7, w + b * 0.4]
      g.globalAlpha = 0.35 + acaso(n + j) * 0.5
      g.lineWidth = 0.8 + acaso(n + j * 2.7) * 2.4
      g.beginPath()
      g.moveTo(a, y)
      g.lineTo(z, y + treme(n + j) * 3)
      g.stroke()
    }
  g.restore()
}
/** Respingos em volta de um ponto. */
export function respingos(g: C, x: number, y: number, r: number, q: number, n: number, cor: string) {
  g.fillStyle = cor
  g.beginPath()
  for (let i = 0; i < q; i++) {
    const a = acaso(n + i * 3.7) * Math.PI * 2
    const d = r * (0.2 + acaso(n + i * 5.9) * 0.8)
    const s = r * 0.012 + acaso(n + i * 7.7) ** 4 * r * 0.11
    const [px, py] = [x + Math.cos(a) * d, y + Math.sin(a) * d]
    g.moveTo(px + s, py)
    g.ellipse(px, py, s * (1 + acaso(n + i) * 0.5), s, a, 0, 7)
  }
  g.fill()
}
export const pincel = estilo({
  folga: [30, 58], vem: 'passa', fora: 130,
  corpo(g, X, w, h, q) {
    if (!ePlaca(q)) {
      if (q.tipo === 'linha' || h < 20) {
        g.fillStyle = q.cor
        g.fill(redondo(w, h, q.r))
      } else if (Math.abs(w - h) < 4) {
        g.fillStyle = q.cor
        g.fill(ondulada(w, h, q.n, h * 0.05, h * 0.5))
      } else pinceladas(g, w, h, q.n, q.cor, h)
      return
    }
    g.save()
    sombra(g, 'rgba(0,0,0,.0)', 0)
    const sobra = Math.min(54, h * 0.32)
    g.translate(-sobra, 0)
    pinceladas(g, w + sobra * 2, h, q.n, q.cor, grande(q) ? 118 * X.e : h)
    g.restore()
    if (!grande(q)) return
    respingos(g, w + 6, 4, 70, 16, q.n, q.cor)
    respingos(g, -4, h - 6, 60, 14, q.n + 9, q.cor)
  },
  fundo: tela('faixas', (g, X, W, H) => {
    const { fundo, tinta, destaque2, extra } = X.k.cores
    const escuro = brilho(tinta) > 0.35 ? PT : BR
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    // as cerdas na tinta fresca
    g.lineCap = 'round'
    for (let i = 0; i < 420; i++) {
      const y = acaso(i * 3.3) * H
      g.strokeStyle = acaso(i) > 0.5 ? alfa(BR, 0.05) : alfa(PT, 0.06)
      g.lineWidth = 1 + acaso(i * 5) * 5
      const x = acaso(i * 7.1) * W * 1.2 - W * 0.2
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x + W * 0.25, y + treme(i) * 16, x + W * (0.2 + acaso(i * 9) * 0.5), y)
      g.stroke()
    }
    const m = Math.min(W, H)
    const traco = (x: number, y: number, w: number, h: number, a: number, cor: string, n: number) => {
      g.save()
      g.translate(W * x, H * y)
      g.rotate(a)
      pincelSeco(g, w, h, n, cor)
      g.restore()
    }
    traco(-0.06, 0.1, W * 0.5, m * 0.13, -0.16, extra, 3)
    traco(0.62, 0.92, W * 0.5, m * 0.13, -0.16, extra, 8)
    traco(0.7, 0.05, W * 0.36, m * 0.045, -0.16, destaque2, 5)
    traco(-0.02, 0.93, W * 0.34, m * 0.045, -0.16, destaque2, 6)
    respingos(g, W * 0.86, H * 0.16, m * 0.24, 44, 4, alfa(escuro, 0.75))
    respingos(g, W * 0.13, H * 0.84, m * 0.22, 40, 9, alfa(escuro, 0.75))
  }),
})

// ---------- aquarela ----------
/** Uma aguada: camadas claras que se somam, com a beira mais forte. */
export function aguada(g: C, w: number, h: number, n: number, a: string, b: string, forca = 1) {
  for (let i = 0; i < 4; i++) {
    const p = ondulada(w, h, n + i * 11, Math.min(16, h * 0.06) + i * 2.4, 96 - i * 13)
    g.save()
    g.translate(treme(n + i * 1.3) * 7, treme(n + i * 3.1) * 5)
    g.fillStyle = degrade(g, 0, h * 0.2 * i, w, h * (1 - 0.2 * i), [alfa(a, 0.2 * forca), alfa(mistura(a, b, 0.5), 0.11 * forca), alfa(b, 0.22 * forca)])
    g.fill(p)
    g.strokeStyle = alfa(i % 2 ? a : b, 0.26 * forca)
    g.lineWidth = 2.2
    g.stroke(p)
    g.restore()
  }
}
/** Um raminho pintado. */
export function raminho(g: C, x: number, y: number, s: number, giro: number, cor: string, q = 7, forca = 0.5) {
  g.save()
  g.translate(x, y)
  g.rotate(giro)
  g.strokeStyle = alfa(cor, 0.85)
  g.lineWidth = Math.max(1.4, s * 0.011)
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(0, 0)
  g.quadraticCurveTo(s * 0.12, -s * 0.5, 0, -s)
  g.stroke()
  for (let i = 0; i < q; i++) {
    const f = 0.18 + (i / q) * 0.84
    const px = 2 * (1 - f) * f * s * 0.12
    const l = i % 2 ? 1 : -1
    const L = s * (0.3 - f * 0.13)
    g.save()
    g.translate(px, -s * f)
    g.rotate(l * (0.95 - f * 0.3))
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(L * 0.3, -L * 0.5, 0, -L)
    g.quadraticCurveTo(-L * 0.3, -L * 0.5, 0, 0)
    g.fillStyle = degrade(g, 0, 0, 0, -L, [alfa(cor, forca + 0.3), alfa(cor, forca * 0.7)])
    g.fill()
    g.strokeStyle = alfa(cor, 0.35)
    g.lineWidth = 1.2
    g.stroke()
    g.restore()
  }
  g.restore()
}
export const aquarela = estilo({
  folga: [44, 58], vem: 'espalha', fora: 90,
  corpo(g, X, w, h, q) {
    const { destaque, destaque2, extra } = X.k.cores
    if (!ePlaca(q)) {
      const p = ondulada(w, h, q.n, Math.min(4, h * 0.05), Math.max(26, h * 0.7))
      g.fillStyle = q.cor
      g.fill(p)
      g.save()
      g.clip(p)
      mancha(g, w * 0.25, h * 0.3, h * 0.9, BR, 0.28)
      mancha(g, w * 0.85, h * 0.8, h * 0.8, PT, 0.12)
      g.restore()
      porDentro(g, p, alfa(mistura(q.cor, PT, 0.4), 0.55), 5)
      return
    }
    const p = ondulada(w, h, q.n, Math.min(11, h * 0.06), 110)
    soSombra(g, (z) => z.fill(p), 'rgba(50,40,80,.34)', 24, 0, 10)
    g.fillStyle = q.cor
    g.fill(p)
    g.save()
    g.clip(p)
    aguada(g, w, h, q.n, destaque, destaque2, grande(q) ? 0.8 : 0.7)
    mancha(g, w * 0.02, h * 0.04, h * 0.66, destaque, 0.5)
    mancha(g, w * 0.99, h * 0.97, h * 0.72, destaque2, 0.52)
    mancha(g, w * 0.94, 0, h * 0.4, extra, 0.5)
    // o meio fica claro, para ler
    g.save()
    g.translate(w / 2, h / 2)
    g.scale(1, h / w)
    mancha(g, 0, 0, w * 0.62, q.cor, 1)
    mancha(g, 0, 0, w * 0.5, q.cor, 0.7)
    g.restore()
    texturizar(g, 'papel', -20, -20, w + 40, h + 40, 1.3)
    g.restore()
    porDentro(g, p, alfa(mistura(destaque, destaque2, 0.5), 0.5), 7)
    if (!grande(q)) return
    respingos(g, 8, 6, 74, 12, q.n, alfa(destaque, 0.5))
    respingos(g, w - 4, h - 4, 80, 12, q.n + 4, alfa(destaque2, 0.5))
    raminho(g, w - 6, h * 0.42, Math.min(150, h * 0.62), 0.42, mistura(extra, '#1c4a34', 0.28), 7)
  },
  fundo: tela('circulo', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    for (const [x, y, r, a, b, n] of [[-0.12, -0.14, 0.62, destaque, extra, 2], [0.7, 0.62, 0.62, destaque2, destaque, 5], [0.68, -0.12, 0.42, extra, destaque2, 9], [-0.1, 0.74, 0.44, destaque2, extra, 13]] as const) {
      g.save()
      g.translate(W * x, H * y)
      aguada(g, W * r, H * r * 0.8, n, a, b, 1.5)
      g.restore()
    }
    const verde = mistura(extra, '#1c4a34', 0.25)
    for (const [x, y, s, a] of [[0.07, 0.3, 0.42, 0.5], [0.02, 0.34, 0.36, 1.15], [0.95, 0.72, 0.42, 3.6], [0.99, 0.66, 0.36, 4.25], [0.93, 0.99, 0.3, -0.5]] as const) raminho(g, W * x, H * y, m * s, a, verde, 9)
    respingos(g, W * 0.2, H * 0.14, m * 0.2, 26, 3, alfa(destaque, 0.45))
    respingos(g, W * 0.8, H * 0.86, m * 0.2, 26, 7, alfa(destaque2, 0.5))
    texturizar(g, 'papel', 0, 0, W, H, 1.4)
  }),
})

// ---------- spray ----------
/** A névoa em volta do que foi pintado com spray. */
export function nevoa(g: C, w: number, h: number, cor: string, n: number, longe = 26) {
  g.fillStyle = cor
  const q = Math.min(420, Math.round((w + h) * 0.42))
  for (let i = 0; i < q; i++) {
    const f = acaso(n + i * 3.1) * 2 * (w + h)
    const [x, y] = f < w ? [f, 0] : f < w + h ? [w, f - w] : f < w * 2 + h ? [f - w - h, h] : [0, f - w * 2 - h]
    const d = (acaso(n + i * 5.3) + acaso(n + i * 7.9) - 1) * longe * 1.5
    const s = 0.5 + acaso(n + i * 9.7) ** 3 * 2.4
    g.globalAlpha = 0.35 + acaso(n + i) * 0.55
    g.beginPath()
    g.arc(x + (f < w || (f >= w + h && f < w * 2 + h) ? treme(i) * 6 : d), y + (f < w || (f >= w + h && f < w * 2 + h) ? d : treme(i) * 6), s, 0, 7)
    g.fill()
  }
  g.globalAlpha = 1
}
/** Tinta que escorreu. */
export function escorre(g: C, x: number, y: number, L: number, lw: number, cor: string) {
  if (L <= 0) return
  g.fillStyle = cor
  g.beginPath()
  g.moveTo(x - lw * 1.3, y - 1)
  g.quadraticCurveTo(x - lw / 2, y, x - lw / 2, y + Math.min(L * 0.4, lw * 2))
  g.lineTo(x - lw / 2, y + L)
  g.arc(x, y + L, lw * 0.62, Math.PI, 0, true)
  g.lineTo(x + lw / 2, y + Math.min(L * 0.4, lw * 2))
  g.quadraticCurveTo(x + lw / 2, y, x + lw * 1.3, y - 1)
  g.closePath()
  g.fill()
}
function coroa(g: C, x: number, y: number, s: number, cor: string, lw: number) {
  g.save()
  g.strokeStyle = cor
  g.lineWidth = lw
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(x - s, y + s * 0.5)
  ;[[-1.08, -0.45], [-0.5, 0.06], [-0.02, -0.72], [0.52, 0.04], [1.1, -0.5], [0.96, 0.52], [-1.02, 0.48]].forEach(([a, b]) => g.lineTo(x + a * s, y + b * s))
  g.stroke()
  g.restore()
}
export const grafite = estilo({
  folga: [40, 54], vem: 'passa', fora: 110,
  corpo(g, X, w, h, q) {
    const p = ondulada(w, h, q.n, Math.min(5, h * 0.04), 150)
    if (!ePlaca(q)) {
      const r = redondo(w, h, q.r)
      soSombra(g, (z) => z.fill(r), alfa(q.cor, 0.75), 9)
      g.fillStyle = q.cor
      g.fill(r)
      if (h > 34 && w > h) for (const f of [0.22, 0.74]) escorre(g, w * f, h - 2, h * (0.2 + acaso(q.n + f) * 0.4), Math.min(6, h * 0.1), q.cor)
      return
    }
    soSombra(g, (z) => z.fill(p), alfa(q.cor, 0.95), 20)
    nevoa(g, w, h, q.cor, q.n, grande(q) ? 30 : 18)
    g.fillStyle = q.cor
    g.fill(p)
    const dq = grande(q) ? 5 : 3
    for (let i = 0; i < dq; i++) escorre(g, w * (0.1 + (0.8 * (i + acaso(q.n + i) * 0.8)) / dq), h - 3, (grande(q) ? 26 : 12) + acaso(q.n + i * 3) * (grande(q) ? 52 : 22), 5 + acaso(q.n + i * 5) * 4, q.cor)
    g.save()
    g.clip(p)
    texturizar(g, 'grao', 0, 0, w, h, 0.5)
    g.restore()
    // o traço aceso
    const neon = q.luz
    g.save()
    g.lineCap = 'round'
    sombra(g, neon, 12)
    g.strokeStyle = neon
    g.lineWidth = grande(q) ? 5.5 : 4
    const f = grande(q) ? 13 : 7
    g.setLineDash([(w + h) * 0.86, (w + h) * 0.07, (w + h) * 0.5, (w + h) * 0.12])
    g.lineDashOffset = -acaso(q.n) * 300
    g.translate(f, f)
    g.stroke(ondulada(w - f * 2, h - f * 2, q.n + 3, 4, 120))
    g.restore()
    if (!grande(q)) return
    g.save()
    g.translate(w - 34, 2)
    g.rotate(0.2)
    sombra(g, alfa(X.k.cores.destaque2, 0.9), 9)
    coroa(g, 0, 0, 27, X.k.cores.destaque2, 6)
    g.restore()
  },
  fundo: tela('faixas', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    g.fillStyle = mistura(fundo, PT, 0.25)
    g.fillRect(0, 0, W, H)
    // os tijolos
    const [bw, bh] = [118, 46]
    for (let j = 0; j * bh < H; j++)
      for (let i = -1; i * bw < W; i++) {
        const k = acaso(i * 7.1 + j * 13.3)
        caixa(g, i * bw + (j % 2) * (bw / 2) + 2.5, j * bh + 2.5, bw - 5, bh - 5, 3, mistura(fundo, BR, 0.035 + k * 0.055))
      }
    texturizar(g, 'grao', 0, 0, W, H, 0.9)
    for (const [x, y, r, cor, n] of [[0.1, 0.12, 0.5, destaque2, 1], [0.92, 0.88, 0.54, extra, 2], [0.9, 0.08, 0.36, destaque, 3], [0.08, 0.9, 0.34, destaque, 4]] as const) {
      mancha(g, W * x, H * y, m * r, cor, 0.85)
      respingos(g, W * x, H * y, m * r * 0.95, 60, n, alfa(cor, 0.8))
      for (let i = 0; i < 4; i++) escorre(g, W * x + treme(n + i) * m * r * 0.4, H * y + m * r * 0.12, m * (0.06 + acaso(n + i * 3) * 0.16), 7, alfa(cor, 0.8))
    }
    mancha(g, W / 2, H / 2, m * 0.8, mistura(fundo, PT, 0.35), 0.8)
    g.save()
    sombra(g, destaque, 16)
    coroa(g, W * (H > W ? 0.5 : 0.5), H * (H > W ? 0.17 : 0.15), m * 0.075, destaque, 11)
    g.restore()
  }),
})

// ---------- quadrinhos ----------
export const gibi = estilo({
  folga: [36, 46], vem: 'pula', torto: 0.02,
  corpo(g, X, w, h, q) {
    const { destaque2, extra, fundo } = X.k.cores
    const lw = ePlaca(q) ? (grande(q) ? 7 : 5.5) : Math.min(4.5, Math.max(2, h * 0.08))
    const d = ePlaca(q) ? (grande(q) ? 11 : 8) : Math.min(5, h * 0.09)
    if (q.tipo === 'marca' && Math.abs(w - h) < h * 0.5 && h > 50) {
      const p = explosao(w * 1.3, h * 1.3, q.n, 11, 0.76)
      g.translate(-w * 0.15, -h * 0.15)
      g.save()
      g.translate(d, d)
      g.fillStyle = PT
      g.fill(p)
      g.restore()
      g.fillStyle = q.cor
      g.fill(p)
      g.strokeStyle = PT
      g.lineWidth = lw
      g.lineJoin = 'round'
      g.stroke(p)
      return
    }
    const p = redondo(w, h, ePlaca(q) ? 8 : q.r)
    g.save()
    g.translate(d, d)
    g.fillStyle = PT
    g.fill(p)
    g.restore()
    g.fillStyle = q.cor
    g.fill(p)
    if (ePlaca(q)) {
      const cor = q.cor === fundo ? (q.n > 0.5 ? destaque2 : extra) : mistura(q.cor, PT, 0.22)
      g.save()
      g.clip(p)
      reticula(g, 0, 0, w, h, grande(q) ? 15 : 11, cor, (fx, fy) => Math.max(0, fx * 0.75 + fy * 0.95 - 0.86) * 1.05, 0.78)
      if (grande(q)) reticula(g, 0, 0, w, h, 15, q.cor === fundo ? destaque2 : cor, (fx, fy) => Math.max(0, 0.36 - fx * 0.62 - fy * 0.9) * 1.7, 0.78)
      g.restore()
    }
    g.strokeStyle = PT
    g.lineWidth = lw
    g.lineJoin = 'round'
    g.stroke(p)
  },
  fundo: tela('circulo', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const R = Math.hypot(W, H)
    g.fillStyle = destaque2
    g.fillRect(0, 0, W, H)
    g.fillStyle = extra
    const q = 18
    for (let i = 0; i < q; i++) {
      const a = (i / q) * Math.PI * 2 + 0.08
      g.beginPath()
      g.moveTo(W / 2, H / 2)
      g.lineTo(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R)
      g.lineTo(W / 2 + Math.cos(a + Math.PI / q) * R, H / 2 + Math.sin(a + Math.PI / q) * R)
      g.fill()
    }
    reticula(g, 0, 0, W, H, 26, destaque, (fx, fy) => Math.max(0, Math.hypot(fx - 0.5, fy - 0.5) * 1.9 - 0.72), 0.78)
    const v = H > W
    const [w, h] = [W * (v ? 0.94 : 0.8), H * (v ? 0.5 : 0.82)]
    for (const [k, cor, lw, n, dx] of [[1.1, destaque, 14, 3, 0], [1, PT, 0, 7, 20], [1, fundo, 14, 7, 0]] as const) {
      const p = explosao(w * k, h * k, n, v ? 22 : 26, 0.8)
      g.save()
      g.translate((W - w * k) / 2 + dx, (H - h * k) / 2 + dx)
      g.fillStyle = cor
      g.fill(p)
      if (lw) {
        g.strokeStyle = PT
        g.lineWidth = lw
        g.lineJoin = 'round'
        g.stroke(p)
      }
      g.restore()
    }
  }),
})

// ---------- mangá ----------
/** Linhas de ação que saem de um ponto; `perto` é onde elas param (0 a 1 da distância). */
export function acaoDe(g: C, x: number, y: number, R: number, q: number, n: number, cor: string, perto: (a: number) => number, grosso = 1) {
  g.fillStyle = cor
  g.beginPath()
  for (let i = 0; i < q; i++) {
    const a = ((i + treme(n + i * 1.7) * 0.42) / q) * Math.PI * 2
    const l = (0.0035 + acaso(n + i * 3.1) ** 2 * 0.014) * grosso
    const r = R * Math.min(0.97, perto(a) + acaso(n + i * 5.3) * 0.16)
    g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    g.lineTo(x + Math.cos(a - l) * R, y + Math.sin(a - l) * R)
    g.lineTo(x + Math.cos(a + l) * R, y + Math.sin(a + l) * R)
  }
  g.fill()
}
export const manga = estilo({
  folga: [38, 52], vem: 'corre', torto: 0.01,
  corpo(g, X, w, h, q) {
    const { destaque } = X.k.cores
    const cor = brilho(q.cor) > 0.35 ? PT : BR
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      const p = q.r >= h / 2 - 1 ? redondo(w, h, q.r) : new Path2D(`M${h * 0.12} 0L${w} 0L${w - h * 0.12} ${h}L0 ${h}Z`)
      g.fill(p)
      g.strokeStyle = cor
      g.lineWidth = Math.min(4, h * 0.07)
      g.lineJoin = 'miter'
      g.stroke(p)
      return
    }
    // o quadro torto, com a borda grossa
    const d = grande(q) ? 13 : 8
    const p = new Path2D(`M${treme(q.n) * d * 0.4} ${d * 0.5}L${w} ${-d * 0.4}L${w - d} ${h}L${-d * 0.3} ${h - d * 0.2}Z`)
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.45)', 20, 0, 9)
    g.fillStyle = q.cor
    g.fill(p)
    g.save()
    g.clip(p)
    acaoDe(g, w * 0.3, h * 0.55, Math.hypot(w, h), grande(q) ? 210 : 150, q.n, alfa(cor, 0.9), (a) => {
      // só do lado direito e nas beiras: o texto fica livre
      const k = 1 / Math.max(Math.abs(Math.cos(a)) / (w * (Math.cos(a) > 0 ? 0.7 : 0.31)), Math.abs(Math.sin(a)) / (h * (Math.sin(a) > 0 ? 0.46 : 0.56)))
      return (k / Math.hypot(w, h)) * (Math.cos(a) > 0.2 ? 0.86 : 0.97)
    }, grande(q) ? 0.8 : 0.6)
    if (grande(q)) {
      reticula(g, w * 0.5, h * 0.5, w * 0.5, h * 0.5, 8, alfa(cor, 0.7), (fx, fy) => Math.max(0, fx * 0.6 + fy * 0.7 - 0.82) * 1.6, 0.78)
      g.fillStyle = destaque
      g.beginPath()
      g.moveTo(-20, -10)
      g.lineTo(74, -10)
      g.lineTo(-20, 66)
      g.fill()
    }
    g.restore()
    g.strokeStyle = cor
    g.lineWidth = grande(q) ? 8 : 6
    g.lineJoin = 'miter'
    g.stroke(p)
  },
  fundo: tela('lados', (g, X, W, H) => {
    const { fundo, tinta, destaque } = X.k.cores
    const R = Math.hypot(W, H) * 0.56
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    reticula(g, 0, 0, W, H, 13, alfa(tinta, 0.5), (fx, fy) => Math.max(0, Math.hypot(fx - 0.5, fy - 0.5) - 0.42) * 0.9, 0.78)
    acaoDe(g, W / 2, H / 2, R, 460, 5, tinta, (a) => {
      const k = 1 / Math.hypot(Math.cos(a) / (W * (H > W ? 0.47 : 0.4)), Math.sin(a) / (H * (H > W ? 0.3 : 0.38)))
      return k / R
    }, 0.95)
    g.fillStyle = destaque
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(W * 0.26, 0)
    g.lineTo(0, H * 0.16)
    g.moveTo(W, H)
    g.lineTo(W * 0.74, H)
    g.lineTo(W, H * 0.84)
    g.fill()
    g.strokeStyle = tinta
    g.lineWidth = 26
    g.strokeRect(0, 0, W, H)
  }),
})

// ---------- cupom ----------
function tracejada(g: C, x: number, y: number, w: number, cor: string) {
  g.strokeStyle = cor
  g.lineWidth = 2.4
  g.setLineDash([9, 7])
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(x + w, y)
  g.stroke()
  g.setLineDash([])
}
export const cupom = estilo({
  folga: [28, 38], vem: 'imprime',
  bordas: (X, o) => (oGrande(o) ? [54 * X.e, 0, 78 * X.e, 0] : [6, 0, 6, 0]),
  corpo(g, X, w, h, q) {
    const cor = tintaEm(X, q)
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      g.fill(redondo(w, h, q.r))
      return
    }
    const p = dentes(w, h, grande(q) ? 19 : 14, { v: true })
    folha(g, w, h, p, q.cor, 0.25, 'rgba(10,10,20,.45)', 22, 10)
    g.save()
    g.clip(p)
    // as ondas do papel enrolado
    g.fillStyle = degrade(g, 0, 0, 0, h, [alfa(PT, 0.09), alfa(PT, 0), alfa(PT, 0.035), alfa(BR, 0.1), alfa(PT, 0), alfa(PT, 0.06)])
    g.fillRect(0, 0, w, h)
    if (grande(q)) {
      const e = X.e
      const f = 26
      const num = String(Math.floor(100000 + acaso(q.n) * 899999))
      letreiro(g, X, fixa(X, 'CUPOM Nº', (X.idioma ? fixaNo('Cupom nº', X.idioma) : 'CUPOM Nº') + ' ' + num), w / 2, 30 * e, 19 * e, cor, { al: 'centro' })
      tracejada(g, f, 49 * e, w - f * 2, alfa(cor, 0.75))
      tracejada(g, f, h - 72 * e, w - f * 2, alfa(cor, 0.75))
      const bw = Math.min(w - f * 2, 250 * e)
      codigoBarras(g, (w - bw) / 2, h - 60 * e, bw, 28 * e, q.n, cor)
      letreiro(g, X, fixa(X, 'código', num.split('').join(' ')), w / 2, h - 21 * e, 14 * e, cor, { al: 'centro' })
    }
    g.restore()
  },
  fundo: tela('imprime', (g, X, W, H) => {
    const { fundo, tinta, destaque2, extra } = X.k.cores
    g.fillStyle = destaque2
    g.fillRect(0, 0, W, H)
    listradas(g, 0, 0, W, H, 92, alfa(PT, 0.05), 0.5, 1)
    const v = H > W
    const w = W * (v ? 0.86 : 0.62)
    const x = (W - w) / 2
    g.save()
    g.translate(x, -40)
    const p = dentes(w, H + 10, 30, { v: true })
    folha(g, w, H, p, fundo, 0.3, 'rgba(10,10,20,.45)', 50, 18)
    g.clip(p)
    g.fillStyle = degrade(g, 0, 0, w, 0, [alfa(PT, 0.07), alfa(PT, 0), alfa(PT, 0), alfa(PT, 0.07)])
    g.fillRect(0, 0, w, H)
    const f = w * 0.08
    const px = v ? 34 : 28
    letreiro(g, X, '* * * * * * * * * *', w / 2, 100, px, tinta, { al: 'centro' })
    const linhas = Math.floor((H * (v ? 0.22 : 0.16)) / (px * 1.7))
    const itens = (y0: number) => {
      for (let i = 0; i < linhas; i++) {
        const y = y0 + i * px * 1.7
        colunas(g, f, y, w * (0.3 + acaso(y) * 0.2), px * 0.8, 1, alfa(extra, 0.8), px * 0.9, i + y)
        letreiro(g, X, fixa(X, 'Preço ' + (i + 1), (acaso(y + i) * 90 + 9).toFixed(2).replace('.', ',')), w - f, y + px * 0.16, px * 0.8, extra, { al: 'dir' })
      }
    }
    itens(160)
    tracejada(g, f, H * (v ? 0.32 : 0.27) + 20, w - f * 2, tinta)
    tracejada(g, f, H * (v ? 0.7 : 0.76) + 20, w - f * 2, tinta)
    codigoBarras(g, f * 1.6, H * (v ? 0.78 : 0.83), w - f * 3.2, H * (v ? 0.09 : 0.1), 4, tinta)
    g.restore()
  }),
})

// ---------- ingresso ----------
/** Os raios que saem do centro, bem de leve. */
function raios(g: C, x: number, y: number, R: number, q: number, cor: string) {
  g.fillStyle = cor
  g.beginPath()
  for (let i = 0; i < q; i++) {
    const a = (i / q) * Math.PI * 2
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R)
    g.lineTo(x + Math.cos(a + Math.PI / q) * R, y + Math.sin(a + Math.PI / q) * R)
  }
  g.fill()
}
export const ingresso = estilo({
  folga: [38, 48], vem: 'dobra', torto: 0.014, naPlaca: true,
  bordas: (X, o) => (oGrande(o) ? [0, 78 * X.e, 0, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const cor = tintaEm(X, q)
    if (!ePlaca(q)) {
      const p = h > 34 && w > h ? bilhete(w, h, Math.min(11, h * 0.2)) : redondo(w, h, q.r)
      g.fillStyle = q.cor
      g.fill(p)
      if (h > 44) {
        g.strokeStyle = alfa(brilho(q.cor) > 0.35 ? PT : BR, 0.5)
        g.lineWidth = 1.6
        g.save()
        g.translate(5, 5)
        g.stroke(w > h ? bilhete(w - 10, h - 10, Math.min(9, h * 0.18)) : redondo(w - 10, h - 10, Math.max(0, q.r - 5)))
        g.restore()
      }
      return
    }
    const m = grande(q)
    const r = m ? 24 : Math.min(15, h * 0.17)
    const corte = m ? w - 78 * X.e : 0
    const p = bilhete(w, h, r, corte)
    folha(g, w, h, p, q.cor, 1.1)
    g.save()
    g.clip(p)
    raios(g, m ? corte / 2 : w / 2, h * 0.5, w, 26, alfa(brilho(q.cor) > 0.35 ? BR : PT, 0.13))
    g.restore()
    velho(g, p, 0.4)
    g.strokeStyle = alfa(cor, 0.85)
    const borda = (f: number, lw: number) => {
      g.lineWidth = lw
      g.save()
      g.translate(f, f)
      g.stroke(bilhete((m ? corte : w) - f * 2 - (m ? 5 : 0), h - f * 2, r * 0.9))
      g.restore()
    }
    borda(m ? 11 : 7, m ? 3 : 2)
    if (!m) return
    borda(18, 1.3)
    // o canhoto
    g.lineWidth = 3
    g.setLineDash([2, 9])
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(corte, r)
    g.lineTo(corte, h - r)
    g.stroke()
    g.setLineDash([])
    g.save()
    g.translate(corte + (w - corte) / 2, h / 2)
    g.rotate(-Math.PI / 2)
    letreiro(g, X, fixa(X, 'Nº', 'Nº ' + String(Math.floor(1000 + acaso(q.n) * 8999))), 0, 0, 24 * X.e, cor, { al: 'centro', papel: 'titulo' })
    g.restore()
    g.fillStyle = cor
    for (const y of [r + 22, h - r - 22]) {
      pontas(g, corte + (w - corte) / 2, y, 9)
      g.fill()
    }
  },
  fundo: tela('circulo', (g, X, W, H) => {
    const { fundo, destaque } = X.k.cores
    const R = Math.hypot(W, H)
    g.fillStyle = destaque
    g.fillRect(0, 0, W, H)
    raios(g, W / 2, H / 2, R, 18, mistura(destaque, PT, 0.22))
    mancha(g, W / 2, H / 2, R * 0.6, fundo, 0.32)
    // a moldura de lâmpadas
    const f = Math.min(W, H) * 0.055
    g.strokeStyle = mistura(destaque, PT, 0.55)
    g.lineWidth = f * 0.9
    g.strokeRect(f, f, W - f * 2, H - f * 2)
    g.strokeStyle = fundo
    g.lineWidth = 3
    g.strokeRect(f * 0.5, f * 0.5, W - f, H - f)
    g.strokeRect(f * 1.5, f * 1.5, W - f * 3, H - f * 3)
    const luz = mistura(fundo, BR, 0.65)
    const passo = f * 1.35
    const [nx, ny] = [Math.round((W - f * 2) / passo), Math.round((H - f * 2) / passo)]
    g.save()
    sombra(g, fundo, 18)
    for (let i = 0; i <= nx; i++) for (const y of [f, H - f]) disco(g, f + ((W - f * 2) * i) / nx, y, f * 0.2, luz)
    for (let i = 1; i < ny; i++) for (const x of [f, W - f]) disco(g, x, f + ((H - f * 2) * i) / ny, f * 0.2, luz)
    g.restore()
  }),
})

// ---------- bordado ----------
/** A beira de um bordado: fios atravessados em toda a volta. */
export function beira(g: C, p: Path2D, cor: string, lw: number) {
  g.save()
  g.lineJoin = 'round'
  g.strokeStyle = mistura(cor, PT, 0.42)
  g.lineWidth = lw
  g.stroke(p)
  g.strokeStyle = cor
  g.lineWidth = lw * 0.96
  g.setLineDash([3.6, 1.5])
  g.stroke(p)
  g.strokeStyle = alfa(BR, 0.24)
  g.lineWidth = lw * 0.34
  g.stroke(p)
  g.restore()
}
function brim(g: C, w: number, h: number, cor: string) {
  g.fillStyle = cor
  g.fillRect(-40, -40, w + 80, h + 80)
  trama(g, 'tecido', -40, -40, w + 80, h + 80, BR, 0.17)
  texturizar(g, 'grao', -40, -40, w + 80, h + 80, 0.8)
}
export const bordado = estilo({
  folga: [44, 54], vem: 'pousa', torto: 0.012,
  corpo(g, X, w, h, q) {
    const { destaque, tinta } = X.k.cores
    const p = redondo(w, h, ePlaca(q) ? Math.min(34, h * 0.26) : q.r)
    soSombra(g, (z) => z.fill(p), 'rgba(6,12,30,.5)', ePlaca(q) ? 20 : 6, 0, ePlaca(q) ? 10 : 3)
    g.save()
    g.clip(p)
    if (ePlaca(q)) {
      brim(g, w, h, q.cor)
      mancha(g, w * 0.3, h * 0.2, w * 0.5, BR, 0.12)
    } else {
      g.fillStyle = q.cor
      g.fillRect(0, 0, w, h)
      texturizar(g, 'grao', 0, 0, w, h, 0.9)
    }
    g.restore()
    const linha = q.cor === destaque ? tinta : destaque
    if (ePlaca(q)) {
      beira(g, p, linha, grande(q) ? 15 : 10)
      const f = grande(q) ? 21 : 14
      if (h > 90) costura(g, redondo(w - f * 2, h - f * 2, Math.max(6, Math.min(34, h * 0.26) - f), f, f), alfa(tinta, 0.8), 3, 15)
    } else if (h > 34) costura(g, redondo(w - 10, h - 10, Math.max(0, q.r - 5), 5, 5), alfa(brilho(q.cor) > 0.4 ? mistura(q.cor, PT, 0.55) : BR, 0.85), 2.2, 9)
  },
  fundo: tela('sobe', (g, X, W, H) => {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const m = Math.min(W, H)
    brim(g, W, H, fundo)
    mancha(g, W * 0.5, H * 0.45, m * 0.8, BR, 0.16)
    // as costuras duplas do bolso
    for (const f of [34, 52]) {
      const p = new Path2D()
      const d = m * 0.12
      p.moveTo(f, f)
      p.lineTo(W - f, f)
      p.lineTo(W - f, H - f - d)
      p.lineTo(W / 2, H - f)
      p.lineTo(f, H - f - d)
      p.closePath()
      costura(g, p, destaque, 5, 24)
    }
    const remendo = (x: number, y: number, r: number, cor: string, tipo: number, giro: number) => {
      g.save()
      g.translate(W * x, H * y)
      g.rotate(giro)
      const p = new Path2D()
      if (tipo === 0) for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const q = i % 2 ? r * 0.5 : r
        p.lineTo(Math.cos(a) * q, Math.sin(a) * q)
      }
      else if (tipo === 1) {
        p.moveTo(0, r * 0.85)
        p.bezierCurveTo(-r * 1.5, -r * 0.15, -r * 0.7, -r * 1.15, 0, -r * 0.35)
        p.bezierCurveTo(r * 0.7, -r * 1.15, r * 1.5, -r * 0.15, 0, r * 0.85)
      } else for (let i = 0; i < 6; i++) p.arc(Math.cos((i / 6) * Math.PI * 2) * r * 0.6, Math.sin((i / 6) * Math.PI * 2) * r * 0.6, r * 0.42, (i / 6) * Math.PI * 2 - 1.25, (i / 6) * Math.PI * 2 + 1.25)
      p.closePath()
      soSombra(g, (z) => z.fill(p), 'rgba(6,12,30,.55)', 16, 0, 8)
      g.fillStyle = cor
      g.fill(p)
      g.save()
      g.clip(p)
      listradas(g, -r * 1.5, -r * 1.5, r * 3, r * 3, 7, alfa(PT, 0.13), 0.42, 0.5)
      g.restore()
      if (tipo === 2) disco(g, 0, 0, r * 0.3, destaque)
      beira(g, p, mistura(cor, BR, 0.35), r * 0.13)
      g.restore()
    }
    const v = H > W
    remendo(v ? 0.2 : 0.13, v ? 0.15 : 0.24, m * 0.11, destaque2, 1, -0.2)
    remendo(v ? 0.8 : 0.87, v ? 0.17 : 0.25, m * 0.12, extra, 2, 0.1)
    remendo(v ? 0.19 : 0.14, v ? 0.77 : 0.7, m * 0.115, tinta, 2, 0.3)
    remendo(v ? 0.81 : 0.86, v ? 0.76 : 0.69, m * 0.12, destaque, 0, 0.16)
  }),
})
