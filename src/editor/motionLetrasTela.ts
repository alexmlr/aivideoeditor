// Os Letterings das telas.
import { letrasDe } from '../core/escritas'
import { alfa, brilho, mistura, sobreCor, type LetraKit } from '../core/kits'
import { acaso, caixa, chega, cl, degrade, disco, freia, linhaAte, mola, pr, riscar, treme, vai, type C } from './motionBase'
import { fixa, semSombra, sombra, type Ctx } from './motionEscrita'
import { dentroDe, esculpe, fala, letreiro, listradas, soSombra } from './motionEstilo'
import { aba, alfinete, cota, onda } from './motionEstiloTela'
import { cartao, peca, titulo, type Peca, type Som } from './motionPecas'
import { cadencia, comLetra, emPecas, emVolume, larguraLet, soletra } from './motionSoletra'

type Lets = Partial<Record<LetraKit, (X: Ctx, s: string) => Peca>>
const BR = '#ffffff'
const PT = '#000000'

// ---------- a palavra virada em quadradinhos ----------
/** Lê a palavra numa grade de `lin` linhas: devolve, para cada casa, quanto dela está coberta (0 a 1). */
function emGrade(s: string, font: string, cap: number, lin: number, esp = 0) {
  const cv = document.createElement('canvas')
  const z = cv.getContext('2d', { willReadFrequently: true })!
  const q = 4
  const k = (lin * q) / cap
  comLetra(z, font, esp)
  const w = z.measureText(s).width
  const nx = Math.ceil((w * k) / q) + 1
  // (duas linhas a mais em cima e uma embaixo, para os acentos e a cedilha)
  const [topo, pe] = [Math.ceil(lin * 0.42), Math.ceil(lin * 0.3)]
  const ny = lin + topo + pe
  cv.width = nx * q
  cv.height = ny * q
  const c = cv.getContext('2d', { willReadFrequently: true })!
  c.scale(k, k)
  comLetra(c, font, esp)
  c.fillStyle = PT
  c.fillText(s, 0, cap + (topo * q) / k)
  const d = c.getImageData(0, 0, cv.width, cv.height).data
  const m = new Float32Array(nx * ny)
  for (let a = 0; a < nx; a++)
    for (let b = 0; b < ny; b++) {
      let t = 0
      for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) t += d[((b * q + j) * cv.width + a * q + i) * 4 + 3]
      m[b * nx + a] = t / (q * q * 255)
    }
  return { m, nx, ny, topo }
}

