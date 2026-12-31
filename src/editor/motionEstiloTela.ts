// Os estilos de tela: jogo, fita VHS, terminal, painel de LED, aeroporto, planta técnica, aplicativos, conversa, podcast, TV, esporte,
// mapa e planilha.
import { alfa, brilho, mistura } from '../core/kits'
import { familiaMo } from './fontesMo'
import { acaso, caixa, chega, cl, degrade, disco, freia, icone, linhaAte, malha, mancha, mola, pr, texturizar, trama, treme, vai, type C } from './motionBase'
import { fixa, semSombra, sombra, type Ctx } from './motionEscrita'
import { chanfro, codigoBarras, degraus, estilo, fala, letreiro, listradas, porDentro, porFora, redondo, soSombra, tela, type Corpo } from './motionEstilo'

const BR = '#ffffff'
const PT = '#000000'
const ePlaca = (q: Corpo) => q.tipo === 'placa' || q.tipo === 'balao'
const grande = (q: Corpo) => q.tipo === 'placa' && q.porte === 'grande'

// ---------- cyber ----------
/** Fatias coloridas que piscam enquanto a imagem não firma. */
function falha(c: C, w: number, h: number, t: number, n: number, cores: string[]) {
  if (t > 0.46) return
  const q = Math.floor(t * 24)
  for (let i = 0; i < 7; i++) {
    if (acaso(q * 3.7 + i + n) < t * 1.6) continue
    const [y, a] = [acaso(q * 5.1 + i * 2.3) * h, 4 + acaso(q + i * 7) * h * 0.12]
    c.globalAlpha = 0.85
    c.fillStyle = cores[(q + i) % cores.length]
    c.fillRect(treme(q * 2.1 + i) * 70, y, w * (0.3 + acaso(i * 3 + q) * 0.8), a)
  }
}
export const cyber = estilo({
  folga: [34, 46], vem: 'blocos', dura: 0.6,
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [0, 0, 24 * X.e, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const { destaque, tinta, destaque2 } = X.k.cores
    const c = Math.min(grande(q) ? 38 : 18, h * 0.36)
    const p = chanfro(w, h, [0, c, 0, c * (grande(q) ? 1 : 0.8)])
    // as bordas fora de registro
    if (ePlaca(q)) {
      soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.5)', 26, 0, 12)
      g.save()
      g.translate(-7, 5)
      g.fillStyle = destaque
      g.fill(p)
      g.translate(14, -10)
      g.fillStyle = destaque2
      g.fill(p)
      g.restore()
    }
    g.fillStyle = q.cor
    g.fill(p)
    if (!ePlaca(q)) return
    g.save()
    g.clip(p)
    trama(g, 'varredura', 0, 0, w, h, tinta, 0.05)
    const cor = brilho(q.cor) > 0.3 ? '#0a0a0a' : BR
    if (grande(q)) {
      const y = h - 34
      codigoBarras(g, w - 190, y, 150, 20, X.n, cor)
      letreiro(g, X, fixa(X, 'ID', 'ID ' + String(Math.floor(acaso(X.n) * 9000 + 1000)) + ' / V2'), c * 1.1, y + 10, 17, alfa(cor, 0.75), { esp: 0.1, caixa: true })
      listradas(g, 0, 0, Math.min(150, w * 0.26), 10, 16, cor, 0.5, 1)
    }
    g.fillStyle = destaque
    g.fillRect(0, h * 0.3, grande(q) ? 9 : 6, h * 0.34)
    g.restore()
  },
  cobre(c, X, w, h, q, t) {
    falha(c, w, h, t, X.n + q.n, [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.tinta])
  },
  fundo: tela(
    'blocos',
    (g, X, W, H) => {
      const { fundo, tinta, destaque, destaque2 } = X.k.cores
      const n = Math.min(W, H)
      g.fillStyle = fundo
      g.fillRect(0, 0, W, H)
      malha(g, 'grade', 0, 0, W, H, 90, alfa(tinta, 0.09))
      trama(g, 'varredura', 0, 0, W, H, tinta, 0.05)
      // cantos pretos cortados, com faixas de perigo
      g.fillStyle = tinta
      for (const s of [1, -1]) {
        g.save()
        g.translate(s > 0 ? 0 : W, s > 0 ? 0 : H)
        g.scale(s, s)
        g.beginPath()
        ;[[0, 0], [W * 0.52, 0], [W * 0.47, n * 0.06], [n * 0.32, n * 0.06], [n * 0.06, n * 0.32], [n * 0.06, H * 0.45], [0, H * 0.5]].forEach(([a, b]) => g.lineTo(a, b))
        g.fill()
        g.restore()
      }
      listradas(g, W * 0.58, 0, W * 0.36, n * 0.05, 44, tinta, 0.5, 1)
      listradas(g, W * 0.06, H - n * 0.05, W * 0.36, n * 0.05, 44, tinta, 0.5, 1)
      codigoBarras(g, W - n * 0.42, n * 0.11, n * 0.3, n * 0.06, 9, tinta)
      codigoBarras(g, n * 0.12, H - n * 0.17, n * 0.3, n * 0.06, 21, tinta)
      g.fillStyle = destaque
      g.fillRect(n * 0.12, n * 0.13, n * 0.17, n * 0.022)
      g.fillStyle = destaque2
      g.fillRect(W - n * 0.29, H - n * 0.15, n * 0.17, n * 0.022)
      g.strokeStyle = tinta
      g.lineWidth = 4
      for (let i = 0; i < 9; i++) {
        const [x, y] = [W * (0.12 + acaso(i * 3) * 0.76), H * (i % 2 ? 0.14 + acaso(i) * 0.12 : 0.74 + acaso(i) * 0.12)]
        g.beginPath()
        g.moveTo(x - 12, y)
        g.lineTo(x + 12, y)
        g.moveTo(x, y - 12)
        g.lineTo(x, y + 12)
        g.stroke()
      }
    },
    (c, X, W, H, t) => falha(c, W, H, t, 3, [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.tinta]),
  ),
})

// ---------- fita VHS ----------
/** O chiado que passa quando a fita não está no ponto. */
function chiado(c: C, x: number, y: number, w: number, h: number, n: number) {
  for (let i = 0; i < 46; i++) {
    c.globalAlpha = 0.25 + acaso(n + i * 3) * 0.6
    c.fillStyle = acaso(n + i) > 0.2 ? BR : '#19e3ff'
    c.fillRect(x + acaso(n + i * 1.7) * w, y + acaso(n + i * 5.3) * h, 6 + acaso(n + i * 7.7) ** 2 * w * 0.16, 2.4)
  }
}
export const vhs = estilo({
  folga: [28, 40], vem: 'acende', dura: 0.62,
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [30 * X.e, 0, 0, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    if (ePlaca(q)) {
      soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.5)', 26, 0, 10)
      g.save()
      g.globalAlpha = 0.9
      g.fillStyle = '#ff2d55'
      g.fill(redondo(w, h, q.r, -5, 0))
      g.fillStyle = '#19e3ff'
      g.fill(redondo(w, h, q.r, 5, 0))
      g.restore()
    }
    g.save()
    g.clip(p)
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, BR, 0.08), q.cor, mistura(q.cor, PT, 0.16)])
    g.fillRect(0, 0, w, h)
    trama(g, 'varredura', 0, 0, w, h, PT, 0.16)
    if (grande(q)) {
      const y = 30 * X.e
      const cor = brilho(q.cor) < 0.4 ? BR : '#0a0a0a'
      const l = letreiro(g, X, fixa(X, 'PLAY'), 26 * X.e, y, 26 * X.e, cor, { caixa: true })
      if (l) {
        g.fillStyle = cor
        g.beginPath()
        const a = 26 * X.e + l + 12 * X.e
        g.moveTo(a, y - 9 * X.e)
        g.lineTo(a + 15 * X.e, y)
        g.lineTo(a, y + 9 * X.e)
        g.fill()
      }
      if (w > 380 * X.e) letreiro(g, X, fixa(X, 'SP 0:00', 'SP 0:' + String(10 + Math.floor(acaso(X.n) * 49)) + ':' + String(10 + Math.floor(acaso(X.n + 1) * 49))), w - 26 * X.e, y, 26 * X.e, cor, { al: 'dir' })
      chiado(g, 0, h - 12, w, 12, X.n)
    }
    g.restore()
  },
  anda(c, _X, w, h, q, t) {
    if (q.porte === 'fino') return
    c.clip(redondo(w, h, q.r))
    // a faixa que desce, e o chiado nela
    const y = ((t * 0.32 + q.n) % 1.5) * h
    c.fillStyle = degrade(c, 0, y, 0, y + h * 0.22, [alfa(BR, 0), alfa(BR, 0.13), alfa(BR, 0)])
    c.fillRect(0, y, w, h * 0.22)
    if (t < 0.7) chiado(c, 0, h * acaso(Math.floor(t * 20)), w, h * 0.16, Math.floor(t * 20))
  },
  vivo: 12,
  fundo: tela(
    'acende',
    (g, X, W, H) => {
      const { fundo } = X.k.cores
      g.fillStyle = degrade(g, 0, 0, 0, H, [mistura(fundo, BR, 0.07), fundo, mistura(fundo, PT, 0.2)])
      g.fillRect(0, 0, W, H)
      trama(g, 'varredura', 0, 0, W, H, PT, 0.17)
      const e = X.e * 1.7
      const m = Math.min(W, H) * 0.09
      const l = letreiro(g, X, fixa(X, 'PLAY'), m, m + 10, 40 * e, BR, { caixa: true })
      if (l) {
        g.fillStyle = BR
        g.beginPath()
        g.moveTo(m + l + 18 * e, m + 10 - 14 * e)
        g.lineTo(m + l + 42 * e, m + 10)
        g.lineTo(m + l + 18 * e, m + 10 + 14 * e)
        g.fill()
      }
      letreiro(g, X, fixa(X, 'SP'), W - m, m + 10, 40 * e, BR, { al: 'dir', caixa: true })
      letreiro(g, X, fixa(X, '--:--'), m, H - m, 40 * e, BR)
      letreiro(g, X, fixa(X, 'STEREO'), W - m, H - m, 40 * e, BR, { al: 'dir', caixa: true })
    },
    (c, _X, W, H, t) => {
      const n = Math.floor(t * 12)
      chiado(c, 0, H * 0.93 + treme(n) * 6, W, H * 0.03, n)
      const y = ((t * 0.24) % 1.3) * H
      c.globalAlpha = 1
      c.fillStyle = degrade(c, 0, y, 0, y + H * 0.14, [alfa(BR, 0), alfa(BR, 0.1), alfa(BR, 0)])
      c.fillRect(0, y, W, H * 0.14)
      if (acaso(n * 1.3) > 0.72) chiado(c, 0, H * acaso(n), W, H * 0.02, n + 5)
    },
  ),
  vivoCheia: 12,
})

