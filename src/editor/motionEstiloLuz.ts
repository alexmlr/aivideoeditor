// Os estilos de luz e de material: vidro leitoso, cromo, balão, gel, neon, os anos 80, holografia, calor, ouro e strass.
import { alfa, brilho, mistura } from '../core/kits'
import { acaso, chega, cl, degrade, disco, malha, mancha, mola, pr, texturizar, treme, type C } from './motionBase'
import { semSombra, sombra } from './motionEscrita'
import { bilhete, estilo, faisca, listradas, porDentro, porFora, redondo, soSombra, tela, type Corpo } from './motionEstilo'

const BR = '#ffffff'
/** É a placa de um texto (e não um botão, uma bolinha, um marcador…). */
const ePlaca = (q: Corpo) => q.tipo === 'placa' || q.tipo === 'balao'
/** Quanto os efeitos encolhem numa peça baixa. */
const porte = (w: number, h: number, cheio = 170) => Math.min(1, Math.min(w, h) / cheio)

// ---------- vidro leitoso ----------
export const opala = estilo({
  folga: [32, 42], vem: 'sobe',
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque, destaque2, extra } = X.k.cores
    const placa = ePlaca(q)
    porFora(g, p, alfa(mistura(destaque, '#20124a', 0.5), placa ? 0.42 : 0.34), placa ? 44 : 14, 0, placa ? 18 : 5)
    g.save()
    g.clip(p)
    g.globalAlpha = placa ? X.k.opaco : 1
    g.fillStyle = degrade(g, 0, 0, w * 0.25, h, [mistura(q.cor, BR, placa ? 0.5 : 0.42), q.cor, mistura(q.cor, placa ? destaque2 : '#1a0a3a', placa ? 0.1 : 0.12)])
    g.fillRect(0, 0, w, h)
    g.globalAlpha = 1
    if (placa) {
      const R = Math.max(w, h) * 0.5
      mancha(g, w * 0.02, h * 1.1, R * 0.8, destaque2, 0.36)
      mancha(g, w * 1.0, h * -0.1, R * 0.85, extra, 0.5)
      mancha(g, w * 0.72, h * 1.25, R * 0.7, destaque, 0.24)
    }
    // o reflexo de cima
    g.fillStyle = degrade(g, 0, 0, 0, h * 0.5, [alfa(BR, placa ? 0.55 : 0.5), alfa(BR, 0)])
    g.beginPath()
    g.ellipse(w / 2, -h * 0.12, w * 0.62, h * 0.5, 0, 0, 7)
    g.fill()
    g.restore()
    porDentro(g, p, alfa(BR, 0.95), placa ? 22 : 8)
    g.strokeStyle = degrade(g, 0, 0, w, h, [BR, alfa(BR, 0.35), alfa(BR, 0.95)])
    g.lineWidth = placa ? 3 : 2
    g.stroke(redondo(w - 2, h - 2, Math.max(1, q.r - 1), 1, 1))
  },
  fundo: tela('acende', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const m = Math.max(W, H)
    g.fillStyle = degrade(g, 0, 0, W, H, [mistura(fundo, BR, 0.4), fundo])
    g.fillRect(0, 0, W, H)
    mancha(g, W * 0.05, H * 0.95, m * 0.5, destaque2, 0.6)
    mancha(g, W * 0.95, H * 0.08, m * 0.5, extra, 0.75)
    mancha(g, W * 0.88, H * 1.02, m * 0.4, destaque, 0.4)
    texturizar(g, 'grao', 0, 0, W, H, 0.5)
    // esferas de vidro nos cantos
    const n = Math.min(W, H)
    for (const [fx, fy, r, cor] of [[0.1, 0.18, 0.13, extra], [0.92, 0.84, 0.17, destaque2], [0.86, 0.14, 0.07, destaque], [0.14, 0.88, 0.08, destaque]] as const) {
      const R = n * r
      g.save()
      g.translate(W * fx - R, H * fy - R)
      const p = redondo(R * 2, R * 2, R)
      porFora(g, p, alfa(mistura(cor, '#20124a', 0.5), 0.4), 40, 0, 20)
      g.fillStyle = degrade(g, 0, 0, R * 1.4, R * 2, [alfa(BR, 0.95), alfa(cor, 0.55), alfa(BR, 0.6)])
      g.fill(p)
      porDentro(g, p, BR, 26)
      porDentro(g, p, alfa(cor, 0.7), 34, -14, -20)
      g.restore()
    }
  }),
  naPlaca: true,
})

