// Os Letterings de forma e de estilo gráfico.
import { alfa, brilho, legivel, mistura, sobreCor, type LetraKit } from '../core/kits'
import { acaso, caixa, chega, cl, degrade, freia, mola, pr, treme, vai, type C } from './motionBase'
import { semSombra, sombra, type Ctx } from './motionEscrita'
import { dentroDe, esculpe, gomos, listradas, reticula, soSombra } from './motionEstilo'
import { azulejo, cruzGotica, degrauDeco, enfeite, espinho, galho, leque, ondas } from './motionEstiloForma'
import { peca, type Peca, type Som } from './motionPecas'
import { cadencia, comLetra, emPecas, emVolume, larguraLet, soletra } from './motionSoletra'

type Lets = Partial<Record<LetraKit, (X: Ctx, s: string) => Peca>>
const BR = '#ffffff'
const PT = '#000000'

export const LETRAS_FORMA: Lets = {
  // o bloco entra, a palavra sobe por dentro dele e as barras a 45 graus fecham o canto
  suico(X, s) {
    const { fundo, tinta, destaque } = X.k.cores
    const e = X.e
    const { B, ls, w } = soletra(X, s, 214 * e, larguraLet(X) - 80 * e, { esp: -0.045 })
    const [W, H] = [w + 80 * e, B.cap * 1.62 + B.sobe]
    const passo = cadencia(ls.length, 0.035)
    return peca(W, H, 0.95, (c, x, y, t) => {
      const u = freia(pr(t, 0, 0.45))
      if (u <= 0) return
      c.save()
      c.beginPath()
      c.rect(x, y, W * u, H)
      c.clip()
      caixa(c, x, y, W, H, 0, fundo)
      const v = freia(pr(t, 0.5, 0.45))
      c.fillStyle = destaque
      c.beginPath()
      for (let i = 0; i < 3; i++) {
        const [a, b] = [H * 0.72 * v * ((i + 0.1) / 3), H * 0.72 * v * ((i + 0.66) / 3)]
        c.moveTo(x + W - a, y)
        c.lineTo(x + W - b, y)
        c.lineTo(x + W, y + b)
        c.lineTo(x + W, y + a)
      }
      c.fill()
      comLetra(c, B.font, B.esp)
      c.fillStyle = tinta
      const yb = y + (H + B.cap) / 2 - B.sobe
      c.beginPath()
      c.rect(x, y + (H - B.cap) / 2 - B.cap * 0.42, W, B.cap * 1.74 + B.sobe)
      c.clip()
      ls.forEach((l, i) => {
        const k = freia(pr(t, 0.2 + i * passo, 0.5))
        c.fillText(l.s, x + 40 * e + l.x, yb + (1 - k) * B.cap * 1.7)
      })
      c.restore()
      caixa(c, x, y + H + 10 * e, W * freia(pr(t, 0.3, 0.6)), 5 * e, 0, fundo)
    }, [[0, 'entra'], [0.2, 'entra', 1.2], [0.5, 'bate', 1.1]])
  },
  // um azulejo por letra, que gira até encaixar
  bauhaus(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const cs: [string, string, string][] = [[destaque, mistura(destaque, PT, 0.2), fundo], [fundo, extra, tinta], [destaque2, mistura(destaque2, BR, 0.22), fundo], [extra, mistura(extra, destaque, 0.45), tinta], [tinta, mistura(tinta, BR, 0.2), extra]]
    return emPecas(X, s, { px: 150, pad: 0.16, vao: 0, igual: true, min: 0.72, alto: 1.9, passo: 0.06, L: 0.55 }, (c, l, m) => {
      const k = freia(m.u)
      const [a, b, t] = cs[m.i % 5]
      c.save()
      c.rotate((1 - k) * (m.i % 2 ? Math.PI / 2 : -Math.PI / 2))
      c.scale(Math.max(0.01, k), Math.max(0.01, k))
      azulejo(c, -m.lw / 2 - 0.4, -m.h / 2, m.lw + 0.8, m.h, [0, 1, 5, 6, 3, 2][Math.floor(acaso(X.n + m.i * 3.1) * 6)], a, b, Math.floor(acaso(X.n + m.i * 5.3) * 4))
      c.restore()
      c.globalAlpha *= cl((m.u - 0.25) * 4)
      c.fillStyle = t
      c.fillText(l.s, -l.w / 2, m.cap / 2)
    })
  },
  // estampa diferente em cada letra e confete
  confete(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const cs = [destaque, destaque2, extra, fundo]
    return emVolume(X, s, {
      vem: 'pula', px: 202, larg: larguraLet(X) - 30, fora: 50, passo: 0.06, alto: 1.9,
      cima(c, t, _k, m) {
        // os enfeites pulam do meio para os lados
        for (let i = 0; i < 14; i++) {
          const u = mola(pr(t, 0.3 + acaso(i) * 0.25, 0.55), 1.6)
          if (u <= 0) continue
          const a = acaso(X.n + i * 3.7) * Math.PI * 2
          const [px, py] = [m.w * (0.5 + Math.cos(a) * 0.55 * u), m.cap * (0.5 + Math.sin(a) * 1.02 * u)]
          enfeite(c, i, px, py, m.px * (0.075 + acaso(i * 5) * 0.045) * Math.min(1, u), treme(i) * 1.5 + (1 - u) * 3, [extra, destaque, destaque2, tinta][i % 4])
        }
      },
    }, (g, esc, m) => {
      const q = m.px
      g.fillStyle = g.strokeStyle = tinta
      g.lineWidth = q * 0.1
      for (let i = 6; i >= 0; i--) {
        g.save()
        g.translate(i * q * 0.011, i * q * 0.011)
        esc(g, true)
        g.restore()
      }
      dentroDe(g, esc, (z) => {
        m.ls.forEach((l, i) => {
          const a = i ? (l.x + m.ls[i - 1].x + m.ls[i - 1].w) / 2 : -q
          const L = (i < m.ls.length - 1 ? (l.x + l.w + m.ls[i + 1].x) / 2 : m.w + q) - a
          const cor = cs[i % 4]
          z.save()
          z.beginPath()
          z.rect(a, -q * 1.4, L, q * 2)
          z.clip()
          z.fillStyle = cor
          z.fillRect(a, -q * 1.4, L, q * 2)
          const e = alfa(tinta, 0.9)
          if (i % 4 === 0) reticula(z, a, -q * 1.4, L, q * 2, q * 0.1, alfa(BR, 0.95), () => 0.2, 0.78)
          else if (i % 4 === 1) listradas(z, a, -q * 1.4, L, q * 2, q * 0.12, e, 0.34, 1)
          else if (i % 4 === 2) {
            z.strokeStyle = alfa(BR, 0.9)
            z.lineWidth = q * 0.024
            for (let y = -q * 1.2; y < q * 0.5; y += q * 0.11) {
              z.beginPath()
              for (let k = 0; k <= 18; k++) z.lineTo(a + (L * k) / 18, y + (k % 2 ? q * 0.035 : -q * 0.035))
              z.stroke()
            }
          } else reticula(z, a, -q * 1.4, L, q * 2, q * 0.13, destaque, () => 0.24, 0.3)
          z.restore()
        })
      })
      g.lineWidth = q * 0.026
      esc(g, true)
    })
  },
  // ouro com o friso no meio da letra, entre dois leques
  deco(X, s) {
    const { fundo, destaque, destaque2 } = X.k.cores
    const e = X.e
    const p = emVolume(X, s, { vem: 'passa', px: 164, larg: larguraLet(X) - 190 * e, fora: 24, L: 0.75, d: 0.25, esp: 0.05, alto: 1.4, som: [[0.25, 'certo']] }, (g, esc, m) => {
      g.fillStyle = degrade(g, 0, -m.cap, 0, 0, [mistura(destaque2, BR, 0.45), destaque, mistura(destaque2, BR, 0.25), destaque])
      esc(g)
      dentroDe(g, esc, (z) => {
        // o friso
        z.fillStyle = alfa(fundo, 0.9)
        z.fillRect(-m.px, -m.cap * 0.53, m.w + m.px * 2, m.cap * 0.022)
        z.fillRect(-m.px, -m.cap * 0.47, m.w + m.px * 2, m.cap * 0.022)
      })
      esculpe(g, esc, alfa(BR, 0.65), 2, 1, 1.6)
    })
    const [W, H] = [p.w + 170 * e, p.h + 88 * e]
    return peca(W, H, 1.2, (c, x, y, t) => {
      const u = vai(pr(t, 0, 0.55))
      if (u <= 0) return
      c.save()
      c.beginPath()
      c.rect(x + (W / 2) * (1 - u) - 60 * u, y - 60, W * u + 120 * u, H + 120)
      c.clip()
      c.translate(x, y)
      const q = degrauDeco(W, H, 0, 17 * e)
      c.save()
      sombra(c, 'rgba(0,10,8,.55)', 26, 0, 11)
      c.fillStyle = fundo
      c.fill(q)
      c.restore()
      c.strokeStyle = degrade(c, 0, 0, W, H, [destaque2, destaque, mistura(destaque2, BR, 0.35), destaque])
      c.lineWidth = 4
      c.stroke(degrauDeco(W, H, 7 * e, 17 * e))
      c.lineWidth = 1.5
      c.stroke(degrauDeco(W, H, 13 * e, 17 * e))
      c.restore()
      const v = chega(pr(t, 0.4, 0.55))
      if (v > 0) {
        c.save()
        c.beginPath()
        c.rect(x + 14 * e, y + 14 * e, W - 28 * e, H - 28 * e)
        c.clip()
        const R = H * 0.44 * v
        leque(c, x + 14 * e, y + H / 2, R, destaque, Math.PI / 2, 9, Math.PI, 2.2)
        leque(c, x + W - 14 * e, y + H / 2, R, destaque, -Math.PI / 2, 9, Math.PI, 2.2)
        c.restore()
      }
      p.des(c, x + (W - p.w) / 2, y + (H - p.h) / 2, t)
    }, [[0, 'entra'], [0.4, 'item', 0.8], ...(p.sons ?? [])])
  },
  // galhos que crescem em volta da palavra
  ramos(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    return emVolume(X, s, {
      vem: 'sobe', px: 206, larg: larguraLet(X) - 60, fora: 40, passo: 0.045, d: 0.12, alto: 2.4, som: [[0, 'entra', 0.8], [0.35, 'item'], [0.6, 'certo']],
      baixo(c, t, _k, m) {
        const q = m.px
        sombra(c, 'rgba(20,30,15,.3)', 8, 0, 4)
        const g = (tipo: number, x: number, y: number, s2: number, a: number, cor: string, d: number, l = 1) => galho(c, tipo, m.w * x, m.cap * y, q * s2, a, cor, l, vai(pr(t, d, 0.8)))
        g(2, 0.06, 0.95, 1.12, -1.02, destaque, 0)
        g(1, 0.13, 1.0, 1.0, -2.2, extra, 0.12)
        g(0, 0.2, 0.2, 0.86, -0.42, extra, 0.2)
        g(2, 0.94, 0.05, 1.12, 2.12, destaque, 0.05, -1)
        g(1, 0.87, 0.0, 1.0, 0.94, extra, 0.16, -1)
        g(0, 0.8, 0.8, 0.86, 2.72, extra, 0.24, -1)
      },
      cima(c, t, _k, m) {
        // as flores se abrem por último
        for (const [x, y, d] of [[0.015, 0.02, 0.7], [0.985, 0.98, 0.78], [0.075, 1.24, 0.86]]) {
          const u = mola(pr(t, d, 0.4), 1.8)
          if (u <= 0) continue
          const r = m.px * 0.14 * u
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + d
            c.fillStyle = destaque2
            c.beginPath()
            c.ellipse(m.w * x + Math.cos(a) * r * 0.55, m.cap * y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, a, 0, 7)
            c.fill()
          }
          c.fillStyle = '#ffe9a8'
          c.beginPath()
          c.arc(m.w * x, m.cap * y, r * 0.24, 0, 7)
          c.fill()
        }
      },
    }, (g, esc, m) => {
      g.strokeStyle = fundo
      g.lineWidth = m.px * 0.15
      sombra(g, 'rgba(20,30,15,.4)', 14, 0, 6)
      esc(g, true)
      semSombra(g)
      g.fillStyle = tinta
      esc(g)
    })
  },
  // a palavra em fileiras que correm para lados opostos
  cinetico(X, s) {
    const { fundo, tinta } = X.k.cores
    const { B, ls, w } = soletra(X, s, 190 * X.e, larguraLet(X) - 60, { esp: -0.02 })
    const pal = ls.map((l) => l.s).join('')
    const lin = B.cap * 1.34
    const W = w + 60
    const vao = B.px * 0.36
    return peca(W, lin * 3, 0.95, (c, x, y, t) => {
      const u = freia(pr(t, 0, 0.6))
      if (u <= 0) return
      c.save()
      c.beginPath()
      c.rect(x, y + (lin * 3 * (1 - u)) / 2, W, lin * 3 * u)
      c.clip()
      caixa(c, x, y, W, lin * 3, 0, tinta)
      comLetra(c, B.font, B.esp)
      c.lineJoin = 'round'
      c.strokeStyle = fundo
      c.lineWidth = Math.max(4, B.px * 0.034)
      const L = w + vao
      for (const [i, l] of [[0, 1], [2, -1]]) {
        const d = ((((t * 105 + (1 - freia(t / 1.1)) * -900) * l) % L) + L) % L
        for (let a = -L; a < W + L; a += L) {
          const yb = y + lin * i + (lin + B.cap) / 2 - B.sobe
          c.strokeText(pal, x + a + d, yb)
          c.fillStyle = tinta
          c.fillText(pal, x + a + d, yb)
        }
      }
      const v = freia(pr(t, 0.2, 0.5))
      caixa(c, x, y + lin, W * v, lin, 0, fundo)
      c.beginPath()
      c.rect(x, y + lin, W * v, lin)
      c.clip()
      c.fillStyle = tinta
      c.fillText(pal, x + 30 - (1 - v) * w * 0.4, y + lin + (lin + B.cap) / 2 - B.sobe)
      c.restore()
    }, [[0, 'entra'], [0.2, 'entra', 1.25], [0.45, 'bate']])
  },
  // legenda de vídeo curto: contorno grosso, pulo e a cor que acende
  viral(X, s) {
    const { tinta, destaque, destaque2 } = X.k.cores
    const camada = (cor: string, brilhante: boolean) => (g: C, esc: (g: C, r?: boolean) => void, m: { px: number; w: number; cap: number }) => {
      const q = m.px
      g.strokeStyle = PT
      sombra(g, 'rgba(0,0,0,.6)', q * 0.12, 0, q * 0.06)
      g.lineWidth = q * 0.24
      esc(g, true)
      semSombra(g)
      g.translate(0, q * 0.035)
      esc(g, true)
      g.translate(0, -q * 0.035)
      if (brilhante) {
        g.save()
        soSombra(g, (z) => esc(z), alfa(cor, 0.8), q * 0.2)
        g.restore()
      }
      g.fillStyle = brilhante ? degrade(g, 0, -m.cap, 0, 0, [mistura(cor, BR, 0.4), cor, mistura(cor, destaque2, 0.25)]) : cor
      esc(g)
    }
    const o = { px: 218, fora: 40, passo: 0.045, L: 0.4, alto: 1.7 } as const
    const a = emVolume(X, s, { ...o, vem: 'pula' }, camada(tinta, false))
    const b = emVolume(X, s, { ...o, vem: 'pula' }, camada(destaque, true))
    const meio = Math.max(0.5, a.fim * 0.8)
    return peca(a.w, a.h, meio + 0.45, (c, x, y, t) => {
      if (t < meio) return a.des(c, x, y, t)
      // a palavra acende e dá um segundo pulo
      const u = pr(t, meio, 0.34)
      const k = 1 + 0.14 * Math.sin(Math.PI * cl(u * 1.15)) * (1 - u * 0.4)
      c.save()
      c.translate(x + a.w / 2, y + a.h / 2)
      c.rotate(Math.sin(Math.PI * 2 * u) * 0.02 * (1 - u))
      c.scale(k, k)
      c.translate(-a.w / 2, -a.h / 2)
      b.des(c, 0, 0, 99)
      c.restore()
      if (u < 1) {
        c.save()
        c.strokeStyle = destaque
        c.lineCap = 'round'
        c.lineWidth = 9 * (1 - u)
        c.beginPath()
        for (let i = 0; i < 14; i++) {
          const g = (i / 14) * Math.PI * 2 + 0.2
          const [rx, ry] = [a.w * 0.54, a.h * 0.6]
          const [r0, r1] = [1 + 0.1 * u, 1 + 0.32 * freia(u)]
          c.moveTo(x + a.w / 2 + Math.cos(g) * rx * r0, y + a.h / 2 + Math.sin(g) * ry * r0)
          c.lineTo(x + a.w / 2 + Math.cos(g) * rx * r1, y + a.h / 2 + Math.sin(g) * ry * r1)
        }
        c.stroke()
        c.restore()
      }
    }, [...(a.sons ?? []), [meio, 'certo', 1.2]])
  },
  // letras finas que se aproximam entre dois fios
  fio(X, s) {
    const { fundo, tinta, destaque } = X.k.cores
    const e = X.e
    const { B, ls, w } = soletra(X, s, 150 * e, larguraLet(X) - 40, { esp: 0.22 })
    const h = B.cap * 2.5
    return peca(w, h, 1.3, (c, x, y, t) => {
      const u = vai(pr(t, 0, 0.7))
      if (t <= 0) return
      const yb = y + (h + B.cap) / 2 - B.sobe
      c.save()
      c.save()
      c.globalAlpha *= 0.85 * u
      c.translate(x + w / 2, y + h / 2)
      c.scale(1, (h / w) * 0.95)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.62)
      g.addColorStop(0, alfa(fundo, 0.8))
      g.addColorStop(0.6, alfa(fundo, 0.5))
      g.addColorStop(1, alfa(fundo, 0))
      c.fillStyle = g
      c.fillRect(-w, -w, w * 2, w * 2)
      c.restore()
      c.fillStyle = destaque
      c.fillRect(x + (w / 2) * (1 - u), y + h * 0.12, w * u, 2.2)
      c.fillRect(x + (w / 2) * (1 - u), y + h * 0.88, w * u, 2.2)
      comLetra(c, B.font, 0)
      c.fillStyle = tinta
      ls.forEach((l, i) => {
        const k = freia(pr(t, 0.2 + Math.abs(i - (ls.length - 1) / 2) * 0.035, 0.9))
        if (k <= 0) return
        c.globalAlpha = k
        c.fillText(l.s, x + l.x + (l.x + l.w / 2 - w / 2) * 0.28 * (1 - k), yb)
      })
      c.restore()
    }, [[0, 'entra', 0.8], [0.35, 'certo', 0.9]])
  },
  // letra gótica em metal, com espinhos dos dois lados
  gotico(X, s) {
    const { fundo, tinta, destaque, destaque2 } = X.k.cores
    return emVolume(X, s, {
      vem: 'acende', px: 236, larg: larguraLet(X) - 90, fora: 70, passo: 0.05, L: 0.7, alto: 2.1, som: [[0.04, 'entra', 0.7], [0.4, 'bate', 0.8]],
      baixo(c, t, _k, m) {
        const u = freia(pr(t, 0.25, 0.8))
        if (u <= 0) return
        c.globalAlpha *= cl(u * 2)
        sombra(c, 'rgba(0,0,0,.85)', 12, 0, 4)
        const S = m.px * 0.95 * (0.5 + 0.5 * u)
        const g = degrade(c, 0, -m.cap * 0.5, 0, m.cap * 1.5, [BR, tinta, destaque2, tinta]) as unknown as string
        for (const l of [-1, 1]) {
          const x = l < 0 ? m.w * 0.1 : m.w * 0.9
          espinho(c, x, m.cap * 1.24, S, l * 0.16, g, l)
          espinho(c, x, -m.cap * 0.22, S * 0.86, l * -0.16 + Math.PI, g, -l)
        }
        cruzGotica(c, m.w / 2, -m.cap * 0.44, m.px * 0.13 * u, destaque)
      },
    }, (g, esc, m) => {
      const q = m.px
      soSombra(g, esc, alfa(destaque, 0.95), q * 0.32)
      soSombra(g, esc, alfa(destaque, 0.7), q * 0.14)
      g.strokeStyle = fundo
      g.lineWidth = q * 0.09
      esc(g, true)
      dentroDe(g, esc, (z) => {
        z.fillStyle = degrade(z, 0, -m.cap * 1.05, 0, q * 0.1, [BR, tinta, destaque2, mistura(destaque2, PT, 0.35), tinta, BR])
        z.fillRect(-q, -q * 1.5, m.w + q * 2, q * 2.4)
      })
      esculpe(g, esc, alfa(BR, 0.9), 2.4, 1, 2)
      esculpe(g, esc, alfa(PT, 0.55), 4, -1, -3)
    })
  },
  // letras de adesivo, com um arco-íris que se abre atrás delas e uma nuvem em cada ponta
  arcoiris(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const { B, ls, w } = soletra(X, s, 190 * X.e, larguraLet(X) - 70)
    const passo = cadencia(ls.length, 0.05)
    const [W, f] = [w + 70, B.cap * 0.115]
    const sobe = Math.max(B.cap * 0.7, W * 0.17)
    const H = B.cap * 1.5 + sobe
    const yb = H - B.cap * 0.3 - B.sobe
    const cores = [destaque, mistura(destaque, destaque2, 0.55), destaque2, mistura(destaque2, extra, 0.55), extra]
    const letras = [destaque, destaque2, extra].map((z) => legivel(z, fundo, 1.6))
    const nuvens = [1.42, 1.28].map((k, i) => {
      const [L, A] = [Math.min(W * 0.42, B.cap * k), B.cap * k * 0.44]
      return { L, A, p: gomos(L, A, i + 1, B.cap * 0.27) }
    })
    return peca(W, H, 1.2, (c, x, y, t) => {
      const u = vai(pr(t, 0, 0.65))
      if (u <= 0) return
      c.save()
      c.translate(x + W / 2, y + yb - B.cap * 0.1)
      c.lineWidth = f + 1
      cores.forEach((z, i) => {
        c.strokeStyle = z
        c.beginPath()
        c.ellipse(0, 0, W * 0.44 - i * f, sobe + B.cap * 1.0 - i * f, 0, Math.PI, Math.PI * (1 + u))
        c.stroke()
      })
      c.restore()
      nuvens.forEach(({ L, A, p }, i) => {
        const k = mola(pr(t, i ? 0.45 : 0, 0.5), 1.8)
        if (k <= 0) return
        c.save()
        c.translate(x + (i ? W - L * 0.42 : L * 0.42), y + yb - B.cap * 0.22)
        c.scale(k, k)
        c.translate(-L / 2, -A / 2)
        sombra(c, alfa(tinta, 0.35), 20, 0, 9)
        c.fillStyle = BR
        c.fill(p)
        c.restore()
      })
      comLetra(c, B.font, B.esp)
      c.lineJoin = 'round'
      const passada = (pinta: (l: string, a: number, i: number) => void) => ls.forEach((l, i) => {
        const k = mola(pr(t, 0.22 + i * passo, 0.5), 2.4)
        if (k <= 0) return
        c.save()
        c.translate(x + 35 + l.x + l.w / 2, y + yb - B.cap / 2)
        c.rotate(treme(i) * 0.05)
        c.scale(Math.max(0.01, k), Math.max(0.01, k))
        pinta(l.s, l.w, i)
        c.restore()
      })
      passada((l, a) => {
        sombra(c, alfa(tinta, 0.4), 14, 0, 7)
        c.strokeStyle = BR
        c.lineWidth = B.px * 0.17
        c.strokeText(l, -a / 2, B.cap / 2)
      })
      passada((l, a, i) => {
        c.fillStyle = letras[i % 3]
        c.fillText(l, -a / 2, B.cap / 2)
      })
    }, [[0, 'sobe'], ...ls.map((_, i): Som => [0.22 + i * passo, 'item', 0.9 + i * 0.05])])
  },
  // formas onduladas que giram atrás da palavra
  discos(X, s) {
    const { fundo, destaque, destaque2, extra } = X.k.cores
    const { B, ls, w } = soletra(X, s, 208 * X.e, larguraLet(X) - 20)
    const h = B.cap * 2.6
    const passo = cadencia(ls.length, 0.05)
    const sobre = brilho(fundo) > 0.35 ? fundo : sobreCor(fundo)
    return peca(w, h, 1.1, (c, x, y, t) => {
      const u = mola(pr(t, 0, 0.7), 1.4)
      if (u <= 0) return
      const [cx, cy] = [x + w / 2, y + h / 2]
      const R = h * 0.58 * u
      ondas(c, cx - w * 0.33, cy + h * 0.04, R * 0.74, [destaque2, fundo, extra], 3, -t * 1.1, 7)
      ondas(c, cx + w * 0.34, cy - h * 0.05, R * 0.78, [extra, destaque2, destaque], 3, t * 1.1, 7)
      ondas(c, cx, cy, R, [destaque, destaque2, fundo, extra, destaque], 5, t * 0.9)
      comLetra(c, B.font, B.esp)
      c.lineJoin = 'round'
      const yb = cy + B.cap / 2 - B.sobe
      const passada = (f: (l: string, a: number) => void) => ls.forEach((l, i) => {
        const k = mola(pr(t, 0.18 + i * passo, 0.5), 2.2)
        if (k <= 0) return
        c.save()
        c.translate(x + l.x + l.w / 2, yb - B.cap / 2 + Math.sin(t * 3 - i * 0.6) * B.cap * 0.03)
        c.scale(Math.max(0.01, k), Math.max(0.01, k))
        f(l.s, l.w)
        c.restore()
      })
      passada((l, a) => {
        c.strokeStyle = fundo
        c.lineWidth = B.px * 0.21
        c.strokeText(l, -a / 2, B.cap / 2)
      })
      passada((l, a) => {
        c.fillStyle = sobre
        c.fillText(l, -a / 2, B.cap / 2)
      })
    }, [[0, 'sobe'], ...ls.map((_, i): Som => [0.18 + i * passo, 'item', 0.9 + i * 0.05])])
  },
}