// ---------- pixel ----------
const PX = 6
export const pixel = estilo({
  folga: [34, 40], vem: 'abre', dura: 0.42,
  corpo(g, X, w, h, q) {
    const { tinta } = X.k.cores
    const u = ePlaca(q) ? PX : Math.max(3, Math.min(5, Math.round(h / 12)))
    const pinta = (i: number, cor: string | CanvasGradient, dy = 0) => {
      g.fillStyle = cor
      g.fill(degraus(w - i * u * 2, h - i * u * 2, u, 2, i * u, i * u + dy))
    }
    if (ePlaca(q)) pinta(0, 'rgba(0,0,0,.45)', u * 1.6)
    const borda = brilho(q.cor) < 0.4 ? BR : '#111522'
    pinta(0, mistura(q.cor, PT, 0.72))
    pinta(ePlaca(q) ? 0.7 : 0.6, borda)
    if (ePlaca(q)) pinta(1.5, mistura(q.cor, PT, 0.72))
    const i = ePlaca(q) ? 2.2 : 1.2
    pinta(i, q.cor)
    // o degradê em faixas chapadas
    g.save()
    g.clip(degraus(w - i * u * 2, h - i * u * 2, u, 2, i * u, i * u))
    for (let k = 0; k < 3; k++) {
      g.fillStyle = alfa(k ? PT : BR, k ? 0.12 : 0.13)
      if (!k) g.fillRect(0, 0, w, i * u + (ePlaca(q) ? u * 1.4 : u * 0.8))
      else g.fillRect(0, h - i * u - u * (ePlaca(q) ? 1.6 : 1) * k, w, h)
    }
    g.restore()
    if (grande(q)) {
      g.fillStyle = tinta
      for (let k = 0; k < 4; k++) g.fillRect(w - 52 + k * 5, h - 40 + k * 5, 40 - k * 10, 5.4)
    }
  },
  fundo: tela(
    'blocos',
    (g, X, W, H) => {
      const { fundo, destaque, destaque2, extra } = X.k.cores
      const q = 12
      const nx = Math.ceil(W / q)
      const ny = Math.ceil(H / q)
      // o céu em faixas, com as emendas em xadrez
      const ceu = [mistura(fundo, PT, 0.35), fundo, mistura(fundo, destaque2, 0.22), mistura(fundo, destaque2, 0.42)]
      for (let b = 0; b < ny; b++) {
        const f = (b / ny) * (ceu.length - 0.2)
        const i = Math.min(ceu.length - 1, Math.floor(f))
        g.fillStyle = ceu[i]
        g.fillRect(0, b * q, W, q)
        if (f - i > 0.78 && i < ceu.length - 1) {
          g.fillStyle = ceu[i + 1]
          for (let a = b % 2; a < nx; a += 2) g.fillRect(a * q, b * q, q, q)
        }
      }
      for (let i = 0; i < 70; i++) caixa(g, Math.floor(acaso(i * 1.7) * nx) * q, Math.floor(acaso(i * 3.1) * ny * 0.7) * q, q / 2, q / 2, 0, alfa(BR, 0.35 + acaso(i) * 0.6))
      // a lua
      const L = [[2, 0, 5], [1, 1, 7], [0, 2, 9], [0, 3, 9], [0, 4, 9], [0, 5, 9], [0, 6, 9], [1, 7, 7], [2, 8, 5]]
      const [lx, ly, lq] = [W - q * 20, q * 8, q * 1.4]
      for (const [a, b, l] of L) caixa(g, lx + a * lq, ly + b * lq, l * lq, lq, 0, destaque)
      for (const [a, b, l] of [[5, 2, 2], [2, 4, 1], [6, 6, 1]]) caixa(g, lx + a * lq, ly + b * lq, l * lq, lq, 0, mistura(destaque, PT, 0.22))
      // os morros e o chão
      for (const [cor, base, amp, k] of [[mistura(extra, fundo, 0.62), 0.2, 0.1, 0.05], [mistura(extra, fundo, 0.3), 0.13, 0.07, 0.083]] as const)
        for (let a = 0; a < nx; a++) {
          const y = Math.round(ny * (1 - base - amp * (0.5 + 0.5 * Math.sin(a * k + base * 30) * Math.cos(a * k * 0.43))))
          caixa(g, a * q, y * q, q, H - y * q, 0, cor)
        }
      caixa(g, 0, H - q * 5, W, q * 5, 0, '#6b3a22')
      caixa(g, 0, H - q * 6, W, q * 2, 0, extra)
      for (let a = 0; a < nx; a += 3) caixa(g, a * q, H - q * 4, q, q, 0, '#4d2917')
    },
    (c, X, _W, H, t) => {
      // as moedas giram
      const q = 12
      const l = [1, 0.7, 0.24, 0.7][Math.floor(t * 8) % 4]
      for (let i = 0; i < 3; i++) {
        const [x, y] = [q * 10 + i * q * 7, H - q * 14 - (i === 1 ? q * 2 : 0)]
        const w = q * 4 * l
        caixa(c, x - w / 2, y, w, q * 4.6, 0, X.k.cores.destaque)
        if (l > 0.5) caixa(c, x - w / 2 + q * 0.8, y + q * 0.9, q * 0.8, q * 2.8, 0, mistura(X.k.cores.destaque, BR, 0.6))
      }
    },
  ),
  vivoCheia: 8,
})

// ---------- terminal ----------
/** O vidro curvo de um monitor de tubo: linhas, brilho no meio e escuro nas bordas. */
function monitor(g: C, w: number, h: number, p: Path2D, cor: string, luz: string, a = 1) {
  g.save()
  g.clip(p)
  g.globalAlpha = a
  g.fillStyle = cor
  g.fillRect(0, 0, w, h)
  g.globalAlpha = 1
  mancha(g, w / 2, h / 2, Math.max(w, h) * 0.62, luz, 0.2)
  trama(g, 'varredura', 0, 0, w, h, PT, 0.3)
  g.restore()
  porDentro(g, p, 'rgba(0,0,0,.8)', Math.min(50, h * 0.24))
}
export const terminal = estilo({
  folga: [40, 46], vem: 'acende', dura: 0.62,
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [10 * X.e, 0, 0, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, ePlaca(q) ? Math.min(22, h * 0.2) : 3)
    if (ePlaca(q)) porFora(g, p, 'rgba(0,0,0,.55)', 30, 0, 10)
    monitor(g, w, h, p, X.k.cores.fundo, q.luz, ePlaca(q) ? X.k.opaco : 0.7)
    // a moldura de caracteres: traços com os cantos em +
    g.save()
    g.strokeStyle = g.fillStyle = q.luz
    if (!ePlaca(q)) {
      sombra(g, alfa(q.luz, 0.7), 6)
      g.lineWidth = 2.2
      g.strokeRect(2, 2, w - 4, h - 4)
      g.restore()
      return
    }
    sombra(g, alfa(q.luz, 0.8), 9)
    const i = grande(q) ? 20 : 11
    g.lineWidth = 2.4
    g.setLineDash([15, 5])
    g.beginPath()
    for (const y of [i, h - i]) {
      g.moveTo(i + 12, y)
      g.lineTo(w - i - 8, y)
    }
    for (const x of [i, w - i]) {
      g.moveTo(x, i + 12)
      g.lineTo(x, h - i - 8)
    }
    g.stroke()
    g.setLineDash([])
    g.beginPath()
    for (const x of [i, w - i])
      for (const y of [i, h - i]) {
        g.moveTo(x - 7, y)
        g.lineTo(x + 7, y)
        g.moveTo(x, y - 7)
        g.lineTo(x, y + 7)
      }
    g.stroke()
    g.restore()
    if (grande(q) && w > 300) {
      const s = fixa(X, '[ sys ]', '[ ' + ['sys', 'run', 'log', 'out'][Math.floor(acaso(X.n) * 4)] + ' ]')
      const l = letreiro(g, X, s, -5000, 0, 22 * X.e, q.luz)
      if (l) {
        g.save()
        g.fillStyle = X.k.cores.fundo
        g.fillRect(i + 34, i - 8, l + 20, 16)
        g.restore()
      }
      letreiro(g, X, s, i + 44, i, 22 * X.e, q.luz)
    }
  },
  fundo: tela(
    'acende',
    (g, X, W, H) => {
      const p = redondo(W, H, 0)
      monitor(g, W, H, p, mistura(X.k.cores.fundo, PT, 0.2), X.k.cores.destaque)
      porDentro(g, p, 'rgba(0,0,0,.8)', 220)
    },
    (c, X, W, H, t) => {
      // o código caindo
      const { destaque } = X.k.cores
      const q = 30
      c.font = X.k.pesos.detalhe + ' 28px ' + familiaMo(X.k.fontes.detalhe, X.k.pesos.detalhe)
      c.textAlign = 'center'
      const n = Math.ceil(W / q)
      const T = Math.floor(t * 12)
      for (let a = 0; a < n; a++) {
        const v = 0.35 + acaso(a * 3.1) * 0.9
        const cab = ((T * v + acaso(a * 7.7) * 90) % (H / q + 26)) | 0
        for (let i = 0; i < 20; i++) {
          const b = cab - i
          if (b < 0 || b * q > H) continue
          // (mais fraco atrás do texto)
          const meio = Math.abs(a / n - 0.5) < 0.36 && Math.abs((b * q) / H - 0.5) < 0.24 ? 0.16 : 1
          c.fillStyle = i ? alfa(destaque, (1 - i / 20) * 0.75 * meio) : alfa(mistura(destaque, BR, 0.75), meio)
          c.fillText('01<>/{}[]=+*#%&ABCDEF'[Math.floor(acaso(a * 13 + b * 7 + (i < 2 ? T : 0)) * 21)], a * q + q / 2, b * q)
        }
      }
    },
  ),
  vivoCheia: 12,
})