// ---------- metal ----------
/** As faixas de um metal polido: o céu claro, o horizonte escuro e o chão que devolve a luz. */
export function metal(g: C, x0: number, y0: number, x1: number, y1: number, cor: string, forte = true) {
  const z = g.createLinearGradient(x0, y0, x1, y1)
  const cs: [number, string][] = forte
    ? [[0, BR], [0.16, mistura(cor, BR, 0.6)], [0.4, mistura(cor, BR, 0.12)], [0.5, mistura(cor, '#080a14', 0.78)], [0.57, mistura(cor, '#080a14', 0.42)], [0.8, mistura(cor, BR, 0.72)], [1, mistura(cor, '#080a14', 0.12)]]
    : [[0, mistura(cor, BR, 0.9)], [0.45, mistura(cor, BR, 0.18)], [0.5, cor], [0.86, mistura(cor, BR, 0.5)], [1, mistura(cor, '#080a14', 0.18)]]
  for (const [p, k] of cs) z.addColorStop(p, k)
  return z
}
export const cromo = estilo({
  folga: [34, 46], vem: 'gira', dura: 1.15,
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque } = X.k.cores
    if (!ePlaca(q)) {
      soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.5)', 10, 0, 4)
      g.fillStyle = metal(g, 0, 0, 0, h, q.cor, false)
      g.fill(p)
      g.strokeStyle = metal(g, 0, h, w, 0, mistura(q.cor, '#8d95a8', 0.5))
      g.lineWidth = 2.6
      g.stroke(p)
      return
    }
    const b = q.porte === 'grande' ? 11 : q.porte === 'medio' ? 8 : 6
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.6)', 36, 0, 16)
    g.fillStyle = metal(g, 0, 0, w * 0.16, h, mistura(destaque, '#a9b1c4', 0.55))
    g.fill(p)
    // o brilho que corre pela moldura
    g.fillStyle = degrade(g, 0, 0, w, 0, [alfa(BR, 0), alfa(BR, 0.75), alfa(BR, 0), alfa('#080a14', 0.4), alfa(BR, 0), alfa(BR, 0.6), alfa(BR, 0)])
    g.fill(p)
    const d = redondo(w - b * 2, h - b * 2, Math.max(2, q.r - b), b, b)
    g.fillStyle = degrade(g, 0, b, 0, h - b, [mistura(q.cor, BR, 0.13), q.cor, mistura(q.cor, '#000000', 0.35)])
    g.fill(d)
    porDentro(g, d, 'rgba(0,0,0,.85)', 16, 0, 6)
    porDentro(g, d, alfa(destaque, 0.3), 24, 0, -8)
    g.strokeStyle = 'rgba(4,6,14,.85)'
    g.lineWidth = 2
    g.stroke(d)
    g.strokeStyle = alfa(BR, 0.85)
    g.lineWidth = 1.5
    g.stroke(p)
  },
  // duas estrelas de luz nos cantos
  cobre(c, X, w, h, q, t) {
    if (q.porte === 'fino') return
    const R = (q.porte === 'grande' ? 34 : 22) * X.e
    for (const [x, y, d, m] of [[w - q.r * 0.4, q.r * 0.35, 0.6, 1], ...(q.porte === 'grande' ? [[q.r * 0.5, h - q.r * 0.3, 0.78, 0.66]] : [])]) {
      const u = mola(pr(t, d, 0.36), 2.6)
      if (u > 0) faisca(c, x, y, R * m * u, BR, (1 - u) * 1.2)
    }
  },
  fundo: tela('circulo', (g, X, W, H) => {
    const { fundo, destaque, extra, destaque2 } = X.k.cores
    g.fillStyle = degrade(g, 0, 0, W, H, [mistura(fundo, destaque, 0.3), fundo, mistura(fundo, '#000000', 0.4)])
    g.fillRect(0, 0, W, H)
    const n = Math.min(W, H)
    mancha(g, W * 0.86, H * 0.14, n * 0.7, extra, 0.24)
    mancha(g, W * 0.1, H * 0.9, n * 0.7, destaque2, 0.22)
    // anéis de metal que saem do quadro
    for (const [x, y, R, l] of [[W * 0.03, H * 0.96, n * 0.44, 0.09], [W * 0.99, H * 0.03, n * 0.38, 0.08], [W * 0.97, H * 0.98, n * 0.13, 0.05]]) {
      g.save()
      g.translate(x, y)
      g.rotate(-0.5)
      g.lineWidth = n * l
      sombra(g, 'rgba(0,0,0,.6)', 40, 0, 16)
      g.strokeStyle = metal(g, 0, -R * 1.1, R * 0.5, R * 1.1, mistura(destaque, '#a9b1c4', 0.5))
      g.beginPath()
      g.ellipse(0, 0, R, R * 0.92, 0, 0, 7)
      g.stroke()
      semSombra(g)
      g.lineWidth = 3
      g.strokeStyle = alfa(BR, 0.7)
      g.beginPath()
      g.ellipse(0, 0, R + n * l * 0.3, R * 0.92 + n * l * 0.3, 0, 0, 7)
      g.stroke()
      g.restore()
    }
    for (let i = 0; i < 7; i++) faisca(g, W * acaso(i * 3.7 + 1), H * (i % 2 ? 0.06 + acaso(i) * 0.16 : 0.8 + acaso(i) * 0.16), n * (0.015 + acaso(i * 9) * 0.035), BR)
  }),
})

// ---------- balão ----------
/** Um corpo inflado: a sombra dele mesmo embaixo, a luz em cima e o reflexo no canto. */
export function inflado(g: C, p: Path2D, w: number, h: number, r: number, cor: string, som: string) {
  const b = Math.min(44, Math.min(w, h) * 0.3)
  soSombra(g, (z) => z.fill(p), alfa(mistura(som, '#1a0014', 0.5), 0.45), b * 1.1, 0, b * 0.55)
  g.fillStyle = cor
  g.fill(p)
  porDentro(g, p, alfa(som, 0.95), b * 1.05, -b * 0.26, -b * 0.44)
  porDentro(g, p, alfa(BR, 0.85), b * 0.75, b * 0.2, b * 0.3)
  porDentro(g, p, alfa(BR, 0.55), b * 0.16, -b * 0.03, -b * 0.07)
  const R = Math.min(r, w / 2, h / 2)
  const i = Math.min(b * 0.5, R * 0.55)
  g.save()
  g.lineCap = 'round'
  g.strokeStyle = alfa(BR, 0.92)
  g.lineWidth = Math.max(2.5, b * 0.2)
  g.beginPath()
  g.arc(R, R, R - i, Math.PI * 1.08, Math.PI * 1.4)
  if (w > R * 2.6) {
    g.moveTo(R + b * 0.35, i)
    g.lineTo(R + b * 0.35 + Math.min(w * 0.1, 70), i)
  }
  g.stroke()
  g.restore()
}
export const balao = estilo({
  folga: [34, 48], vem: 'cresce', fora: 90,
  corpo(g, X, w, h, q) {
    const r = Math.max(q.r, Math.min(w, h) * 0.24)
    const p = redondo(w, h, r)
    inflado(g, p, w, h, r, q.cor, ePlaca(q) ? mistura(q.cor, X.k.cores.destaque, 0.62) : mistura(q.cor, '#2a0a3a', 0.36))
  },
  fundo: tela('sobe', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    g.fillStyle = degrade(g, 0, 0, W * 0.2, H, [mistura(fundo, BR, 0.5), fundo, mistura(fundo, destaque, 0.28)])
    g.fillRect(0, 0, W, H)
    const n = Math.min(W, H)
    const bola = (x: number, y: number, w: number, h: number, giro: number, cor: string, R = Math.min(w, h) / 2) => {
      g.save()
      g.translate(x, y)
      g.rotate(giro)
      g.translate(-w / 2, -h / 2)
      inflado(g, redondo(w, h, R), w, h, R, cor, mistura(cor, '#2a0a3a', 0.36))
      g.restore()
    }
    bola(W * 0.08, H * 0.12, n * 0.34, n * 0.34, 0, destaque)
    bola(W * 0.93, H * 0.2, n * 0.17, n * 0.42, 0.5, extra)
    bola(W * 0.95, H * 0.9, n * 0.4, n * 0.4, 0, destaque2)
    bola(W * 0.1, H * 0.88, n * 0.42, n * 0.16, -0.4, extra)
    bola(W * 0.24, H * 0.95, n * 0.12, n * 0.12, 0, destaque)
    bola(W * 0.78, H * 0.07, n * 0.1, n * 0.1, 0, destaque2)
  }),
})