export const LETRAS_TELA: Lets = {
  glitch(X, s) {
    const { destaque, destaque2, fundo, tinta } = X.k.cores
    const claro = brilho(fundo) > 0.3 ? fundo : tinta
    const p = emVolume(X, s, { vem: 'junto', px: 214, fora: 60, L: 0.34 }, (g, esc, m) => {
      const d = m.px * 0.035
      g.fillStyle = destaque2
      g.translate(-d, d * 0.5)
      esc(g)
      g.fillStyle = destaque
      g.translate(d * 2, 0)
      esc(g)
      g.translate(-d, -d * 0.5)
      g.strokeStyle = '#0a0a0a'
      g.lineWidth = m.px * 0.09
      esc(g, true)
      g.fillStyle = claro
      esc(g)
      dentroDe(g, esc, (z) => {
        z.fillStyle = alfa(PT, 0.12)
        for (let y = -m.px; y < m.px * 0.4; y += 7) z.fillRect(-m.px, y, m.w + m.px * 2, 2.6)
      })
    })
    // as fatias que escapam: muito na chegada e, depois, um espasmo de vez em quando
    return {
      ...p, fim: 0.75,
      des(c, x, y, t) {
        const q = Math.floor(t * 15)
        const f = t < 0.6 ? 1 - t / 0.75 : acaso(Math.floor(t * 1.6)) > 0.45 && (t * 1.6) % 1 < 0.2 ? 0.42 : 0
        if (!f) return p.des(c, x, y, t)
        const n = 8
        for (let i = 0; i < n; i++) {
          c.save()
          c.beginPath()
          c.rect(x - 200, y + (p.h * i) / n - (i ? 0 : 60), p.w + 400, p.h / n + (i === n - 1 ? 60 : 0.6))
          c.clip()
          p.des(c, x + (acaso(q * 3.3 + i) > 0.45 ? treme(q * 2.1 + i * 5) * 130 * f : 0), y, t)
          c.restore()
        }
        for (let i = 0; i < 4; i++) {
          if (acaso(q + i * 9) > f + 0.25) continue
          caixa(c, x + acaso(q * 3 + i) * p.w, y + acaso(q * 5 + i) * p.h, 30 + acaso(i + q) * 150, 6 + acaso(i * 3 + q) * 16, 0, [destaque, destaque2, claro][i % 3])
        }
      },
      sons: [[0.02, 'digita', 0.8], [0.16, 'tique', 1.3], [0.3, 'bate']],
    }
  },
  fitavhs: (X, s) =>
    emVolume(X, s, { vem: 'acende', px: 216, fora: 50, passo: 0.02, cima(c, t, k, m) {
      // o risco que atravessa
      const y = ((t * 0.55) % 1.6) * m.cap * 1.5 - m.cap * 0.2
      c.globalAlpha *= 0.55 * k
      for (let i = 0; i < 14; i++) caixa(c, acaso(Math.floor(t * 12) + i) * m.w, y + treme(i) * m.cap * 0.08, 10 + acaso(i * 3) * m.w * 0.12, 3, 0, BR)
    } }, (g, esc, m) => {
      const d = m.px * 0.045
      sombra(g, 'rgba(0,0,30,.6)', 26, 0, 8)
      g.globalCompositeOperation = 'source-over'
      g.fillStyle = '#ff2d55'
      g.translate(-d, 0)
      esc(g)
      semSombra(g)
      g.globalCompositeOperation = 'lighter'
      g.fillStyle = '#19e3ff'
      g.translate(d * 2, 0)
      esc(g)
      g.globalCompositeOperation = 'source-over'
      g.fillStyle = X.k.cores.tinta
      g.translate(-d, 0)
      esc(g)
      dentroDe(g, esc, (z) => {
        z.fillStyle = 'rgba(10,20,120,.2)'
        for (let y = -m.px; y < m.px * 0.4; y += 9) z.fillRect(-m.px, y, m.w + m.px * 2, 3.4)
      })
    }),
  // letras de pixel com volume, em degraus
  pixel(X, s) {
    const { destaque, fundo } = X.k.cores
    const { B, ls } = soletra(X, s, 148 * X.e, larguraLet(X))
    const u = Math.max(3, Math.round(B.px / 24))
    const h = B.cap * 1.9
    const passo = cadencia(ls.length, 0.07)
    return peca(B.w + u * 3, h, 0.05 + passo * ls.length + 0.42, (c, x, y, t) => {
      comLetra(c, B.font, B.esp)
      const yb = y + (h + B.cap) / 2 - B.sobe
      ls.forEach((l, i) => {
        const k = pr(t, 0.04 + i * passo, 0.42)
        if (k <= 0) return
        // sobe e desce em passos inteiros, como num jogo
        const dy = -Math.round((Math.sin(Math.min(1, k * 1.15) * Math.PI) * B.cap * 0.7) / u) * u
        const X0 = x + l.x
        c.fillStyle = mistura(fundo, PT, 0.55)
        for (const [a, b] of [[-u, 0], [u, 0], [0, -u], [0, u], [-u, -u], [u, -u], [-u, u], [u, u], [0, u * 2], [u, u * 2], [-u, u * 2], [0, u * 3], [u * 2, u * 2]]) c.fillText(l.s, X0 + a, yb + dy + b)
        c.fillStyle = mistura(destaque, '#7a2a00', 0.45)
        c.fillText(l.s, X0, yb + dy + u)
        c.save()
        c.beginPath()
        c.rect(X0 - u * 2, yb + dy - B.px * 1.5, l.w + u * 4, B.px * 1.5 - B.cap * 0.5)
        c.clip()
        c.fillStyle = mistura(destaque, BR, 0.55)
        c.fillText(l.s, X0, yb + dy)
        c.restore()
        c.save()
        c.beginPath()
        c.rect(X0 - u * 2, yb + dy - B.cap * 0.5, l.w + u * 4, B.px)
        c.clip()
        c.fillStyle = destaque
        c.fillText(l.s, X0, yb + dy)
        c.restore()
      })
    }, ls.map((_, i): Som => [0.04 + i * passo, 'item', 0.8 + i * 0.06]))
  },
  // a palavra desenhada com caracteres, que se acertam
  ascii(X, s) {
    const { B, ls, w } = soletra(X, s, 230 * X.e, larguraLet(X), { esp: 0.04, peso: 700 })
    const pal = ls.map((l) => l.s).join('')
    const lin = 11
    const q = B.cap / lin
    const lw = q * 0.72
    let g: ReturnType<typeof emGrade> | null = null
    const { destaque, fundo } = X.k.cores
    const RAMPA = ['.', ':', '+', '#', '@']
    return peca(w, B.cap * 1.75, 1.25, (c, x, y, t) => {
      g ??= emGrade(pal, B.font, B.cap, lin, B.esp)
      const y0 = y + (B.cap * 1.75 - B.cap) / 2 - B.sobe - g.topo * q
      c.save()
      // o escuro atrás, para ler em qualquer vídeo
      c.globalAlpha *= chega(pr(t, 0, 0.3))
      caixa(c, x - 26, y - 6, w + 52, B.cap * 1.75 + 12, 10, alfa(fundo, 0.86))
      c.font = '700 ' + q * 1.24 + 'px "JetBrains Mono","Geist Mono",monospace'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      sombra(c, alfa(destaque, 0.85), q * 0.8)
      const T = Math.floor(t * 15)
      for (let b = 0; b < g.ny; b++)
        for (let a = 0; a * lw < w + lw; a++) {
          const v = g.m[b * g.nx + Math.min(g.nx - 1, Math.floor((a * lw) / q + 0.4))]
          if (!(v > 0.16)) continue
          const d = 0.12 + acaso(a * 3 + b * 7) * 0.55 + (a / (w / lw)) * 0.4
          if (t < d) continue
          const solto = t < d + 0.2
          c.fillStyle = solto ? BR : v > 0.8 ? mistura(destaque, BR, 0.35) : destaque
          c.fillText(solto ? '01<>{}#%&$'[Math.floor(acaso(a + b * 5 + T) * 10)] : RAMPA[Math.min(4, Math.floor(v * 5))], x + a * lw + lw / 2, y0 + b * q + q / 2)
        }
      c.restore()
    }, Array.from({ length: 9 }, (_, i): Som => [0.1 + i * 0.1, 'digita', 0.9 + acaso(i) * 0.4]))
  },
  // o painel em que a palavra passa e para
  led(X, s) {
    const { B, ls, w } = soletra(X, s, 176 * X.e, larguraLet(X) - 90, { esp: 0.06, peso: 900 })
    const pal = ls.map((l) => l.s).join('')
    const lin = 13
    const q = B.cap / lin
    const nx = Math.ceil(w / q) + 6
    const [W, H] = [nx * q, B.cap * 1.92]
    const ny = Math.floor(H / q)
    let g: ReturnType<typeof emGrade> | null = null
    const { destaque, fundo } = X.k.cores
    const p = peca(W, ny * q, 1.1, (c, x, y, t) => {
      g ??= emGrade(pal, B.font, B.cap, lin, B.esp)
      const corre = Math.round((1 - freia(pr(t, 0.1, 0.95))) * nx)
      const y0 = Math.round((ny - lin) / 2 - B.sobe / q) - g.topo
      c.save()
      c.fillStyle = mistura(fundo, destaque, 0.13)
      c.beginPath()
      const luz: [number, number][] = []
      for (let a = 0; a < nx; a++)
        for (let b = 0; b < ny; b++) {
          const [i, j] = [a - 3 - corre, b - y0]
          const v = i >= 0 && i < g.nx && j >= 0 && j < g.ny ? g.m[j * g.nx + i] : 0
          const [cx, cy] = [x + a * q + q / 2, y + b * q + q / 2]
          if (v > 0.42) luz.push([cx, cy])
          else {
            c.moveTo(cx + q * 0.34, cy)
            c.arc(cx, cy, q * 0.34, 0, 7)
          }
        }
      c.fill()
      c.fillStyle = mistura(destaque, BR, 0.2)
      sombra(c, destaque, q * 1.1)
      c.beginPath()
      for (const [a, b] of luz) {
        c.moveTo(a + q * 0.43, b)
        c.arc(a, b, q * 0.43, 0, 7)
      }
      c.fill()
      c.fill()
      c.restore()
    }, Array.from({ length: 10 }, (_, i): Som => [0.1 + i * 0.07, 'tique', 1 + (i % 2) * 0.2]))
    return cartao(X, p, { d: 0, porte: 'medio', pad: [22 * X.e, 24 * X.e] })
  },
  // o painel do aeroporto: cada letra vira até chegar na certa
  flap(X, s) {
    const { fundo, tinta, destaque } = X.k.cores
    const LT = 'ABCDEFGHIJKLMNOPRSTUVXZ0123456789'
    const p = emPecas(X, s, { px: 150, vao: 0.05, pad: 0.13, alto: 1.78, igual: true, min: 0.62, passo: 0.07, L: 0.75, som: letrasDe(s).flatMap((_, i): Som[] => [[0.04 + i * 0.06, 'item', 0.9 + (i % 3) * 0.1], [0.4 + i * 0.06, 'tique', 1.1]]) }, (c, l, m) => {
      const [w, h] = [m.lw, m.h]
      const n = 5
      const v = m.u * n
      const passo = Math.min(n - 1, Math.floor(v))
      const f = m.u >= 1 ? 1 : v - passo
      const qual = (i: number) => (i >= n - 1 ? l.s : i < 0 ? '' : LT[Math.floor(acaso(m.i * 7 + i * 3.7) * LT.length)])
      const meia = (z: string, cima: boolean, esc = 1) => {
        c.save()
        c.scale(1, esc)
        c.beginPath()
        c.rect(-w, cima ? -h : 0, w * 2, h)
        c.clip()
        aba(c, -w / 2, -h / 2, w, h, fundo, 8)
        c.fillStyle = m.i ? tinta : destaque
        const lw = c.measureText(z).width
        c.fillText(z, -Math.min(lw, w) / 2, m.cap / 2, w)
        c.fillStyle = 'rgba(0,0,0,.8)'
        c.fillRect(-w / 2, -1.6, w, 3.2)
        c.restore()
      }
      c.save()
      sombra(c, 'rgba(0,0,0,.5)', 16, 0, 7)
      caixa(c, -w / 2, -h / 2, w, h, 8, mistura(fundo, PT, 0.4))
      c.restore()
      const [a, b] = [qual(passo - 1), qual(passo)]
      if (f >= 1) {
        meia(b, true)
        meia(b, false)
      } else {
        // a metade de cima cai; a de baixo aparece
        meia(b, true)
        meia(a, false)
        if (f < 0.5) meia(a, true, Math.max(0.02, Math.cos(f * Math.PI)))
        else meia(b, false, Math.max(0.02, -Math.cos(f * Math.PI)))
      }
    })
    return p
  },
  // a palavra em construção: guias, contorno, hachura e a cota
  planta(X, s) {
    const { B, ls, w } = soletra(X, s, 182 * X.e, larguraLet(X) - 120, { esp: 0.03 })
    const pal = ls.map((l) => l.s).join('')
    const { destaque, extra } = X.k.cores
    const h = B.cap * 1.5 + 46 * X.e
    const p = peca(w, h, 1.5, (c, x, y, t) => {
      const yb = y + B.cap * 1.18 - B.sobe
      const u = vai(pr(t, 0.15, 0.55))
      c.save()
      c.strokeStyle = alfa(BR, 0.5)
      c.lineWidth = 1.5
      c.setLineDash([14, 6, 3, 6])
      c.beginPath()
      for (const yy of [yb, yb - B.cap]) {
        c.moveTo(x - 24, yy)
        c.lineTo(x - 24 + (w + 48) * u, yy)
      }
      c.stroke()
      c.setLineDash([])
      comLetra(c, B.font, B.esp)
      c.lineJoin = 'round'
      const k = vai(pr(t, 0.4, 0.7))
      if (k > 0) {
        c.save()
        c.beginPath()
        c.rect(x - 30, y - 40, (w + 60) * k, h + 80)
        c.clip()
        dentroDe(c, (z) => {
          comLetra(z, B.font, B.esp)
          z.fillText(pal, x, yb)
        }, (z) => listradas(z, x - 20, y - 20, w + 40, h + 20, 13, alfa(destaque, 0.75), 0.2, 1))
        c.strokeStyle = BR
        c.lineWidth = 3.4
        riscar(c, pal, x, yb)
        c.restore()
      }
      const a = pr(t, 1.05, 0.4)
      if (a > 0) {
        c.globalAlpha *= a
        cota(c, X, x, y + h - 14 * X.e, w, extra, fixa(X, 'medida', String(Math.round(w))))
      }
      c.restore()
    }, [[0.15, 'marca'], [0.4, 'digita'], [0.7, 'digita', 1.1], [1.05, 'tique']])
    return cartao(X, p, { d: 0, porte: 'medio', pad: [22 * X.e, 44 * X.e] })
  },
  // prata com um reflexo que passa e a linha de luz embaixo
  brilho(X, s) {
    const { destaque, extra } = X.k.cores
    return emVolume(X, s, {
      vem: 'sobe', px: 206, fora: 70, passo: 0.04, som: [[0.04, 'entra'], [0.7, 'certo', 1.2]],
      baixo(c, t, _k, m) {
        const u = freia(pr(t, 0.35, 0.8))
        if (u <= 0) return
        const y = m.cap * 1.3
        const W = m.w * u
        c.save()
        c.translate(m.w / 2, y)
        c.scale(1, 0.09)
        const g = c.createRadialGradient(0, 0, 0, 0, 0, W * 0.5)
        g.addColorStop(0, alfa(destaque, 0.95))
        g.addColorStop(1, alfa(destaque, 0))
        c.fillStyle = g
        c.fillRect(-W / 2, -W / 2, W, W)
        c.restore()
        c.fillStyle = degrade(c, m.w / 2 - W / 2, 0, m.w / 2 + W / 2, 0, [alfa(extra, 0), extra, BR, destaque, alfa(destaque, 0)])
        c.fillRect(m.w / 2 - W / 2, y - 1.6, W, 3.4)
      },
    }, (g, esc, m) => {
      g.fillStyle = '#0b0b10'
      sombra(g, 'rgba(6,6,14,.9)', 40, 0, 4)
      esc(g)
      esc(g)
      sombra(g, alfa(destaque, 0.55), 34, 0, 0)
      esc(g)
      semSombra(g)
      g.fillStyle = degrade(g, 0, -m.cap * 1.05, 0, m.px * 0.06, [BR, '#f2f2fa', '#a9a9bd', '#6f6f88'])
      esc(g)
      esculpe(g, esc, alfa(BR, 0.95), m.px * 0.01, 0, m.px * 0.012)
      dentroDe(g, esc, (z) => {
        z.fillStyle = degrade(z, m.w * 0.3, -m.cap, m.w * 0.72, 0, [alfa(BR, 0), alfa(BR, 0.95), alfa(BR, 0)])
        z.fillRect(-m.px, -m.px * 1.5, m.w + m.px * 2, m.px * 2.4)
      })
    })
  },
  // letras levantadas da própria placa
  relevo(X, s) {
    const { fundo, destaque } = X.k.cores
    const p = emVolume(X, s, { vem: 'pula', px: 150, larg: larguraLet(X) - 170, fora: 40, alto: 1.35, d: 0.22 }, (g, esc, m) => {
      const f = (z: C) => {
        z.lineWidth = m.px * 0.035
        esc(z, true)
        esc(z)
      }
      g.fillStyle = fundo
      soSombra(g, f, alfa('#3a4a6a', 0.6), 14, 7, 8)
      soSombra(g, f, BR, 14, -7, -7)
      g.fillStyle = degrade(g, 0, -m.cap, 0, 0, [mistura(destaque, BR, 0.25), destaque])
      f(g)
      esculpe(g, f, alfa(BR, 0.6), 4, 2, 3)
      esculpe(g, f, alfa(mistura(destaque, PT, 0.6), 0.55), 5, -1, -3)
    })
    return cartao(X, p, { d: 0, pad: [30 * X.e, 56 * X.e], al: 'centro' })
  },
  // alguém está digitando… e a palavra chega
  fala(X, s) {
    const { fundo, destaque2 } = X.k.cores
    const p = titulo(X, s, { d: 0.66, px: 122 * X.e, larg: larguraLet(X) - 130, linhas: 1, min: 0.3, ent: 'mola' })!
    const [w, h] = [p.w + 92 * X.e, p.h + 44 * X.e]
    return peca(w, h + 14, 1.2, (c, x, y, t) => {
      const u = mola(pr(t, 0, 0.4), 1.7)
      if (u <= 0) return
      // o balão começa pequeno, com os três pontinhos, e cresce
      const k = vai(pr(t, 0.52, 0.26))
      const [W, H] = [190 * X.e + (w - 190 * X.e) * k, 104 * X.e + (h - 104 * X.e) * k]
      c.save()
      c.translate(x, y + h)
      c.scale(u, u)
      c.translate(0, -H)
      const b = fala(W, H, 44 * X.e, 'esq', 40 * X.e)
      sombra(c, 'rgba(10,20,50,.45)', 30, 0, 12)
      c.fillStyle = degrade(c, 0, 0, 0, H, [mistura(fundo, BR, 0.17), fundo])
      c.fill(b)
      semSombra(c)
      if (k < 0.4) for (let i = 0; i < 3; i++) disco(c, W / 2 + (i - 1) * 38 * X.e, H / 2 - Math.max(0, Math.sin(t * 13 - i * 0.9)) * 15 * X.e, 12 * X.e, alfa(sobreCor(fundo), 0.9 * (1 - k * 2.5)))
      c.restore()
      p.des(c, x + 46 * X.e, y + 22 * X.e, t)
      const r = pr(t, 0.95, 0.25)
      if (r > 0) {
        // os dois risquinhos de lida
        c.strokeStyle = destaque2
        c.lineWidth = 4 * X.e
        c.lineCap = c.lineJoin = 'round'
        for (const d of [0, 11 * X.e]) {
          const [a, b2] = [x + w - 58 * X.e + d, y + h - 22 * X.e]
          linhaAte(c, [[a, b2], [a + 7 * X.e, b2 + 7 * X.e], [a + 20 * X.e, b2 - 9 * X.e]], r)
          c.stroke()
        }
      }
    }, [[0, 'item', 0.9], [0.55, 'bate'], [0.97, 'tique', 1.3]])
  },
  // a palavra em cima da própria onda de áudio
  onda(X, s) {
    const { destaque, destaque2, extra, tinta, fundo } = X.k.cores
    const { B, ls, w } = soletra(X, s, 176 * X.e, larguraLet(X))
    const h = B.cap * 2.5
    const passo = cadencia(ls.length, 0.05)
    return peca(w, h, 0.9, (c, x, y, t) => {
      const u = chega(pr(t, 0, 0.6))
      const yb = y + h / 2 + B.cap / 2 - B.sobe
      c.save()
      c.globalAlpha *= u
      sombra(c, 'rgba(0,0,0,.4)', 12, 0, 4)
      onda(c, x - 10, y + h / 2, w + 20, h * u, 3, t, (f) => mistura(f < 0.5 ? destaque : destaque2, f < 0.5 ? destaque2 : extra, (f * 2) % 1), 15)
      c.restore()
      comLetra(c, B.font, B.esp)
      c.lineJoin = 'round'
      ls.forEach((l, i) => {
        const k = pr(t, 0.16 + i * passo, 0.45)
        if (k <= 0) return
        // as letras acompanham o som, de leve
        const dy = Math.sin(t * 5 - i * 0.7) * B.cap * 0.045 * k
        c.save()
        c.translate(x + l.x + l.w / 2, yb - B.cap / 2 + dy)
        const m = Math.max(0.01, mola(k, 2.2))
        c.scale(m, m)
        c.strokeStyle = fundo
        c.lineWidth = B.px * 0.17
        c.strokeText(l.s, -l.w / 2, B.cap / 2)
        c.fillStyle = tinta
        c.fillText(l.s, -l.w / 2, B.cap / 2)
        c.restore()
      })
    }, [[0, 'sobe'], ...ls.map((_, i): Som => [0.16 + i * passo, 'item', 0.9 + i * 0.04])])
  },
  // a chamada de plantão: bloco vermelho, faixa branca e a luz que corre
  urgente(X, s) {
    const { destaque, fundo } = X.k.cores
    const e = X.e
    const p = titulo({ ...X, c: { ...X.c, tinta: BR } }, s, { d: 0.24, px: 136 * e, larg: larguraLet(X) - 110, linhas: 1, min: 0.3, ent: 'desliza', caixa: true })!
    const [w, h] = [p.w + 96 * e, p.h + 34 * e]
    const f = 20 * e
    return peca(w, h + f * 2.2, 1.15, (c, x, y, t) => {
      const u = freia(pr(t, 0, 0.38))
      if (u <= 0) return
      c.save()
      sombra(c, 'rgba(0,5,25,.6)', 30, 0, 12)
      const inc = h * 0.14
      const barra = (a: number, b: number, l: number, H: number, cor: string | CanvasGradient) => {
        const i = (inc * H) / h
        c.beginPath()
        c.moveTo(a + i, b)
        c.lineTo(a + l + i, b)
        c.lineTo(a + l - i, b + H)
        c.lineTo(a - i, b + H)
        c.fillStyle = cor
        c.fill()
      }
      const claro = c.createLinearGradient(0, y, 0, y + h)
      for (const [q, k] of [[0, mistura(destaque, BR, 0.32)], [0.49, mistura(destaque, BR, 0.06)], [0.5, destaque], [1, mistura(destaque, PT, 0.32)]] as const) claro.addColorStop(q, k)
      barra(x + inc, y, (w - inc * 2) * u, h, claro)
      semSombra(c)
      const v = freia(pr(t, 0.2, 0.5))
      barra(x + inc + (w - inc * 2) * (1 - v), y + h + f * 0.4, (w - inc * 2) * v, f, BR)
      barra(x + inc, y + h + f * 1.6, (w - inc * 2) * 0.42 * freia(pr(t, 0.32, 0.5)), f * 0.6, fundo)
      c.restore()
      p.des(c, x + (w - p.w) / 2, y + (h - p.h) / 2, t)
      const g = pr(t, 0.6, 0.5)
      if (g > 0 && g < 1) {
        c.save()
        c.beginPath()
        c.rect(x, y, w, h)
        c.clip()
        const a = x - 80 + (w + 160) * g
        c.transform(1, 0, -0.35, 1, (y + h / 2) * 0.35, 0)
        c.fillStyle = degrade(c, a - 60, 0, a + 60, 0, [alfa(BR, 0), alfa(BR, 0.6), alfa(BR, 0)])
        c.fillRect(a - 60, y, 120, h)
        c.restore()
      }
    }, [[0, 'bate', 0.8], [0.2, 'entra'], [0.6, 'certo']])
  },
  // o nome nas costas da camisa, em arco
  camisa(X, s) {
    const { destaque, extra, fundo } = X.k.cores
    const { B, ls, w } = soletra(X, s, 190 * X.e, larguraLet(X) - 30, { esp: 0.05 })
    const R = w * 1.35
    const alt = R - Math.sqrt(Math.max(0, R * R - (w / 2) * (w / 2)))
    const h = B.cap * 1.5 + alt
    const passo = cadencia(ls.length, 0.05)
    return peca(w, h, 0.1 + passo * ls.length + 0.3, (c, x, y, t) => {
      comLetra(c, B.font, B.esp)
      c.lineJoin = 'miter'
      c.miterLimit = 3
      const passada = (f: (z: string, lw: number) => void) =>
        ls.forEach((l, i) => {
          const u = pr(t, 0.05 + i * passo, 0.26)
          if (u <= 0) return
          const a = (l.x + l.w / 2 - w / 2) / R
          c.save()
          c.translate(x + w / 2 + Math.sin(a) * R, y + B.cap * 1.24 + R - Math.cos(a) * R)
          c.rotate(a)
          c.globalAlpha *= cl(u * 4)
          const m = 1 + 1.1 * (1 - chega(u))
          c.translate(0, -B.cap / 2)
          c.scale(m, m)
          c.translate(0, B.cap / 2)
          f(l.s, l.w)
          c.restore()
        })
      const q = B.px
      passada((z, lw) => {
        sombra(c, 'rgba(0,0,0,.55)', 20, 0, 9)
        c.strokeStyle = fundo
        c.lineWidth = q * 0.27
        c.strokeText(z, -lw / 2, 0)
      })
      passada((z, lw) => {
        c.strokeStyle = extra
        c.lineWidth = q * 0.18
        c.strokeText(z, -lw / 2, 0)
      })
      passada((z, lw) => {
        c.strokeStyle = fundo
        c.lineWidth = q * 0.085
        c.strokeText(z, -lw / 2, 0)
        c.fillStyle = destaque
        c.fillText(z, -lw / 2, 0)
      })
    }, ls.map((_, i): Som => [0.05 + i * passo, i % 3 ? 'item' : 'bate', 0.9 + i * 0.03]))
  },
  // a rota até a palavra, com os alfinetes
  rota(X, s) {
    const { destaque, extra, tinta } = X.k.cores
    const { B, ls, w } = soletra(X, s, 176 * X.e, larguraLet(X) - 40)
    const pal = ls.map((l) => l.s).join('')
    const r = B.px * 0.13
    const topo = r * 3.4
    const h = topo + B.cap * 1.35 + B.px * 0.42
    const cor = mistura(extra, '#1a56c4', 0.7)
    return peca(w + r * 2, h, 1.35, (c, x, y, t) => {
      const yb = y + topo + B.cap * 1.12 - B.sobe
      const [x0, y0] = [x + r, yb + B.px * 0.3]
      const ps: [number, number][] = Array.from({ length: 25 }, (_, i) => [x0 + (w * i) / 24, y0 + Math.sin(i * 0.52) * B.px * 0.06])
      const u = vai(pr(t, 0.05, 0.85))
      c.save()
      c.lineCap = c.lineJoin = 'round'
      sombra(c, 'rgba(20,30,40,.4)', 10, 0, 4)
      c.strokeStyle = BR
      c.lineWidth = B.px * 0.1
      linhaAte(c, ps, u)
      c.stroke()
      semSombra(c)
      c.strokeStyle = cor
      c.lineWidth = B.px * 0.06
      linhaAte(c, ps, u)
      c.stroke()
      disco(c, ...ps[0], B.px * 0.06, BR)
      disco(c, ...ps[0], B.px * 0.034, cor)
      comLetra(c, B.font, B.esp)
      const k = vai(pr(t, 0.2, 0.7))
      c.save()
      c.beginPath()
      c.rect(x - 40, y - 40, (w + 100) * k, h + 80)
      c.clip()
      sombra(c, 'rgba(20,30,40,.4)', 16, 0, 5)
      c.strokeStyle = BR
      c.lineWidth = B.px * 0.17
      c.strokeText(pal, x0, yb)
      semSombra(c)
      c.fillStyle = tinta
      c.fillText(pal, x0, yb)
      c.restore()
      const q = pr(t, 0.85, 0.4)
      if (q > 0) {
        c.translate(ps[24][0], ps[24][1] - (1 - chega(q)) * 260)
        c.globalAlpha *= cl(q * 5)
        // (o alfinete no fim da rota, por cima da última letra)
        c.translate(0, -B.px * 0.02)
        alfinete(c, r * 1.25, destaque)
      }
      c.restore()
    }, [[0.05, 'digita'], [0.45, 'digita', 1.1], [1.05, 'bate', 1.2]])
  },
  // cada letra na sua célula, e a seleção que cresce
  celulas(X, s) {
    const { fundo, extra, destaque, tinta } = X.k.cores
    const e = X.e
    const topo = 40 * e
    const p = emPecas(X, s, { px: 140, vao: 0, pad: 0.13, alto: 1.86, igual: true, min: 0.5, d: 0.2, passo: 0.05, L: 0.16 }, (c, l, m) => {
      c.fillStyle = tinta
      c.globalAlpha *= cl(m.u * 3)
      c.fillText(l.s, -l.w / 2, m.cap / 2)
    })
    const n = letrasDe(s).length
    const cw = p.w / n
    return peca(p.w, p.h + topo, p.fim + 0.2, (c, x, y, t) => {
      const u = chega(pr(t, 0, 0.2))
      if (u <= 0) return
      c.save()
      c.globalAlpha *= u
      sombra(c, 'rgba(10,40,25,.42)', 28, 0, 11)
      caixa(c, x, y, p.w, p.h + topo, 0, fundo)
      semSombra(c)
      caixa(c, x, y, p.w, topo, 0, mistura(fundo, extra, 0.55))
      c.strokeStyle = alfa(tinta, 0.2)
      c.lineWidth = 2
      c.beginPath()
      for (let i = 1; i < n; i++) {
        c.moveTo(x + i * cw, y)
        c.lineTo(x + i * cw, y + topo + p.h)
      }
      c.moveTo(x, y + topo)
      c.lineTo(x + p.w, y + topo)
      c.stroke()
      for (let i = 0; i < n; i++) letreiro(c, X, String.fromCharCode(65 + (i % 26)), x + (i + 0.5) * cw, y + topo / 2, 22 * e, X.c.suave, { al: 'centro', peso: 500 })
      p.des(c, x, y + topo, t)
      const k = Math.min(n, Math.floor((t - 0.2) / cadencia(n, 0.05)) + 1)
      if (k > 0) {
        const W = Math.max(cw, k * cw)
        c.strokeStyle = destaque
        c.lineWidth = 7
        c.strokeRect(x, y + topo, W, p.h)
        caixa(c, x + W - 11, y + topo + p.h - 11, 22, 22, 0, BR)
        caixa(c, x + W - 8, y + topo + p.h - 8, 16, 16, 0, destaque)
      }
      c.restore()
    }, letrasDe(s).map((_, i): Som => [0.2 + i * 0.05, 'digita', 1 + (i % 3) * 0.05]))
  },
}