// ---------- painel de LED ----------
/** Uma grade de lâmpadas; `acesa` diz quanto cada uma brilha (0 a 1). */
export function leds(g: C, x: number, y: number, nx: number, ny: number, q: number, apagada: string, luz: string, acesa?: (a: number, b: number) => number) {
  g.save()
  g.fillStyle = apagada
  g.beginPath()
  for (let a = 0; a < nx; a++)
    for (let b = 0; b < ny; b++) {
      if (acesa && acesa(a, b) > 0) continue
      g.moveTo(x + a * q + q * 0.86, y + b * q + q / 2)
      g.arc(x + a * q + q / 2, y + b * q + q / 2, q * 0.36, 0, 7)
    }
  g.fill()
  if (acesa) {
    sombra(g, luz, q * 0.9)
    for (let a = 0; a < nx; a++)
      for (let b = 0; b < ny; b++) {
        const k = acesa(a, b)
        if (k > 0) disco(g, x + a * q + q / 2, y + b * q + q / 2, q * 0.42, alfa(luz, k))
      }
  }
  g.restore()
}
export const matriz = estilo({
  folga: [40, 46], vem: 'acende', dura: 0.62,
  corpo(g, X, w, h, q) {
    const { fundo } = X.k.cores
    const p = redondo(w, h, ePlaca(q) ? 14 : 5)
    if (!ePlaca(q)) {
      g.fillStyle = alfa(fundo, 0.8)
      g.fill(p)
      const u = 8
      const [nx, ny] = [Math.max(2, Math.floor(w / u)), Math.max(2, Math.floor(h / u))]
      leds(g, (w - nx * u) / 2, (h - ny * u) / 2, nx, ny, u, 'rgba(0,0,0,0)', q.luz, (a, b) => (!a || !b || a === nx - 1 || b === ny - 1 ? 1 : 0))
      return
    }
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.6)', 28, 0, 12)
    // a caixa do painel
    g.fillStyle = degrade(g, 0, 0, 0, h, ['#3a3a40', '#1b1b1f', '#0e0e11'])
    g.fill(p)
    const i = q.porte === 'grande' ? 14 : 9
    const d = redondo(w - i * 2, h - i * 2, 5, i, i)
    g.fillStyle = fundo
    g.fill(d)
    const u = 10
    const [nx, ny] = [Math.floor((w - i * 2) / u), Math.floor((h - i * 2) / u)]
    const [x, y] = [i + (w - i * 2 - nx * u) / 2, i + (h - i * 2 - ny * u) / 2]
    leds(g, x, y, nx, ny, u, mistura(fundo, q.luz, 0.13), q.luz, grande(q) ? (a, b) => ((!b || b === ny - 1) && a % 4 < 2 ? 1 : 0) : undefined)
    porDentro(g, d, 'rgba(0,0,0,.8)', 14, 0, 4)
    if (grande(q)) for (const [a, b] of [[7, 7], [w - 7, 7], [7, h - 7], [w - 7, h - 7]]) disco(g, a, b, 3, '#8a8a92')
  },
  fundo: tela(
    'acende',
    (g, X, W, H) => {
      const { fundo, destaque } = X.k.cores
      g.fillStyle = fundo
      g.fillRect(0, 0, W, H)
      leds(g, 0, 0, Math.ceil(W / 20), Math.ceil(H / 20), 20, mistura(fundo, destaque, 0.12), destaque)
    },
    (c, X, W, H, t) => {
      const { destaque, destaque2 } = X.k.cores
      const q = 20
      const [nx, ny] = [Math.ceil(W / q), Math.ceil(H / q)]
      // ondas de luz em cima e embaixo
      for (const lado of [0, 1])
        for (let a = 0; a < nx; a++) {
          const n = Math.round((0.35 + 0.65 * Math.abs(Math.sin(a * 0.21 + t * 2.4 + lado * 2) * Math.cos(a * 0.083 - t * 1.3))) * ny * 0.15 * chega(t))
          for (let i = 0; i < n; i++) disco(c, a * q + q / 2, (lado ? ny - 1 - i : i) * q + q / 2, q * 0.42, i > n - 2 ? destaque2 : alfa(destaque, 1 - (i / n) * 0.55))
        }
    },
  ),
  vivoCheia: 12,
})

// ---------- aeroporto ----------
/** Uma plaquinha de aba: a metade de cima mais clara, o corte no meio e os pinos nos lados. */
export function aba(g: C, x: number, y: number, w: number, h: number, cor: string, r = 7) {
  g.fillStyle = degrade(g, 0, y, 0, y + h, [mistura(cor, BR, 0.13), mistura(cor, BR, 0.05)])
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fill()
  g.fillStyle = degrade(g, 0, y + h / 2, 0, y + h, [mistura(cor, PT, 0.28), cor])
  g.beginPath()
  g.roundRect(x, y + h / 2, w, h / 2, [0, 0, r, r])
  g.fill()
  g.fillStyle = 'rgba(0,0,0,.75)'
  g.fillRect(x, y + h / 2 - 1.4, w, 2.8)
  g.fillStyle = 'rgba(0,0,0,.6)'
  g.fillRect(x, y + h / 2 - 8, 4, 16)
  g.fillRect(x + w - 4, y + h / 2 - 8, 4, 16)
}
const AVIAO = 'M21 15.4v-2l-7.6-4.8V3.9c0-.9-.6-1.7-1.4-1.7s-1.4.8-1.4 1.7v4.7L3 13.4v2l7.6-2.4v4.7l-2.2 1.6v1.5l3.6-1 3.6 1v-1.5l-2.2-1.6V13z'
export const embarque = estilo({
  folga: [26, 40], vem: 'dobra',
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [46 * X.e, 0, 0, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const { destaque } = X.k.cores
    if (!ePlaca(q)) return aba(g, 0, 0, w, h, q.cor, Math.min(6, h * 0.14))
    const p = redondo(w, h, 9)
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.6)', 28, 0, 12)
    g.fillStyle = mistura(q.cor, PT, 0.45)
    g.fill(p)
    if (!grande(q)) return aba(g, 4, 4, w - 8, h - 8, q.cor, 6)
    const y = 46 * X.e
    g.fillStyle = destaque
    g.fill(redondo(w, y, [9, 9, 0, 0]))
    const cor = brilho(destaque) > 0.3 ? '#17181b' : BR
    g.save()
    g.translate(16 * X.e, y / 2 - 15 * X.e)
    g.scale(1.25 * X.e, 1.25 * X.e)
    g.translate(12, 12)
    g.rotate(Math.PI / 2)
    g.translate(-12, -12)
    g.fillStyle = cor
    g.fill(new Path2D(AVIAO))
    g.restore()
    for (let i = 0; i < 5; i++) disco(g, w - 26 * X.e - i * 15 * X.e, y / 2, 4 * X.e, alfa(cor, i < 2 ? 0.95 : 0.3))
    // as fileiras de abas atrás do texto
    const n = Math.max(1, Math.round((h - y) / (62 * X.e)))
    const a = (h - y - 10) / n
    for (let i = 0; i < n; i++) aba(g, 7, y + 6 + i * a, w - 14, a - 4, q.cor, 5)
  },
  fundo: tela(
    'cortina',
    (g, X, W, H) => {
      const { fundo, tinta, destaque } = X.k.cores
      g.fillStyle = mistura(fundo, PT, 0.55)
      g.fillRect(0, 0, W, H)
      const [lw, lh] = [62, 92]
      const [nx, ny] = [Math.ceil(W / lw), Math.ceil(H / lh)]
      const LT = 'SAODGRMPX0123456789LISBOAFORTALEZ'
      for (let a = 0; a < nx; a++)
        for (let b = 0; b < ny; b++) {
          const [x, y] = [a * lw + 3, b * lh + 4]
          aba(g, x, y, lw - 6, lh - 8, fundo, 6)
          const meio = Math.abs((b + 0.5) / ny - 0.5) < 0.27
          if (!meio && acaso(a * 7 + b * 11) > 0.3) letreiro(g, X, LT[Math.floor(acaso(a * 3.3 + b * 5.7) * LT.length)], x + (lw - 6) / 2, y + (lh - 8) / 2, 50, alfa(b % 3 ? tinta : destaque, 0.42), { al: 'centro' })
          g.fillStyle = 'rgba(0,0,0,.7)'
          g.fillRect(x, y + (lh - 8) / 2 - 1.2, lw - 6, 2.4)
        }
      g.fillStyle = alfa(mistura(fundo, PT, 0.5), 0.55)
      g.fillRect(0, H * 0.22, W, H * 0.56)
    },
  ),
})