// ---------- gel ----------
/** Uma bolha de sabão. */
function bolha(c: C, x: number, y: number, r: number, cor = BR) {
  const g = c.createRadialGradient(x, y, r * 0.55, x, y, r)
  g.addColorStop(0, alfa(cor, 0.02))
  g.addColorStop(0.8, alfa(cor, 0.22))
  g.addColorStop(1, alfa(cor, 0.85))
  disco(c, x, y, r, g)
  c.save()
  c.translate(x - r * 0.38, y - r * 0.45)
  c.rotate(-0.7)
  c.scale(1, 0.55)
  disco(c, 0, 0, r * 0.26, alfa(BR, 0.95))
  c.restore()
  disco(c, x + r * 0.42, y + r * 0.48, r * 0.09, alfa(BR, 0.8))
}
/** O vidro molhado dos ícones antigos: a metade de cima clara e uma luz que vem do fundo. */
function gel(g: C, p: Path2D, w: number, h: number, cor: string, fundo: string, a = 1) {
  g.save()
  g.clip(p)
  g.globalAlpha = a
  g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(cor, BR, 0.4), cor, mistura(cor, fundo, 0.35)])
  g.fillRect(0, 0, w, h)
  g.globalAlpha = 1
  const m = g.createRadialGradient(w / 2, 0, 0, w / 2, 0, w / 2)
  m.addColorStop(0, alfa(BR, 0.85))
  m.addColorStop(1, alfa(BR, 0))
  g.save()
  g.translate(0, h * 1.05)
  g.scale(1, Math.min(1.2, (h / w) * 1.2))
  g.fillStyle = m
  g.fillRect(0, -w, w, w * 2)
  g.restore()
  g.fillStyle = degrade(g, 0, 0, 0, h * 0.52, [alfa(BR, 0.92), alfa(BR, 0.22)])
  g.beginPath()
  g.moveTo(0, 0)
  g.lineTo(w, 0)
  g.lineTo(w, h * 0.36)
  g.quadraticCurveTo(w / 2, h * 0.58, 0, h * 0.36)
  g.fill()
  g.restore()
}
export const aero = estilo({
  folga: [34, 46], vem: 'pula',
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque, destaque2 } = X.k.cores
    const placa = ePlaca(q)
    porFora(g, p, alfa(mistura(destaque, '#00233a', 0.6), 0.5), placa ? 34 : 10, 0, placa ? 14 : 4)
    gel(g, p, w, h, q.cor, placa ? destaque : mistura(q.cor, '#00233a', 0.7), placa ? X.k.opaco : 1)
    if (placa && q.porte !== 'fino') {
      g.save()
      g.clip(p)
      for (let i = 0; i < 6; i++) bolha(g, w - 14 - acaso(X.n + i) * Math.min(150, w * 0.2), h - 10 - acaso(X.n + i * 3 + 1) * Math.min(80, h * 0.4), 6 + acaso(X.n + i * 7) * 13)
      g.restore()
    }
    porDentro(g, p, alfa(BR, 0.95), placa ? 12 : 5)
    g.lineWidth = placa ? 2.4 : 1.8
    g.strokeStyle = degrade(g, 0, 0, w, h, placa ? [mistura(destaque, BR, 0.35), mistura(destaque2, BR, 0.2), destaque] : [mistura(q.cor, '#00233a', 0.25), mistura(q.cor, '#00233a', 0.45)])
    g.stroke(p)
    if (placa) {
      g.lineWidth = 2
      g.strokeStyle = alfa(BR, 0.9)
      g.stroke(redondo(w - 5, h - 5, q.r - 2.5, 2.5, 2.5))
    }
  },
  fundo: tela(
    'acende',
    (g, X, W, H) => {
      const { destaque, destaque2, extra, fundo } = X.k.cores
      const n = Math.min(W, H)
      g.fillStyle = degrade(g, 0, 0, 0, H * 0.85, [mistura(destaque, BR, 0.12), mistura(destaque, BR, 0.55), mistura(fundo, BR, 0.6)])
      g.fillRect(0, 0, W, H)
      // nuvens
      for (const [fx, fy, r] of [[0.16, 0.2, 0.2], [0.8, 0.3, 0.26], [0.5, 0.1, 0.13]])
        for (let i = 0; i < 6; i++) mancha(g, W * fx + treme(i * 3 + fx) * n * r, H * fy + treme(i * 5 + fy) * n * r * 0.22, n * r * (0.5 + acaso(i + fx) * 0.4), BR, 0.6)
      mancha(g, W * 0.92, H * 0.04, n * 0.6, extra, 0.75)
      disco(g, W * 0.92, H * 0.04, n * 0.07, alfa(BR, 0.95))
      // a colina
      const colina = (y0: number, y1: number, y2: number, cor: string) => {
        g.beginPath()
        g.moveTo(0, H)
        g.lineTo(0, H * y0)
        g.bezierCurveTo(W * 0.3, H * y1, W * 0.6, H * y2, W, H * (y0 + 0.02))
        g.lineTo(W, H)
        g.fillStyle = degrade(g, 0, H * Math.min(y0, y1), 0, H, [mistura(cor, extra, 0.45), cor, mistura(cor, '#003a1a', 0.35)])
        g.fill()
      }
      colina(0.84, 0.72, 0.86, mistura(destaque2, BR, 0.25))
      colina(0.93, 0.98, 0.8, destaque2)
      g.save()
      g.globalAlpha = 0.5
      for (const [d, r] of [[0.32, 0.05], [0.45, 0.09], [0.62, 0.03], [0.78, 0.12]]) disco(g, W * (0.92 - d * 0.75), H * (0.04 + d * 0.85), n * r, degrade(g, 0, 0, W, H, [alfa(extra, 0.4), alfa(BR, 0.35)]))
      g.restore()
    },
    (c, _X, W, H, t) => {
      const n = Math.min(W, H)
      for (let i = 0; i < 16; i++) {
        const v = 0.05 + acaso(i * 3.1) * 0.05
        const y = 1.1 - ((t * v + acaso(i * 7.7)) % 1.25)
        bolha(c, W * acaso(i * 1.9) + Math.sin(t * 0.9 + i) * 16, H * y, n * (0.012 + acaso(i * 5.3) ** 2 * 0.055))
      }
    },
  ),
  vivoCheia: 15,
  naPlaca: true,
})

// ---------- neon ----------
/** Um tubo de luz ao longo de um caminho. */
export function tubo(g: C, p: Path2D, cor: string, lw: number) {
  g.save()
  g.lineCap = g.lineJoin = 'round'
  g.strokeStyle = cor
  sombra(g, alfa(cor, 0.85), lw * 7)
  g.lineWidth = lw * 1.25
  g.stroke(p)
  sombra(g, cor, lw * 2.2)
  g.stroke(p)
  semSombra(g)
  g.strokeStyle = mistura(cor, BR, 0.84)
  g.lineWidth = lw * 0.55
  g.stroke(p)
  g.restore()
}
/** O contorno de uma caixa com uma abertura em cima, como a de um letreiro. */
function aberto(w: number, h: number, r: number, i: number, x: number, vao: number) {
  const p = new Path2D()
  const R = Math.max(1, Math.min(r - i, w / 2 - i, h / 2 - i))
  p.moveTo(x + vao, i)
  p.lineTo(w - i - R, i)
  p.arcTo(w - i, i, w - i, i + R, R)
  p.lineTo(w - i, h - i - R)
  p.arcTo(w - i, h - i, w - i - R, h - i, R)
  p.lineTo(i + R, h - i)
  p.arcTo(i, h - i, i, h - i - R, R)
  p.lineTo(i, i + R)
  p.arcTo(i, i, i + R, i, R)
  p.lineTo(Math.max(i + R, x), i)
  return p
}
export const neon = estilo({
  folga: [38, 48], vem: 'acende', dura: 0.7,
  corpo(g, X, w, h, q) {
    const placa = ePlaca(q)
    const p = redondo(w, h, q.r)
    if (placa) porFora(g, p, 'rgba(0,0,0,.55)', 40, 0, 14)
    g.fillStyle = alfa(X.k.cores.fundo, placa ? X.k.opaco : 0.75)
    g.fill(p)
    porDentro(g, p, alfa(q.luz, placa ? 0.42 : 0.3), placa ? 54 : 14)
    if (!placa || w < 220) return tubo(g, redondo(w - 6, h - 6, Math.max(2, q.r - 3), 3, 3), q.luz, placa ? 5 : 3.4)
    const i = q.porte === 'grande' ? 13 : 9
    tubo(g, aberto(w, h, q.r, i, w * 0.72, 34), q.luz, q.porte === 'grande' ? 6.5 : 5)
    if (q.porte !== 'grande') return
    // o segundo tubo, por dentro, na outra cor
    const outra = q.luz === X.k.cores.destaque2 ? X.k.cores.destaque : X.k.cores.destaque2
    const z = new Path2D()
    const [a, R] = [i + 15, Math.max(6, q.r - i - 15)]
    z.moveTo(a, h * 0.42)
    z.lineTo(a, a + R)
    z.arcTo(a, a, a + R, a, R)
    z.lineTo(Math.min(w * 0.3, a + R + 90), a)
    z.moveTo(w - a, h * 0.58)
    z.lineTo(w - a, h - a - R)
    z.arcTo(w - a, h - a, w - a - R, h - a, R)
    z.lineTo(Math.max(w * 0.7, w - a - R - 90), h - a)
    tubo(g, z, outra, 3)
  },
  fundo: tela('acende', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const n = Math.min(W, H)
    g.fillStyle = mistura(fundo, '#000000', 0.2)
    g.fillRect(0, 0, W, H)
    // a parede de tijolos, clara perto dos letreiros
    const [tw, th] = [118, 44]
    for (let b = 0; b * th < H; b++)
      for (let a = -1; a * tw < W; a++) {
        const [x, y] = [a * tw + (b % 2) * (tw / 2), b * th]
        g.fillStyle = mistura(mistura(fundo, destaque, 0.16), '#000000', acaso(a * 7 + b * 13) * 0.4)
        g.fillRect(x + 2, y + 2, tw - 4, th - 4)
      }
    mancha(g, W * 0.06, H * 0.1, n * 0.75, destaque, 0.36)
    mancha(g, W * 0.95, H * 0.92, n * 0.75, destaque2, 0.34)
    g.fillStyle = degrade(g, 0, 0, 0, H, ['rgba(0,0,0,.35)', 'rgba(0,0,0,.05)', 'rgba(0,0,0,.45)'])
    g.fillRect(0, 0, W, H)
    const f = new Path2D()
    // um raio, um círculo, ondas e uma estrela de luz
    f.addPath(new Path2D('M60 0L10 70h40L34 130L96 48H52z'), new DOMMatrix().translate(W * 0.07, H * 0.1).scale(n / 620))
    tubo(g, f, extra, 6)
    const o = new Path2D()
    o.arc(W * 0.9, H * 0.16, n * 0.085, 0.4, 6.2)
    o.moveTo(W * 0.9 + n * 0.05, H * 0.16)
    o.arc(W * 0.9, H * 0.16, n * 0.05, 0, 5.4)
    tubo(g, o, destaque2, 6)
    const z = new Path2D()
    for (let k = 0; k < 3; k++) for (let i = 0; i <= 40; i++) z[i ? 'lineTo' : 'moveTo'](W * 0.06 + i * n * 0.0062, H * 0.85 + k * n * 0.036 + Math.sin(i * 0.62) * n * 0.012)
    tubo(g, z, destaque2, 5)
    const s = new Path2D()
    for (let i = 0; i <= 10; i++) {
      const [a, r] = [-1.57 + (i * Math.PI) / 5, i % 2 ? n * 0.038 : n * 0.088]
      s[i ? 'lineTo' : 'moveTo'](W * 0.9 + Math.cos(a) * r, H * 0.87 + Math.sin(a) * r)
    }
    tubo(g, s, destaque, 6)
  }),
})