// ---------- planta técnica ----------
/** Uma cota: a linha com as pontas e a medida no meio. */
export function cota(c: C, X: Ctx, x: number, y: number, L: number, cor: string, s: string, em = false) {
  c.save()
  c.translate(x, y)
  if (em) c.rotate(Math.PI / 2)
  c.strokeStyle = c.fillStyle = cor
  c.lineWidth = 1.8
  const l = letreiro(c, X, s, -9000, 0, 21, cor)
  const v = l && l / 2 + 9
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(L / 2 - v, 0)
  c.moveTo(L / 2 + v, 0)
  c.lineTo(L, 0)
  for (const a of [0, L]) {
    c.moveTo(a, -9)
    c.lineTo(a, 9)
    c.moveTo(a - 6, 6)
    c.lineTo(a + 6, -6)
  }
  c.stroke()
  letreiro(c, X, s, L / 2, 0, 21, cor, { al: 'centro' })
  c.restore()
}
function quadriculado(g: C, w: number, h: number, cor: string, passo = 18) {
  malha(g, 'grade', 0, 0, w, h, passo, alfa(cor, 0.13))
  malha(g, 'grade', 0, 0, w, h, passo * 5, alfa(cor, 0.2))
}
export const planta = estilo({
  folga: [36, 46], vem: 'desenha', dura: 0.95,
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [0, 0, 28 * X.e, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const { fundo } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = alfa(fundo, 0.85)
      g.fillRect(0, 0, w, h)
      listradas(g, 0, 0, w, h, 11, alfa(q.luz, 0.3), 0.16, 1)
      g.strokeStyle = q.luz
      g.lineWidth = 2.4
      g.strokeRect(1.2, 1.2, w - 2.4, h - 2.4)
      return
    }
    soSombra(g, (z) => z.fillRect(0, 0, w, h), 'rgba(0,10,30,.5)', 26, 0, 10)
    g.globalAlpha = X.k.opaco
    g.fillStyle = degrade(g, 0, 0, w, h, [mistura(fundo, BR, 0.05), fundo])
    g.fillRect(0, 0, w, h)
    g.globalAlpha = 1
    g.save()
    g.beginPath()
    g.rect(0, 0, w, h)
    g.clip()
    quadriculado(g, w, h, BR)
    g.restore()
  },
  // o contorno é traçado, com as sobras nos cantos, e a cota aparece embaixo
  cobre(c, X, w, h, q, t) {
    const cor = q.luz === X.k.cores.destaque ? BR : q.luz
    const i = grande(q) ? 14 : 8
    const b = grande(q) ? 28 * X.e : 0
    const u = vai(pr(t, 0.05, 0.6))
    const [x1, y1] = [w - i, h - i - b]
    c.strokeStyle = cor
    c.lineWidth = 2.4
    for (const ps of [[[i - 9, i], [x1 + 9, i]], [[x1, i - 9], [x1, y1 + 9]], [[x1 + 9, y1], [i - 9, y1]], [[i, y1 + 9], [i, i - 9]]] as [number, number][][]) {
      linhaAte(c, ps, u)
      c.stroke()
    }
    if (!grande(q)) return
    c.globalAlpha *= pr(t, 0.55, 0.3)
    cota(c, X, i, h - 17 * X.e, w - i * 2, X.k.cores.extra, fixa(X, 'medida', String(Math.round(w))))
  },
  fundo: tela(
    'lados',
    (g, X, W, H) => {
      const { fundo } = X.k.cores
      g.fillStyle = degrade(g, 0, 0, W, H, [mistura(fundo, BR, 0.07), fundo, mistura(fundo, PT, 0.16)])
      g.fillRect(0, 0, W, H)
      quadriculado(g, W, H, BR, 24)
      texturizar(g, 'papel', 0, 0, W, H, 0.3)
    },
    (c, X, W, H, t) => {
      const n = Math.min(W, H)
      const { destaque2, extra } = X.k.cores
      const u = vai(pr(t, 0.3, 1.1))
      c.lineCap = 'round'
      const risca = (ps: [number, number][], cor: string, lw = 3) => {
        c.strokeStyle = cor
        c.lineWidth = lw
        linhaAte(c, ps, u)
        c.stroke()
      }
      const arco = (x: number, y: number, r: number, a: number, b: number): [number, number][] => Array.from({ length: 41 }, (_, i) => [x + Math.cos(a + ((b - a) * i) / 40) * r, y + Math.sin(a + ((b - a) * i) / 40) * r])
      // a moldura da folha, uma sala com a porta e uma engrenagem
      const m = n * 0.045
      risca([[m, m], [W - m, m], [W - m, H - m], [m, H - m], [m, m]], alfa(BR, 0.7))
      const s = n * 0.2
      const [x, y] = [m + n * 0.05, m + n * 0.06]
      risca([[x + s * 0.5, y + s], [x, y + s], [x, y], [x + s * 1.3, y], [x + s * 1.3, y + s], [x + s * 0.9, y + s]], BR, 5)
      risca([...arco(x + s * 0.9, y + s, s * 0.4, Math.PI, Math.PI * 1.5), [x + s * 0.9, y + s]], destaque2, 2.4)
      const [cx, cy, R] = [W - m - n * 0.17, H - m - n * 0.17, n * 0.12]
      risca(Array.from({ length: 97 }, (_, i): [number, number] => {
        const r = R * (Math.floor(i / 4) % 2 ? 0.84 : 1)
        return [cx + Math.cos((i / 96) * 6.2832) * r, cy + Math.sin((i / 96) * 6.2832) * r]
      }), BR, 3)
      risca(arco(cx, cy, R * 0.36, 0, 6.29), BR, 3)
      risca([[cx - R * 1.3, cy], [cx + R * 1.3, cy]], destaque2, 1.6)
      risca([[cx, cy - R * 1.3], [cx, cy + R * 1.3]], destaque2, 1.6)
      c.globalAlpha *= pr(t, 1, 0.4)
      cota(c, X, x, y + s * 1.24, s * 1.3, extra, fixa(X, '4,20 m'))
      cota(c, X, cx - R, cy + R * 1.36, R * 2, extra, fixa(X, 'ø 120'))
    },
  ),
})