// ---------- anos 80 ----------
/** O chão quadriculado que foge para o horizonte. */
function chao(g: C, x: number, y: number, w: number, h: number, cor: string, anda = 0, lw = 2) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.strokeStyle = cor
  g.lineWidth = lw
  g.beginPath()
  for (let i = -14; i <= 14; i++) {
    g.moveTo(x + w / 2 + i * w * 0.045, y)
    g.lineTo(x + w / 2 + i * w * 0.24, y + h)
  }
  for (let i = 0; i < 12; i++) {
    const f = ((i + anda) / 12) ** 2.4
    g.moveTo(x, y + h * f)
    g.lineTo(x + w, y + h * f)
  }
  g.stroke()
  g.restore()
}
/** O sol cortado por faixas. */
export function sol(g: C, x: number, y: number, r: number, cores: string[], corte = 0) {
  g.save()
  g.beginPath()
  // as faixas que sobram: grossas em cima e finas embaixo
  g.rect(x - r, y - r, r * 2, r * 1.02)
  for (let i = 0; i < 7; i++) {
    const a = y + r * (0.04 + i * 0.15)
    g.rect(x - r, a + r * (0.016 + i * 0.012) + corte, r * 2, r * (0.134 - i * 0.012))
  }
  g.clip()
  disco(g, x, y, r, degrade(g, 0, y - r, 0, y + r, cores))
  g.restore()
}
export const synth = estilo({
  folga: [36, 48], vem: 'corre',
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque, destaque2, extra } = X.k.cores
    if (!ePlaca(q)) {
      soSombra(g, (z) => z.fill(p), alfa(q.cor, 0.7), 16)
      g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, BR, 0.4), q.cor, mistura(q.cor, '#2a0050', 0.28)])
      g.fill(p)
      g.strokeStyle = alfa(BR, 0.65)
      g.lineWidth = 2
      g.stroke(p)
      return
    }
    const k = porte(w, h)
    porFora(g, p, alfa(destaque, 0.65), 46 * k, 0, 0)
    g.save()
    g.clip(p)
    g.globalAlpha = X.k.opaco
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, '#000000', 0.3), q.cor, mistura(q.cor, destaque, 0.5)])
    g.fillRect(0, 0, w, h)
    g.globalAlpha = 1
    if (q.porte !== 'fino') {
      const H = Math.min(h * 0.4, 110)
      mancha(g, w / 2, h - H, w * 0.4, destaque, 0.35)
      chao(g, 0, h - H, w, H, alfa(extra, 0.3), 0, 1.6)
    }
    g.restore()
    g.strokeStyle = degrade(g, 0, 0, w, 0, [extra, destaque, destaque2])
    g.lineWidth = q.porte === 'grande' ? 5 : 4
    g.stroke(redondo(w - 4, h - 4, Math.max(1, q.r - 2), 2, 2))
    g.strokeStyle = alfa(BR, 0.55)
    g.lineWidth = 1.2
    g.stroke(redondo(w - 12, h - 12, Math.max(1, q.r - 6), 6, 6))
  },
  fundo: tela(
    'cortina',
    (g, X, W, H) => {
      const { fundo, destaque, destaque2 } = X.k.cores
      const y = H * (X.v ? 0.72 : 0.7)
      g.fillStyle = degrade(g, 0, 0, 0, y, [mistura(fundo, '#000000', 0.45), fundo, mistura(fundo, destaque, 0.6)])
      g.fillRect(0, 0, W, H)
      for (let i = 0; i < 110; i++) disco(g, W * acaso(i * 1.7), y * 0.8 * acaso(i * 3.9), 0.8 + acaso(i * 9) * 2, alfa(BR, 0.25 + acaso(i) * 0.7))
      const R = Math.min(W, H) * (X.v ? 0.42 : 0.4)
      mancha(g, W / 2, y, R * 1.9, destaque, 0.55)
      g.save()
      g.globalAlpha = 0.62
      sol(g, W / 2, y - R * 0.1, R, [destaque2, mistura(destaque2, destaque, 0.6), mistura(destaque, fundo, 0.35), mistura(destaque, fundo, 0.6)])
      g.restore()
      g.fillStyle = degrade(g, 0, y, 0, H, [mistura(fundo, destaque, 0.5), mistura(fundo, '#000000', 0.45)])
      g.fillRect(0, y, W, H - y)
    },
    (c, X, W, H, t) => {
      const y = H * (X.v ? 0.72 : 0.7)
      chao(c, 0, y, W, H - y, alfa(X.k.cores.extra, 0.75), (t * 0.9) % 1, 2.6)
      c.fillStyle = X.k.cores.extra
      c.fillRect(0, y - 2, W, 4)
    },
  ),
  vivoCheia: 20,
})

// ---------- holografia ----------
/** As cores que mudam com o ângulo, puxadas para as do template. */
export function iris(g: C, w: number, h: number, cor: string, outras: string[], giro = 0) {
  const cs = [outras[0], outras[1], '#8dffd0', '#fff38a', outras[0], '#a78bfa', outras[1], '#8dffd0']
  const f = [0.5, 0.55, 0.6, 0.6, 0.42, 0.5, 0.55, 0.5]
  const n = cs.length
  const L = Math.max(w, h * 1.6)
  const z = g.createLinearGradient(-L * 0.12 + giro * w, 0, L * 0.92 + giro * w, Math.max(h, L * 0.34))
  cs.forEach((k, i) => z.addColorStop(i / (n - 1), mistura(cor, k, f[i])))
  return z
}
export const holo = estilo({
  folga: [34, 46], vem: 'bate', dura: 1.1, torto: 0.012,
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque2, extra } = X.k.cores
    const escura = brilho(q.cor) < 0.2
    if (!ePlaca(q) || escura) {
      soSombra(g, (z) => z.fill(p), 'rgba(10,8,30,.4)', 12, 0, 5)
      g.fillStyle = escura ? degrade(g, 0, 0, w, h, [mistura(q.cor, BR, 0.14), q.cor]) : iris(g, w, h, q.cor, [destaque2, extra])
      g.fill(p)
      g.strokeStyle = iris(g, w, h, BR, [destaque2, extra])
      g.lineWidth = 3.2
      g.stroke(redondo(w - 3, h - 3, Math.max(1, q.r - 1.5), 1.5, 1.5))
      return
    }
    const b = q.porte === 'grande' ? 11 : 6
    const fora = redondo(w + b * 2, h + b * 2, q.r + b, -b, -b)
    soSombra(g, (z) => z.fill(fora), 'rgba(10,8,30,.5)', 30, 0, 12)
    g.fillStyle = BR
    g.fill(fora)
    g.save()
    g.clip(p)
    g.fillStyle = iris(g, w, h, q.cor, [destaque2, extra])
    g.fillRect(0, 0, w, h)
    listradas(g, 0, 0, w, h, 9, alfa(BR, 0.2), 0.42, 1)
    // os losangos do filme
    malha(g, 'pontos', 0, 0, w, h, 26, alfa(BR, 0.5))
    g.restore()
    porDentro(g, p, alfa(BR, 0.8), 16)
  },
  // a luz que corre de um lado ao outro quando ele cola
  cobre(c, _X, w, h, q, t) {
    const u = pr(t, 0.22, 0.85)
    if (u <= 0 || u >= 1) return
    c.clip(redondo(w, h, q.r))
    const x = -w * 0.4 + w * 1.8 * u
    c.fillStyle = degrade(c, x - w * 0.22, 0, x + w * 0.22, h * 0.3, [alfa(BR, 0), alfa(BR, 0.85), alfa(BR, 0)])
    c.fillRect(0, 0, w, h)
  },
  fundo: tela('lados', (g, X, W, H) => {
    const { fundo, destaque2, extra } = X.k.cores
    g.fillStyle = iris(g, W, H, fundo, [destaque2, extra])
    g.fillRect(0, 0, W, H)
    listradas(g, 0, 0, W, H, 14, alfa(BR, 0.16), 0.4, 1)
    malha(g, 'pontos', 0, 0, W, H, 40, alfa(BR, 0.7))
    mancha(g, W * 0.5, H * 0.5, Math.min(W, H) * 0.75, BR, 0.62)
    const n = Math.min(W, H)
    for (const [fx, fy, r, i] of [[0.09, 0.14, 0.1, 0], [0.91, 0.86, 0.13, 1], [0.9, 0.13, 0.07, 2], [0.1, 0.87, 0.08, 3]]) {
      g.save()
      g.translate(W * fx, H * fy)
      g.rotate(0.2 * (i % 2 ? 1 : -1))
      sombra(g, 'rgba(10,8,30,.4)', 24, 0, 10)
      const R = n * r
      const p = new Path2D()
      if (i === 0 || i === 3) for (let a = 0; a < 16; a++) p.lineTo(Math.cos((a * Math.PI) / 8) * (a % 2 ? R * 0.5 : R), Math.sin((a * Math.PI) / 8) * (a % 2 ? R * 0.5 : R))
      else p.arc(0, 0, R * 0.8, 0, 7)
      p.closePath()
      g.lineJoin = 'round'
      g.strokeStyle = BR
      g.lineWidth = 22
      g.stroke(p)
      semSombra(g)
      g.fillStyle = i % 2 ? iris(g, R * 2, R * 2, fundo, [extra, destaque2]) : X.k.cores.destaque
      g.fill(p)
      g.restore()
    }
  }),
})

// ---------- calor ----------
export const calor = estilo({
  folga: [38, 50], vem: 'sobe', fora: 120,
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque, destaque2, extra } = X.k.cores
    if (!ePlaca(q)) {
      soSombra(g, (z) => z.fill(p), alfa(q.cor, 0.75), 20)
      g.fillStyle = degrade(g, 0, 0, w * 0.4, h, [q.cor === destaque ? destaque2 : mistura(q.cor, BR, 0.3), q.cor])
      g.fill(p)
      return
    }
    const k = porte(w, h, 230)
    porFora(g, p, alfa(extra, 0.75), 100 * k)
    porFora(g, p, alfa(destaque, 0.7), 44 * k)
    g.save()
    g.clip(p)
    g.fillStyle = q.cor
    g.fillRect(0, 0, w, h)
    g.restore()
    porDentro(g, p, alfa(extra, 0.95), 110 * k, 0, -16 * k)
    porDentro(g, p, alfa(destaque, 0.95), 56 * k, 0, -8 * k)
    porDentro(g, p, alfa(destaque2, 0.95), 18 * k, 0, -3 * k)
    porDentro(g, p, alfa(BR, 0.9), 5 * k)
    g.save()
    g.clip(p)
    texturizar(g, 'grao', 0, 0, w, h, 1)
    g.restore()
  },
  fundo: tela('circulo', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    g.fillStyle = fundo
    g.fillRect(0, 0, W, H)
    // uma mancha quente em volta do meio, como a de uma câmera térmica
    const p = new Path2D()
    p.ellipse(W / 2, H / 2, W * (X.v ? 0.44 : 0.4), H * (X.v ? 0.34 : 0.42), X.v ? 0.3 : -0.2, 0, 7)
    porFora(g, p, extra, 300)
    porFora(g, p, extra, 160)
    porFora(g, p, destaque, 90)
    porFora(g, p, destaque2, 34)
    porDentro(g, p, extra, 220)
    porDentro(g, p, destaque, 110)
    porDentro(g, p, destaque2, 40)
    porDentro(g, p, BR, 12)
    texturizar(g, 'grao', 0, 0, W, H, 1.6)
    texturizar(g, 'grao', 0, 0, W, H, 1)
  }),
})