// ---------- aplicativo escuro com o feixe de luz ----------
export const feixe = estilo({
  folga: [36, 46], vem: 'sobe', dura: 0.8,
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque } = X.k.cores
    if (!ePlaca(q)) {
      soSombra(g, (z) => z.fill(p), alfa(q.cor, 0.5), 18, 0, 4)
      g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, BR, 0.24), q.cor, mistura(q.cor, PT, 0.16)])
      g.fill(p)
      porDentro(g, p, alfa(BR, 0.5), 3, 0, 1.6)
      return
    }
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.6)', 40, 0, 18)
    g.save()
    g.clip(p)
    g.fillStyle = q.cor
    g.fillRect(0, 0, w, h)
    // a luz que vem de cima e a grade que some
    if (q.porte !== 'fino') {
      malha(g, 'grade', 0, 0, w, h, 34, alfa(BR, 0.05))
      const m = g.createLinearGradient(0, 0, 0, h)
      m.addColorStop(0.1, alfa(q.cor, 0))
      m.addColorStop(0.85, q.cor)
      g.fillStyle = m
      g.fillRect(0, 0, w, h)
    }
    mancha(g, w * 0.3, -h * 0.2, Math.max(w * 0.5, h), destaque, 0.34)
    g.restore()
    g.strokeStyle = alfa(BR, 0.14)
    g.lineWidth = 1.8
    g.stroke(redondo(w - 1.8, h - 1.8, q.r - 0.9, 0.9, 0.9))
    g.fillStyle = degrade(g, w * 0.08, 0, w * 0.75, 0, [alfa(BR, 0), alfa(BR, 0.85), alfa(BR, 0)])
    g.fillRect(w * 0.08, 0, w * 0.67, 1.8)
  },
  // o feixe que dá a volta na borda
  cobre(c, X, w, h, q, t) {
    if (q.porte === 'fino') return
    const { destaque, destaque2, extra } = X.k.cores
    const v = (t * 0.26 + acaso(q.n)) % 1
    const g = c.createConicGradient(v * Math.PI * 2, w / 2, h / 2)
    g.addColorStop(0, alfa(destaque, 0))
    g.addColorStop(0.1, destaque)
    g.addColorStop(0.17, extra)
    g.addColorStop(0.215, mistura(destaque2, BR, 0.5))
    g.addColorStop(0.22, alfa(destaque2, 0))
    g.addColorStop(1, alfa(destaque, 0))
    const p = redondo(w - 3, h - 3, q.r - 1.5, 1.5, 1.5)
    c.globalAlpha *= cl(t * 2)
    c.strokeStyle = g
    c.save()
    c.globalAlpha *= 0.35
    c.lineWidth = 11
    c.stroke(p)
    c.restore()
    c.lineWidth = 3.4
    c.stroke(p)
  },
  vivo: 20,
  fundo: tela(
    'acende',
    (g, X, W, H) => {
      const { fundo, destaque, destaque2, extra } = X.k.cores
      const m = Math.max(W, H)
      g.fillStyle = fundo
      g.fillRect(0, 0, W, H)
      malha(g, 'grade', 0, 0, W, H, 72, alfa(BR, 0.05))
      const v = g.createRadialGradient(W / 2, H / 2, m * 0.1, W / 2, H / 2, m * 0.6)
      v.addColorStop(0, alfa(fundo, 0))
      v.addColorStop(1, fundo)
      g.fillStyle = v
      g.fillRect(0, 0, W, H)
      // o horizonte aceso, embaixo
      const R = m * 1.1
      const y = H * (X.v ? 0.84 : 0.82) + R
      const p = new Path2D()
      p.arc(W / 2, y, R, 0, 7)
      porFora(g, p, alfa(destaque, 0.9), 220, 0, -40)
      porFora(g, p, alfa(extra, 0.7), 90, 0, -10)
      g.fillStyle = mistura(fundo, PT, 0.5)
      g.fill(p)
      porFora(g, p, destaque2, 18)
      g.strokeStyle = degrade(g, W * 0.1, 0, W * 0.9, 0, [alfa(BR, 0), BR, alfa(BR, 0)])
      g.lineWidth = 3
      g.stroke(p)
    },
    (c, X, W, H, t) => {
      for (let i = 0; i < 26; i++) {
        const f = (t * (0.05 + acaso(i) * 0.06) + acaso(i * 3.3)) % 1
        disco(c, W * acaso(i * 1.7), H * (0.82 - f * 0.8), 1 + acaso(i * 9) * 2.4, alfa(mistura(X.k.cores.destaque, BR, 0.6), Math.sin(f * Math.PI) * 0.8))
      }
    },
  ),
  vivoCheia: 15,
})

// ---------- relevo ----------
/** Um volume da mesma massa do fundo: para fora (alto) ou afundado. */
function massa(g: C, p: Path2D, cor: string, b: number, fundo = false) {
  const escuro = mistura(cor, '#3a4a6a', 0.42)
  g.fillStyle = cor
  g.fill(p)
  if (fundo) {
    porDentro(g, p, alfa(escuro, 0.95), b, b * 0.42, b * 0.42)
    porDentro(g, p, BR, b, -b * 0.42, -b * 0.42)
  } else {
    porDentro(g, p, BR, b * 0.8, b * 0.3, b * 0.3)
    porDentro(g, p, alfa(escuro, 0.85), b * 0.9, -b * 0.34, -b * 0.34)
  }
}
export const relevo = estilo({
  folga: [38, 48], vem: 'pousa', dura: 0.5, fora: 80,
  corpo(g, _X, w, h, q) {
    const p = redondo(w, h, q.r)
    const b = Math.min(16, h * 0.16)
    if (q.tipo === 'linha') return massa(g, p, q.cor, b * 0.9, brilho(q.cor) > 0.55)
    if (!ePlaca(q)) {
      soSombra(g, (z) => z.fill(p), alfa(mistura(q.cor, '#20305a', 0.6), 0.55), 14, 4, 6)
      g.fillStyle = degrade(g, 0, 0, w, h, [mistura(q.cor, BR, 0.26), q.cor, mistura(q.cor, PT, 0.1)])
      g.fill(p)
      porDentro(g, p, alfa(BR, 0.6), 5, 2, 2)
      porDentro(g, p, alfa(PT, 0.25), 6, -2, -3)
      return
    }
    soSombra(g, (z) => z.fill(p), 'rgba(30,40,70,.55)', 40, 8, 18)
    massa(g, p, q.cor, b)
    // a calha em volta
    if (!grande(q)) return
    const i = 15
    const r = redondo(w - i * 2, h - i * 2, Math.max(4, q.r - i), i, i)
    g.save()
    g.lineWidth = 4
    g.translate(1.6, 1.6)
    g.strokeStyle = BR
    g.stroke(r)
    g.translate(-3, -3)
    g.strokeStyle = alfa(mistura(q.cor, '#3a4a6a', 0.45), 0.7)
    g.lineWidth = 2.4
    g.stroke(r)
    g.restore()
  },
  fundo: tela('sobe', (g, X, W, H) => {
    const { fundo, destaque, destaque2 } = X.k.cores
    const n = Math.min(W, H)
    g.fillStyle = degrade(g, 0, 0, W, H, [mistura(fundo, BR, 0.35), fundo])
    g.fillRect(0, 0, W, H)
    const volume = (x: number, y: number, w: number, h: number, r: number, fundo2: boolean, cor = fundo) => {
      g.save()
      g.translate(x - w / 2, y - h / 2)
      const p = redondo(w, h, r)
      if (!fundo2) {
        soSombra(g, (z) => z.fill(p), alfa('#3a4a6a', 0.42), 44, 20, 22)
        soSombra(g, (z) => z.fill(p), BR, 44, -20, -20)
      }
      massa(g, p, cor, n * 0.03, fundo2)
      g.restore()
    }
    volume(W * 0.1, H * 0.16, n * 0.34, n * 0.34, n, false)
    volume(W * 0.1, H * 0.16, n * 0.2, n * 0.2, n, true)
    volume(W * 0.1, H * 0.16, n * 0.08, n * 0.08, n, false, destaque)
    volume(W * 0.91, H * 0.84, n * 0.36, n * 0.36, n * 0.09, false)
    volume(W * 0.91, H * 0.84, n * 0.22, n * 0.22, n * 0.05, true)
    volume(W * 0.88, H * 0.14, n * 0.3, n * 0.09, n, true)
    volume(W * 0.88 - n * 0.09, H * 0.14, n * 0.1, n * 0.07, n, false, destaque2)
    volume(W * 0.12, H * 0.87, n * 0.3, n * 0.09, n, true)
    volume(W * 0.12 + n * 0.07, H * 0.87, n * 0.13, n * 0.07, n, false, destaque)
  }),
})

// ---------- conversa ----------
/** O fundo de um aplicativo de mensagens: ícones miúdos espalhados. */
function papelDeConversa(g: C, w: number, h: number, cor: string, passo = 92) {
  const ic = ['coracao', 'play', 'camera', 'nota', 'sino', 'baloes', 'globo', 'lampada', 'pino', 'maleta', 'documento', 'etiqueta'] as const
  for (let b = 0, i = 0; b * passo < h + passo; b++)
    for (let a = 0; a * passo < w + passo; a++, i++) {
      g.save()
      g.translate(a * passo + (b % 2) * passo * 0.5, b * passo)
      g.rotate(treme(i * 3.3) * 0.5)
      icone(g, ic[(a * 5 + b * 7) % ic.length], 0, 0, passo * (0.36 + acaso(i) * 0.12), cor, 1.5)
      g.restore()
    }
}
export const conversa = estilo({
  folga: [28, 38], vem: 'cresce',
  corpo(g, _X, w, h, q) {
    const placa = ePlaca(q)
    const r = Math.min(placa ? Math.max(q.r, 26) : q.r, h / 2)
    const p = placa ? fala(w, h, r, q.lado ?? 'esq', Math.min(34, h * 0.36)) : redondo(w, h, r)
    soSombra(g, (z) => z.fill(p), 'rgba(10,20,50,.42)', placa ? 28 : 9, 0, placa ? 11 : 3)
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, BR, 0.17), q.cor])
    g.fill(p)
  },
  // a reação que pula no canto
  cobre(c, X, w, _h, q, t) {
    if (!grande(q)) return
    const u = mola(pr(t, 0.62, 0.42), 2.6)
    if (u <= 0) return
    const { extra } = X.k.cores
    const e = X.e
    c.translate(w - 34 * e, -4 * e)
    c.scale(u, u)
    c.rotate((1 - u) * 0.8)
    const p = redondo(74 * e, 44 * e, 22 * e, -37 * e, -22 * e)
    sombra(c, 'rgba(10,20,50,.35)', 12, 0, 5)
    c.fillStyle = BR
    c.fill(p)
    semSombra(c)
    c.save()
    c.translate(-15 * e, 0)
    c.scale(1.25 * e, 1.25 * e)
    c.translate(-12, -13.2)
    c.fillStyle = extra
    c.fill(new Path2D('M12 20.4S3.4 15.4 3.4 9.4A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 8.6 2.6c0 6-8.6 11-8.6 11z'))
    c.restore()
    letreiro(c, X, fixa(X, 'curtidas', String(2 + Math.floor(acaso(X.n) * 7))), 14 * e, 0.5, 25 * e, '#3a4256', { al: 'centro', peso: 800 })
  },
  fundo: tela(
    'sobe',
    (g, X, W, H) => {
      const { fundo } = X.k.cores
      g.fillStyle = degrade(g, 0, 0, W * 0.4, H, [mistura(fundo, BR, 0.12), fundo, mistura(fundo, '#0a1040', 0.3)])
      g.fillRect(0, 0, W, H)
      papelDeConversa(g, W, H, alfa(BR, 0.1), 110)
    },
    (c, X, W, H, t) => {
      const n = Math.min(W, H)
      const { destaque, destaque2 } = X.k.cores
      // os balões que chegam, com os três pontinhos
      for (const [fx, fy, w, lado, d, cor] of [[0.05, 0.12, 0.42, 'esq', 0.35, BR], [0.95, 0.25, 0.34, 'dir', 0.5, destaque2], [0.05, 0.86, 0.3, 'esq', 0.65, destaque], [0.95, 0.9, 0.4, 'dir', 0.8, BR]] as const) {
        const u = mola(pr(t, d, 0.45), 1.8)
        if (u <= 0) continue
        const [L, h] = [n * w, n * 0.105]
        c.save()
        c.translate(lado === 'esq' ? W * fx : W * fx - L, H * fy - h / 2)
        c.translate(lado === 'esq' ? 0 : L, h)
        c.scale(u, u)
        c.translate(lado === 'esq' ? 0 : -L, -h)
        sombra(c, 'rgba(10,20,50,.3)', 20, 0, 8)
        c.fillStyle = cor
        c.fill(fala(L, h, h * 0.45, lado, h * 0.34))
        semSombra(c)
        const tom = brilho(cor) > 0.5 ? 'rgba(20,30,60,.24)' : alfa(BR, 0.5)
        if (d === 0.8) for (let i = 0; i < 3; i++) disco(c, L * 0.5 + (i - 1) * h * 0.34, h / 2 - Math.max(0, Math.sin(t * 7 - i * 0.9)) * h * 0.13, h * 0.09, tom)
        else for (const [y, f] of [[0.34, 0.78], [0.62, 0.52]]) caixa(c, h * 0.34, h * y, (L - h * 0.68) * f, h * 0.11, 99, tom)
        c.restore()
      }
    },
  ),
  vivoCheia: 15,
})