// ---------- ouro ----------
/** A folha de ouro: claros e escuros que se revezam. */
export function folheado(g: C, x0: number, y0: number, x1: number, y1: number, cor: string) {
  return degrade(g, x0, y0, x1, y1, [mistura(cor, BR, 0.6), cor, mistura(cor, '#4a2c04', 0.42), mistura(cor, BR, 0.38), cor, mistura(cor, '#4a2c04', 0.3), mistura(cor, BR, 0.62)])
}
/** A moldura dupla de cantos mordidos. */
function molduraOuro(g: C, w: number, h: number, i: number, r: number, cor: string, lw = 3) {
  for (const [a, l] of [[i, lw], [i + lw * 3, lw * 0.4]]) {
    g.save()
    g.translate(a, a)
    g.strokeStyle = folheado(g, 0, 0, w - a * 2, h - a * 2, cor)
    g.lineWidth = l
    g.stroke(bilhete(w - a * 2, h - a * 2, r))
    g.restore()
  }
}
export const ouro = estilo({
  folga: [46, 60], vem: 'abre', dura: 1,
  corpo(g, X, w, h, q) {
    const { destaque } = X.k.cores
    if (!ePlaca(q)) {
      const p = redondo(w, h, q.r)
      soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.5)', 12, 0, 4)
      g.fillStyle = folheado(g, 0, 0, w, h, q.cor)
      g.fill(p)
      g.strokeStyle = mistura(q.cor, BR, 0.6)
      g.lineWidth = 1.4
      g.stroke(p)
      return
    }
    const p = redondo(w, h, 3)
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.6)', 40, 0, 16)
    g.fillStyle = degrade(g, 0, 0, w, h * 0.5, [mistura(q.cor, BR, 0.1), q.cor, mistura(q.cor, BR, 0.05), mistura(q.cor, '#000000', 0.35)])
    g.fill(p)
    const i = q.porte === 'grande' ? 13 : q.porte === 'medio' ? 9 : 6
    molduraOuro(g, w, h, i, q.porte === 'fino' ? 8 : 16, brilho(q.cor) > 0.3 ? mistura(q.cor, '#2a1a04', 0.7) : destaque, q.porte === 'grande' ? 3.4 : 2.4)
  },
  cobre(c, _X, w, h, _q, t) {
    const u = pr(t, 0.3, 0.7)
    if (u <= 0 || u >= 1) return
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    const x = -w * 0.3 + w * 1.6 * u
    c.fillStyle = degrade(c, x - 90, 0, x + 90, 60, ['rgba(255,240,200,0)', 'rgba(255,240,200,.3)', 'rgba(255,240,200,0)'])
    c.fillRect(0, 0, w, h)
  },
  fundo: tela(
    'cortina',
    (g, X, W, H) => {
      const { fundo, destaque } = X.k.cores
      g.fillStyle = degrade(g, 0, 0, W, H, [mistura(fundo, BR, 0.09), fundo, mistura(fundo, BR, 0.06), mistura(fundo, '#000000', 0.4)])
      g.fillRect(0, 0, W, H)
      // as dobras do cetim
      for (let i = 0; i < 9; i++) {
        const x = (W * (i + 0.5)) / 9 + treme(i) * 40
        g.fillStyle = degrade(g, x - W * 0.07, 0, x + W * 0.07, H * 0.12, [alfa(BR, 0), alfa(BR, 0.035 + acaso(i) * 0.03), alfa('#000000', 0.12), alfa(BR, 0)])
        g.fillRect(0, 0, W, H)
      }
      const n = Math.min(W, H)
      molduraOuro(g, W, H, n * 0.05, n * 0.05, destaque, 5)
      // um leque nos cantos
      for (const [x, y, sx, sy] of [[0, 0, 1, 1], [W, 0, -1, 1], [W, H, -1, -1], [0, H, 1, -1]]) {
        g.save()
        g.translate(x + sx * n * 0.075, y + sy * n * 0.075)
        g.scale(sx, sy)
        g.strokeStyle = folheado(g, 0, 0, n * 0.12, n * 0.12, destaque)
        g.lineWidth = 2.4
        g.beginPath()
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * (Math.PI / 2)
          g.moveTo(Math.cos(a) * n * 0.03, Math.sin(a) * n * 0.03)
          g.lineTo(Math.cos(a) * n * 0.105, Math.sin(a) * n * 0.105)
        }
        g.moveTo(n * 0.115, 0)
        g.arc(0, 0, n * 0.115, 0, Math.PI / 2)
        g.stroke()
        g.restore()
      }
    },
    (c, X, W, H, t) => {
      const n = Math.min(W, H)
      for (let i = 0; i < 44; i++) {
        const y = (acaso(i * 3.3) + t * (0.02 + acaso(i) * 0.03)) % 1
        disco(c, W * acaso(i * 1.3) + Math.sin(t + i) * 10, H * y, n * (0.0012 + acaso(i * 7) ** 3 * 0.005), alfa(mistura(X.k.cores.destaque, BR, 0.4), 0.25 + 0.6 * Math.abs(Math.sin(t * 1.6 + i * 2.1))))
      }
    },
  ),
  vivoCheia: 12,
})

// ---------- strass ----------
/** Uma pedrinha lapidada. */
export function pedra(c: C, x: number, y: number, r: number, cor = '#dfe6ff', giro = 0) {
  disco(c, x, y + r * 0.16, r * 1.08, 'rgba(60,0,40,.42)')
  disco(c, x, y, r, degrade(c, x - r, y - r, x + r, y + r, [BR, cor, mistura(cor, '#5a5a8a', 0.5), BR]))
  c.save()
  c.translate(x, y)
  c.rotate(giro)
  c.fillStyle = alfa(BR, 0.75)
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    c.lineTo(Math.cos(a) * r * (i % 2 ? 0.36 : 0.92), Math.sin(a) * r * (i % 2 ? 0.36 : 0.92))
  }
  c.fill()
  c.restore()
  disco(c, x - r * 0.28, y - r * 0.32, r * 0.24, BR)
}
/** Os pontos ao longo de uma caixa de cantos redondos. */
function contornoPontos(w: number, h: number, r: number, i: number, passo: number): [number, number][] {
  const R = Math.max(1, Math.min(r, w / 2, h / 2) - i)
  const [a, b] = [w - i * 2 - R * 2, h - i * 2 - R * 2]
  const arco = (Math.PI / 2) * R
  const total = (a + b) * 2 + arco * 4
  const n = Math.max(8, Math.round(total / passo))
  return Array.from({ length: n }, (_, k): [number, number] => {
    let s = (total * k) / n
    const lados: [number, (d: number) => [number, number]][] = [
      [a, (d) => [i + R + d, i]],
      [arco, (d) => [w - i - R + Math.sin(d / R) * R, i + R - Math.cos(d / R) * R]],
      [b, (d) => [w - i, i + R + d]],
      [arco, (d) => [w - i - R + Math.cos(d / R) * R, h - i - R + Math.sin(d / R) * R]],
      [a, (d) => [w - i - R - d, h - i]],
      [arco, (d) => [i + R - Math.sin(d / R) * R, h - i - R + Math.cos(d / R) * R]],
      [b, (d) => [i, h - i - R - d]],
      [arco, (d) => [i + R - Math.cos(d / R) * R, i + R - Math.sin(d / R) * R]],
    ]
    for (const [L, f] of lados) {
      if (s <= L) return f(s)
      s -= L
    }
    return [i + R, i]
  })
}
/** O cetim: ondas de claro e escuro. */
function cetim(g: C, w: number, h: number, cor: string) {
  g.fillStyle = degrade(g, 0, 0, w * 0.6, h, [mistura(cor, BR, 0.3), cor, mistura(cor, BR, 0.16), mistura(cor, '#5a0030', 0.28)])
  g.fillRect(0, 0, w, h)
  g.save()
  g.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    const y = (h * (i + 0.3)) / 6
    g.strokeStyle = i % 2 ? alfa(BR, 0.14) : alfa('#5a0030', 0.1)
    g.lineWidth = h * 0.1
    g.beginPath()
    g.moveTo(-40, y + h * 0.2)
    g.bezierCurveTo(w * 0.3, y - h * 0.3, w * 0.6, y + h * 0.4, w + 40, y - h * 0.16)
    g.stroke()
  }
  g.restore()
}
export const strass = estilo({
  folga: [44, 56], vem: 'pula',
  corpo(g, _X, w, h, q) {
    const p = redondo(w, h, q.r)
    soSombra(g, (z) => z.fill(p), 'rgba(60,0,40,.5)', ePlaca(q) ? 30 : 10, 0, ePlaca(q) ? 12 : 4)
    g.save()
    g.clip(p)
    cetim(g, w, h, q.cor)
    g.restore()
    porDentro(g, p, alfa(BR, 0.55), 10)
    if (!ePlaca(q)) return
    const r = q.porte === 'grande' ? 9 : q.porte === 'medio' ? 7 : 5
    contornoPontos(w, h, q.r, r * 1.7, r * 2.5).forEach(([x, y], i) => pedra(g, x, y, r * (i % 4 ? 0.82 : 1.12), i % 4 ? '#e6ecff' : '#ffe3f4', i * 0.4))
  },
  // os brilhos que passeiam pelas pedras
  cobre(c, X, w, h, q, t) {
    if (q.porte === 'fino') return
    const ps = contornoPontos(w, h, q.r, 15, 40)
    for (let i = 0; i < 6; i++) {
      const f = (t * 0.9 + i * 0.37) % 1
      const n = Math.floor(t * 0.9 + i * 0.37)
      const [x, y] = ps[Math.floor(acaso(X.n + i * 3 + n * 7) * ps.length)]
      faisca(c, x, y, 26 * X.e * Math.sin(f * Math.PI) * cl(t * 2), BR, f)
    }
  },
  vivo: 10,
  fundo: tela(
    'circulo',
    (g, X, W, H) => {
      const { fundo } = X.k.cores
      cetim(g, W, H, fundo)
      const n = Math.min(W, H)
      const coracao = new Path2D('M12 20.4S3.4 15.4 3.4 9.4A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 8.6 2.6c0 6-8.6 11-8.6 11z')
      // corações cravejados
      for (const [fx, fy, r, giro] of [[0.1, 0.16, 0.2, -0.2], [0.9, 0.84, 0.24, 0.16], [0.9, 0.13, 0.12, 0.2], [0.1, 0.86, 0.13, -0.14]]) {
        const s = (n * r) / 17
        g.save()
        g.translate(W * fx, H * fy)
        g.rotate(giro)
        g.scale(s, s)
        g.translate(-12, -13)
        sombra(g, 'rgba(60,0,40,.5)', 1.6, 0, 0.6)
        g.fillStyle = mistura(fundo, BR, 0.35)
        g.fill(coracao)
        semSombra(g)
        g.clip(coracao)
        for (let a = 0; a < 22; a += 1.3) for (let b = 0; b < 22; b += 1.3) pedra(g, a + (Math.round(b / 1.3) % 2) * 0.65, b, 0.62, acaso(a * 3 + b) > 0.7 ? '#ffe3f4' : '#e6ecff', a + b)
        g.restore()
      }
    },
    (c, _X, W, H, t) => {
      const n = Math.min(W, H)
      for (let i = 0; i < 14; i++) {
        const f = (t * 0.7 + i * 0.29) % 1
        const k = Math.floor(t * 0.7 + i * 0.29)
        const [x, y] = [acaso(i * 3 + k * 7), acaso(i * 5 + k * 3)]
        // (longe do meio, onde está o texto)
        if (x > 0.24 && x < 0.76 && y > 0.28 && y < 0.72) continue
        faisca(c, W * x, H * y, n * 0.045 * Math.sin(f * Math.PI) * chega(t), BR, f)
      }
    },
  ),
  vivoCheia: 12,
})