// ---------- podcast ----------
/** A onda de um áudio, em barrinhas; `t` a faz mexer e `lido` é quanto já tocou. */
export function onda(c: C, x: number, y: number, w: number, h: number, n: number, t: number, cor: (f: number) => string, q = 11) {
  const nb = Math.max(4, Math.floor(w / q))
  for (let i = 0; i < nb; i++) {
    const f = i / nb
    const a = 0.16 + 0.84 * Math.abs(Math.sin(i * 0.61 + n) * Math.cos(i * 0.23 + n * 2) * (0.62 + 0.38 * Math.sin(t * (5 + acaso(i) * 5) + i)))
    const H = Math.max(q * 0.5, h * a * (0.55 + 0.45 * Math.sin(f * Math.PI)))
    c.fillStyle = cor(f)
    c.beginPath()
    c.roundRect(x + i * q, y - H / 2, q * 0.56, H, 9)
    c.fill()
  }
}
export const podcast = estilo({
  folga: [32, 42], vem: 'pula',
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [0, 0, 56 * X.e, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    const { destaque, extra } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = degrade(g, 0, 0, w, h, [mistura(q.cor, BR, 0.12), q.cor])
      g.fill(p)
      return
    }
    soSombra(g, (z) => z.fill(p), 'rgba(0,0,0,.55)', 38, 0, 16)
    g.save()
    g.clip(p)
    g.globalAlpha = X.k.opaco
    g.fillStyle = degrade(g, 0, 0, w * 0.4, h, [mistura(q.cor, extra, 0.22), q.cor, mistura(q.cor, PT, 0.25)])
    g.fillRect(0, 0, w, h)
    g.globalAlpha = 1
    mancha(g, w, 0, Math.max(w, h) * 0.6, destaque, 0.2)
    g.restore()
    g.strokeStyle = alfa(BR, 0.13)
    g.lineWidth = 2
    g.stroke(redondo(w - 2, h - 2, q.r - 1, 1, 1))
  },
  anda(c, X, w, h, q, t) {
    if (!grande(q)) return
    const { destaque, destaque2 } = X.k.cores
    const e = X.e
    const y = h - 48 * e
    // o botão de tocar e a onda
    disco(c, 58 * e, y, 19 * e, destaque)
    c.fillStyle = brilho(destaque) > 0.5 ? '#1c1326' : BR
    const u = chega(t * 2)
    c.fillRect(52.5 * e, y - 7 * e, 4 * e, 14 * e)
    c.fillRect(60 * e, y - 7 * e, 4 * e, 14 * e)
    const lido = 0.12 + ((t * 0.09) % 0.75)
    c.beginPath()
    c.rect(0, 0, 92 * e + (w - 134 * e) * u, h)
    c.clip()
    onda(c, 92 * e, y, w - 134 * e, 40 * e, X.n, t, (f) => (f < lido ? mistura(destaque, destaque2, f / 0.9) : alfa(X.c.tinta, 0.26)), 9 * e)
  },
  vivo: 12,
  fundo: tela(
    'circulo',
    (g, X, W, H) => {
      const { fundo, destaque, extra } = X.k.cores
      const n = Math.min(W, H)
      g.fillStyle = degrade(g, 0, 0, W, H, [mistura(fundo, extra, 0.28), fundo, mistura(fundo, PT, 0.35)])
      g.fillRect(0, 0, W, H)
      mancha(g, W / 2, H / 2, n * 0.8, destaque, 0.2)
      g.strokeStyle = alfa(BR, 0.05)
      g.lineWidth = 2
      for (let i = 1; i < 9; i++) {
        g.beginPath()
        g.arc(W / 2, H / 2, n * (0.44 + i * 0.075), 0, 7)
        g.stroke()
      }
    },
    (c, X, W, H, t) => {
      // as ondas em cima e embaixo
      const { destaque, destaque2, extra } = X.k.cores
      const h = H * (X.v ? 0.11 : 0.2)
      for (const [y, n] of [[H * (X.v ? 0.13 : 0.15), 1], [H * (X.v ? 0.87 : 0.85), 5]]) onda(c, W * 0.03, y, W * 0.95, h * chega(t), n, t, (f) => mistura(f < 0.5 ? destaque : destaque2, f < 0.5 ? destaque2 : extra, (f * 2) % 1), 22)
    },
  ),
  vivoCheia: 15,
})

// ---------- telejornal ----------
/** O globo de linhas que gira. */
function globo(c: C, x: number, y: number, R: number, cor: string, giro: number, lw = 2) {
  c.save()
  c.strokeStyle = cor
  c.lineWidth = lw
  c.beginPath()
  c.arc(x, y, R, 0, 7)
  for (let i = 0; i < 6; i++) {
    const a = ((i / 6) * Math.PI + giro) % Math.PI
    c.moveTo(x, y - R)
    c.ellipse(x, y, Math.abs(Math.cos(a)) * R, R, 0, -Math.PI / 2, Math.PI * 1.5)
  }
  for (const f of [-0.66, -0.34, 0, 0.34, 0.66]) {
    const r = Math.sqrt(1 - f * f) * R
    c.moveTo(x + r, y + f * R)
    c.ellipse(x, y + f * R, r, r * 0.12, 0, 0, 7)
  }
  c.stroke()
  c.restore()
}
const polido = (g: C, h: number, cor: string) => {
  const z = g.createLinearGradient(0, 0, 0, h)
  for (const [p, k] of [[0, mistura(cor, BR, 0.34)], [0.48, mistura(cor, BR, 0.1)], [0.5, cor], [1, mistura(cor, PT, 0.34)]] as const) z.addColorStop(p, k)
  return z
}
export const telejornal = estilo({
  folga: [24, 40], vem: 'corre', dura: 0.9,
  bordas: (X, o) => ((o.porte ?? 'grande') === 'fino' ? [0, 0, 0, 0] : [0, 0, 0, 20 * X.e]),
  corpo(g, X, w, h, q) {
    const { destaque, fundo } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = polido(g, h, q.cor)
      g.fillRect(0, 0, w, h)
      g.fillStyle = alfa(BR, 0.55)
      g.fillRect(0, 0, w, 1.6)
      return
    }
    soSombra(g, (z) => z.fillRect(0, 0, w, h), 'rgba(0,5,25,.6)', 30, 0, 12)
    g.save()
    g.beginPath()
    g.rect(0, 0, w, h)
    g.clip()
    g.fillStyle = polido(g, h, q.cor)
    g.fillRect(0, 0, w, h)
    if (q.porte !== 'fino') globo(g, w - h * 0.1, h * 0.62, Math.max(h * 0.8, 120), alfa(BR, 0.13), 0.4, 2)
    g.restore()
    const cor = q.cor === destaque ? fundo : destaque
    if (q.porte !== 'fino') {
      g.fillStyle = polido(g, h, cor)
      g.fillRect(0, 0, 20 * X.e, h)
      g.fillStyle = alfa(BR, 0.75)
      g.fillRect(20 * X.e, 0, 2.4, h)
    }
    g.fillStyle = cor
    g.fillRect(0, h - 6, w, 6)
    g.fillStyle = alfa(BR, 0.7)
    g.fillRect(0, 0, w, 1.8)
  },
  cobre(c, _X, w, h, _q, t) {
    const u = pr(t, 0.32, 0.55)
    if (u <= 0 || u >= 1) return
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    const x = -120 + (w + 240) * u
    c.transform(1, 0, -0.4, 1, h * 0.2, 0)
    c.fillStyle = degrade(c, x - 70, 0, x + 70, 0, [alfa(BR, 0), alfa(BR, 0.6), alfa(BR, 0)])
    c.fillRect(x - 70, 0, 140, h)
  },
  fundo: tela(
    'lados',
    (g, X, W, H) => {
      const { fundo, extra, destaque } = X.k.cores
      const n = Math.min(W, H)
      g.fillStyle = degrade(g, 0, 0, 0, H, [mistura(fundo, PT, 0.45), fundo, mistura(fundo, extra, 0.35)])
      g.fillRect(0, 0, W, H)
      mancha(g, W / 2, H * 0.42, n * 0.95, extra, 0.42)
      // as faixas de luz do estúdio
      for (let i = 0; i < 7; i++) {
        g.save()
        g.translate(W * acaso(i * 3.7), 0)
        g.transform(1, 0, -0.5, 1, 0, 0)
        const l = W * (0.02 + acaso(i) * 0.07)
        g.fillStyle = degrade(g, 0, 0, l, 0, [alfa(BR, 0), alfa(BR, 0.09), alfa(BR, 0)])
        g.fillRect(0, 0, l, H)
        g.restore()
      }
      const h = n * 0.085
      g.fillStyle = polido(g, h, fundo)
      g.save()
      g.translate(0, H - h * 1.5)
      g.fillRect(0, 0, W, h)
      g.fillStyle = polido(g, h, destaque)
      g.fillRect(0, 0, W * 0.2, h)
      g.fillStyle = alfa(BR, 0.7)
      g.fillRect(0, 0, W, 2)
      g.restore()
    },
    (c, _X, W, H, t) => {
      const n = Math.min(W, H)
      globo(c, W / 2, H * 0.47, n * 0.62, alfa(BR, 0.12 * chega(t)), t * 0.22, 3)
      // o letreiro que corre embaixo
      const h = n * 0.085
      c.save()
      c.beginPath()
      c.rect(W * 0.2, H - h * 1.5, W * 0.8, h)
      c.clip()
      for (let i = -1; i < 14; i++) caixa(c, W * 0.2 + ((i * 260 - t * 130) % 3640) + 200, H - h * 1.5 + h * 0.42, 60 + acaso(i) * 150, h * 0.16, 9, alfa(BR, 0.5))
      c.restore()
    },
  ),
  vivoCheia: 15,
})

// ---------- campeonato ----------
/** Os furinhos do tecido de uma camisa. */
function furinhos(g: C, w: number, h: number, cor: string) {
  g.fillStyle = cor
  g.beginPath()
  for (let b = 0, y = 5; y < h; y += 10, b++) for (let x = 5 + (b % 2) * 6; x < w; x += 12) g.rect(x, y, 2.6, 4.4)
  g.fill()
}
export const campeonato = estilo({
  folga: [40, 50], vem: 'bate',
  corpo(g, X, w, h, q) {
    const { destaque, extra, tinta } = X.k.cores
    const c = Math.min(grande(q) ? 30 : 16, h * 0.28)
    const p = (i: number, f = 1) => chanfro(w - i * 2, h - i * 2, [c * f, c * f, c * f, c * f], i, i)
    if (!ePlaca(q)) {
      soSombra(g, (z) => z.fill(p(0)), 'rgba(0,0,0,.45)', 8, 0, 4)
      g.fillStyle = q.cor
      g.fill(p(0))
      g.strokeStyle = alfa(brilho(q.cor) > 0.5 ? '#101a3a' : BR, 0.85)
      g.lineWidth = 2.6
      g.stroke(p(4, 0.8))
      return
    }
    const borda = q.cor === destaque ? tinta : destaque
    soSombra(g, (z) => z.fill(p(0)), 'rgba(0,0,0,.55)', 30, 0, 13)
    const b = q.porte === 'grande' ? 9 : 6
    g.fillStyle = borda
    g.fill(p(0))
    g.fillStyle = q.cor === extra ? '#101a3a' : extra
    g.fill(p(b, 0.9))
    g.save()
    g.clip(p(b + 4, 0.86))
    g.fillStyle = degrade(g, 0, 0, 0, h, [mistura(q.cor, BR, 0.07), q.cor, mistura(q.cor, PT, 0.16)])
    g.fillRect(0, 0, w, h)
    furinhos(g, w, h, alfa(PT, 0.17))
    g.restore()
    porDentro(g, p(b + 4, 0.86), 'rgba(0,0,0,.4)', 12, 0, 4)
  },
  fundo: tela('lados', (g, X, W, H) => {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const n = Math.min(W, H)
    g.fillStyle = degrade(g, 0, 0, 0, H, [mistura(fundo, BR, 0.08), fundo, mistura(fundo, PT, 0.3)])
    g.fillRect(0, 0, W, H)
    furinhos(g, W, H, alfa(PT, 0.16))
    // as listras da manga, nas pontas
    for (const s of [1, -1]) {
      g.save()
      g.translate(s > 0 ? 0 : W, 0)
      g.scale(s, 1)
      ;[[0.0, 0.07, destaque], [0.085, 0.035, extra], [0.135, 0.07, destaque2]].forEach(([a, l, cor]) => {
        g.fillStyle = cor as string
        g.fillRect(n * (a as number), 0, n * (l as number), H)
        g.fillStyle = 'rgba(0,0,0,.14)'
        g.fillRect(n * ((a as number) + (l as number) * 0.86), 0, n * (l as number) * 0.14, H)
      })
      g.restore()
    }
    // os refletores
    for (const x of [0.3, 0.7]) mancha(g, W * x, -H * 0.02, n * 0.7, BR, 0.24)
    // as estrelas dos títulos
    const e = n * 0.035
    for (let i = -2; i <= 2; i++) {
      g.save()
      g.translate(W / 2 + i * e * 2.8, H * (X.v ? 0.24 : 0.17) + Math.abs(i) * e * 0.4)
      g.fillStyle = destaque
      g.beginPath()
      for (let k = 0; k < 10; k++) {
        const [a, r] = [-1.57 + (k * Math.PI) / 5, k % 2 ? e * 0.42 : e * (i ? 0.92 : 1.25)]
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      g.fill()
      g.restore()
    }
  }),
})

// ---------- mapa ----------
/** Um pedaço de cidade: quadras, avenidas, um rio e um parque. */
function cidade(g: C, w: number, h: number, X: Ctx, n: number, q = 86) {
  const { fundo, destaque2, extra } = X.k.cores
  g.fillStyle = mistura(fundo, '#8a8674', 0.07)
  g.fillRect(0, 0, w, h)
  g.save()
  g.translate(w / 2, h / 2)
  g.rotate(-0.24)
  const R = Math.hypot(w, h) / 2 + q
  g.fillStyle = mistura(destaque2, fundo, 0.62)
  for (let i = 0; i < Math.max(2, (w * h) / 420000); i++) {
    g.beginPath()
    g.roundRect(Math.round((treme(n + i * 3) * w * 0.5) / q) * q, Math.round((treme(n + i * 7) * h * 0.5) / q) * q, q * 2, q * (1 + Math.round(acaso(n + i))), 12)
    g.fill()
  }
  g.strokeStyle = mistura(extra, fundo, 0.25)
  g.lineWidth = q * 0.62
  g.lineJoin = 'round'
  g.beginPath()
  for (let a = -R; a <= R; a += q) g.lineTo(a, h * 0.3 + Math.sin(a / 240 + n) * q * 0.9)
  g.stroke()
  // as ruas: brancas, com um fio em volta
  for (const [cor, soma] of [[mistura(fundo, '#7a745e', 0.3), 3], [BR, 0]] as const) {
    g.strokeStyle = cor
    for (let a = -R, i = 0; a < R; a += q, i++) {
      g.lineWidth = (i % 4 === 0 ? 17 : 7) + soma
      g.beginPath()
      g.moveTo(a, -R)
      g.lineTo(a, R)
      g.moveTo(-R, a)
      g.lineTo(R, a)
      g.stroke()
    }
  }
  g.strokeStyle = mistura('#f6c84c', fundo, 0.25)
  g.lineWidth = 20
  g.beginPath()
  g.moveTo(-R, R * 0.5)
  g.bezierCurveTo(-w * 0.2, h * 0.1, w * 0.1, -h * 0.05, R, -R * 0.42)
  g.stroke()
  g.restore()
}
/** O alfinete do mapa, com a ponta em (0, 0). */
export function alfinete(c: C, r: number, cor: string) {
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(-r * 0.3, -r * 1.1, -r, -r * 1.5, -r, -r * 2.3)
  c.arc(0, -r * 2.3, r, Math.PI, 0)
  c.bezierCurveTo(r, -r * 1.5, r * 0.3, -r * 1.1, 0, 0)
  c.fillStyle = degrade(c, -r, -r * 3.3, r, 0, [mistura(cor, BR, 0.25), cor, mistura(cor, PT, 0.2)])
  c.fill()
  disco(c, 0, -r * 2.3, r * 0.4, BR)
}
export const mapa = estilo({
  folga: [32, 42], vem: 'sobe', dura: 0.95,
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [0, 58 * X.e, 0, 0] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const p = redondo(w, h, q.r)
    soSombra(g, (z) => z.fill(p), 'rgba(30,40,40,.45)', ePlaca(q) ? 30 : 8, 0, ePlaca(q) ? 12 : 3)
    g.fillStyle = q.cor
    g.fill(p)
    if (!ePlaca(q)) return
    if (q.porte !== 'fino' && q.cor === X.k.cores.fundo) {
      // o mapa aparece do lado direito e some por baixo do texto
      g.save()
      g.clip(p)
      cidade(g, w, h, X, X.n, 62)
      const z = g.createLinearGradient(0, 0, w, 0)
      z.addColorStop(grande(q) ? 0.52 : 0.6, alfa(q.cor, 0.95))
      z.addColorStop(1, alfa(q.cor, grande(q) ? 0.1 : 0.5))
      g.fillStyle = z
      g.fillRect(0, 0, w, h)
      g.restore()
    }
    g.strokeStyle = BR
    g.lineWidth = q.porte === 'grande' ? 7 : 5
    g.stroke(p)
  },
  // o alfinete cai no canto
  cobre(c, X, w, h, q, t) {
    if (!grande(q)) return
    const u = pr(t, 0.45, 0.45)
    if (u <= 0) return
    const e = X.e
    const [x, y] = [w - 46 * e, h * 0.62]
    const k = u < 0.7 ? (u / 0.7) ** 2 : 1 - Math.sin(((u - 0.7) / 0.3) * Math.PI) * 0.06
    c.save()
    c.translate(x, y)
    c.scale(1, 0.4)
    disco(c, 0, 0, 15 * e * k, 'rgba(0,0,0,.35)')
    c.restore()
    c.translate(x, y - (1 - k) * (h + 120))
    alfinete(c, 24 * e, X.k.cores.destaque)
  },
  fundo: tela(
    'circulo',
    (g, X, W, H) => {
      cidade(g, W, H, X, 7, 120)
      const { fundo } = X.k.cores
      mancha(g, W / 2, H / 2, Math.min(W, H) * 0.95, mistura(fundo, BR, 0.5), 0.98)
      mancha(g, W / 2, H / 2, Math.min(W, H) * 0.7, mistura(fundo, BR, 0.5), 0.9)
    },
    (c, X, W, H, t) => {
      const n = Math.min(W, H)
      const { destaque, extra } = X.k.cores
      const cor = mistura(extra, '#1a56c4', 0.7)
      const ps: [number, number][] = X.v
        ? [[W * 0.14, H * 0.84], [W * 0.14, H * 0.76], [W * 0.86, H * 0.76], [W * 0.9, H * 0.6], [W * 0.92, H * 0.3], [W * 0.84, H * 0.2]]
        : [[W * 0.1, H * 0.84], [W * 0.3, H * 0.88], [W * 0.62, H * 0.86], [W * 0.88, H * 0.74], [W * 0.91, H * 0.4], [W * 0.86, H * 0.25]]
      c.lineJoin = c.lineCap = 'round'
      const u = vai(pr(t, 0.4, 1.1))
      for (const [l, k] of [[n * 0.026, BR], [n * 0.016, cor]] as const) {
        c.strokeStyle = k
        c.lineWidth = l
        linhaAte(c, ps, u)
        c.stroke()
      }
      disco(c, ...ps[0], n * 0.022, BR)
      disco(c, ...ps[0], n * 0.013, cor)
      const q = pr(t, 1.35, 0.35)
      if (q > 0) {
        c.translate(ps[5][0], ps[5][1] - (1 - chega(q)) * n * 0.4)
        c.globalAlpha *= cl(q * 4)
        alfinete(c, n * 0.045, destaque)
      }
    },
  ),
})

// ---------- planilha ----------
export const planilha = estilo({
  folga: [30, 40], vem: 'abre', dura: 0.7,
  bordas: (X, o) => ((o.porte ?? 'grande') === 'grande' ? [34 * X.e, 0, 0, 38 * X.e] : [0, 0, 0, 0]),
  corpo(g, X, w, h, q) {
    const { extra, tinta } = X.k.cores
    if (!ePlaca(q)) {
      g.fillStyle = q.cor
      g.fillRect(0, 0, w, h)
      return
    }
    soSombra(g, (z) => z.fillRect(0, 0, w, h), 'rgba(10,40,25,.42)', 28, 0, 11)
    g.fillStyle = q.cor
    g.fillRect(0, 0, w, h)
    const linha = alfa(brilho(q.cor) > 0.4 ? '#30463a' : BR, 0.16)
    if (grande(q)) {
      const [a, b] = [38 * X.e, 34 * X.e]
      const [cw, ch] = [118 * X.e, 45 * X.e]
      g.fillStyle = mistura(q.cor, extra, 0.42)
      g.fillRect(0, 0, w, b)
      g.fillRect(0, 0, a, h)
      g.strokeStyle = linha
      g.lineWidth = 1.6
      g.beginPath()
      for (let x = a, i = 0; x < w; x += cw, i++) {
        g.moveTo(x, 0)
        g.lineTo(x, h)
        if (x + cw * 0.4 < w) letreiro(g, X, 'ABCDEFGH'[i], x + Math.min(cw, w - x) / 2, b / 2, 19 * X.e, X.c.suave, { al: 'centro', peso: 500 })
      }
      for (let y = b, i = 1; y < h; y += ch, i++) {
        g.moveTo(0, y)
        g.lineTo(w, y)
        if (y + ch * 0.6 < h) letreiro(g, X, String(i), a / 2, y + Math.min(ch, h - y) / 2, 19 * X.e, X.c.suave, { al: 'centro', peso: 500 })
      }
      g.stroke()
    }
    g.strokeStyle = alfa(tinta, 0.3)
    g.lineWidth = 1.6
    g.strokeRect(0.8, 0.8, w - 1.6, h - 1.6)
  },
  // a seleção verde com a alça
  cobre(c, X, w, h, q, t) {
    const [x, y] = grande(q) ? [38 * X.e, 34 * X.e] : [0, 0]
    const u = freia(pr(t, 0.24, 0.42))
    if (u <= 0) return
    const [W, H] = [(w - x) * u, (h - y) * u]
    const cor = q.cor === X.k.cores.destaque ? X.k.cores.tinta : X.k.cores.destaque
    c.strokeStyle = cor
    c.lineWidth = grande(q) ? 5 : 3.6
    c.strokeRect(x, y, W, H)
    caixa(c, x + W - 8, y + H - 8, 16, 16, 0, BR)
    caixa(c, x + W - 6, y + H - 6, 12, 12, 0, cor)
  },
  fundo: tela(
    'cortina',
    (g, X, W, H) => {
      const { fundo, extra, destaque } = X.k.cores
      const [a, b, cw, ch] = [70, 56, X.v ? 184 : 214, 66]
      g.fillStyle = fundo
      g.fillRect(0, 0, W, H)
      // algumas células pintadas
      for (let i = 0; i * cw < W; i++) for (let j = 0; j * ch < H; j++) {
        const z = acaso(i * 7.1 + j * 3.3)
        const meio = Math.abs((b + (j + 0.5) * ch) / H - 0.5) < 0.24
        if (!meio && z > 0.66) {
          g.fillStyle = mistura(fundo, z > 0.86 ? destaque : extra, z > 0.86 ? 0.3 : 0.55)
          g.fillRect(a + i * cw, b + j * ch, cw, ch)
        }
      }
      g.fillStyle = mistura(fundo, extra, 0.5)
      g.fillRect(0, 0, W, b)
      g.fillRect(0, 0, a, H)
      g.strokeStyle = alfa('#30463a', 0.2)
      g.lineWidth = 2
      g.beginPath()
      for (let x = a, i = 0; x < W; x += cw, i++) {
        g.moveTo(x, 0)
        g.lineTo(x, H)
        letreiro(g, X, 'ABCDEFGHIJ'[i], x + cw / 2, b / 2, 30, X.c.suave, { al: 'centro', peso: 500 })
      }
      for (let y = b, i = 1; y < H; y += ch, i++) {
        g.moveTo(0, y)
        g.lineTo(W, y)
        letreiro(g, X, String(i), a / 2, y + ch / 2, 28, X.c.suave, { al: 'centro', peso: 500 })
      }
      g.stroke()
    },
    (c, X, _W, H, t) => {
      const u = freia(pr(t, 0.45, 0.6))
      if (u <= 0) return
      const [cw, ch] = [X.v ? 184 : 214, 66]
      const [i0, n] = X.v ? [0, 5] : [1, 6]
      const j0 = Math.round((H * (X.v ? 0.36 : 0.26) - 56) / ch)
      const m = Math.round((H * (X.v ? 0.28 : 0.48)) / ch)
      const [x, y, w, h] = [70 + i0 * cw, 56 + j0 * ch, cw * n * u, ch * m * u]
      caixa(c, x, y, w, h, 0, X.k.cores.fundo)
      caixa(c, x, y, w, h, 0, alfa(X.k.cores.destaque, 0.06))
      c.strokeStyle = X.k.cores.destaque
      c.lineWidth = 8
      c.strokeRect(x, y, w, h)
      caixa(c, x + w - 13, y + h - 13, 26, 26, 0, BR)
      caixa(c, x + w - 9, y + h - 9, 18, 18, 0, X.k.cores.destaque)
    },
  ),
})
